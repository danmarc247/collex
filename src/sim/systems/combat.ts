import type { Entity, World } from 'koota';
import type { Sector2BossArchetypeContract } from '../content/contracts';
import { linear } from '../curves';
import {
  ACT2_AFFIX_DEFS,
  ACT2_ENEMY_ROSTER,
  type Act2AffixId,
  type Act2EnemyKind,
  applyAct2ShieldAbsorption,
  isAct2PhaseWindowActive,
} from '../enemies/act2FoundryRoster';
import { TILESET_ECOLOGIES } from '../enemies/ecology';
import { sectorTileset } from '../enemies/tilesets';
import { Paint, type PaintId } from '../events';
import { generateItem, NO_LOOT_MULT, rollDrops, rollTier } from '../items';
import type { EnemyKind } from '../level';
import { sheetCritChance, sheetCritMult } from '../sheetNumbers';
import {
  Body,
  Clock,
  Corpse,
  Enemy,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Run,
  Tactic,
  Velocity,
} from '../traits';
import { BARKS, ENEMY, ENEMY_STATS, PAINT_RULES, PLAYER, RATING, RIFLE_STILL } from '../tuning';
import {
  type ApplyEnemyAilmentResult,
  applyEnemyAilmentBuildup,
  applyEnemyImpact,
  areAilmentCombosUnlocked,
  ENEMY_AILMENT_IDS,
  type EnemyAilmentId,
  enemyIncomingDamageMult,
  registerAilmentCombatHooks,
  SHATTER_IMPACT_THRESHOLD,
} from './ailmentCombos';
import { applyAilmentBuildup } from './ailments';
import {
  type BossSpawnAheadOptions,
  type BossSpawnPlacementResult,
  clearLiveBossState,
  findBossSpawnAheadOfPlayer,
  getLiveBossState,
  isBossInvulnerable,
  onBossDamaged,
  registerLiveBoss,
  type Sector1ZoneBossId,
  stepLiveBossChoreography,
  zoneBossSoundId,
} from './bossChoreography';
import { campaignLootMult, payCampaignKill } from './campaignXp';
import { getActiveChassisProfileModifiers } from './chassisProfiles';
import { moveCircle } from './collide';
import { queueDeathBlast } from './deathBlasts';
import type { EnemyAffixCategory, EnemyAffixId } from './enemyAffixes';
import { computeLevelDeltaCombatModifiers, type EnemyLevelRole } from './enemyLevelScaling';
import { opensCore, splatScale } from './finaleHold';
import { inGrace, limitHit, noteHit } from './hitLimits';
import { type EnemyExtra, emit, inventory, must, run, type SimInternal } from './internal';
import { rollSector2Drops, spawnDrops } from './loot';
import { paintAt, paintCell, splatBlob } from './paint';
import { inActivePrologue } from './prologueStep';
import {
  damageProvingTarget,
  type ProvingAilment,
  type ProvingHitResult,
  type ProvingTarget,
} from './provingBay';
import { killXp, onKill } from './rating';
import { applySurvivalIncomingDamage, getPassiveSkillsState, onSurvivalCritOrKill } from './survivalPassives';

export interface EnemyLiveState {
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly role: EnemyLevelRole;
  readonly category: EnemyAffixCategory;
  readonly affixes: readonly EnemyAffixId[];
  readonly strippedByAntiClump: boolean;
  readonly affixHpMult: number;
  readonly affixDamageMult: number;
  readonly affixSpeedMult: number;
  readonly affixArmorBonus: number;
  readonly baseHpMult: number;
  readonly archetypeId?: Act2EnemyKind | Sector2BossArchetypeContract | 'understudy';
  readonly act2Affixes?: readonly Act2AffixId[];
  shieldPool?: number;
  maxShieldPool?: number;
  shieldRegenDelaySteps?: number;
  ferroArmor?: number;
  regenCooldownSteps?: number;
  arcChainCooldownSteps?: number;
  slamArmorShredSteps?: number;
}

const enemyLiveByWorld = new WeakMap<World, Map<Entity, EnemyLiveState>>();
const enemyBaseHpMultByWorld = new WeakMap<World, Map<Entity, number>>();
const playerArmorShredByWorld = new WeakMap<World, number>();

export function applyPlayerArmorShred(sim: SimInternal, steps: number): void {
  const prev = playerArmorShredByWorld.get(sim.world) ?? 0;
  playerArmorShredByWorld.set(sim.world, Math.max(prev, Math.max(0, Math.floor(steps))));
}

export function getPlayerArmorShredSteps(world: World): number {
  return playerArmorShredByWorld.get(world) ?? 0;
}

export function stepPlayerArmorShred(sim: SimInternal): void {
  const cur = playerArmorShredByWorld.get(sim.world) ?? 0;
  if (cur > 0) playerArmorShredByWorld.set(sim.world, cur - 1);
}

interface ChassisCombatRuntimeState {
  momentumStacks: number;
  lastMomentumTick: number;
  capacitorStacks: number;
  lockedTarget: Entity | null;
}

const chassisCombatByWorld = new WeakMap<World, ChassisCombatRuntimeState>();

const VANGUARD_CLOSE_RANGE_METERS = 3.5;
const VANGUARD_MOMENTUM_DECAY_STEPS = 240;
const ARC_CHAIN_RADIUS_METERS = 6.5;
const ARC_HARMONIC_STACK_THRESHOLD = 4;
const ARC_HARMONIC_RADIUS_METERS = 4.5;
const OPTIC_TELEMETRY_RANGE_METERS = 4.0;

function getChassisCombatState(world: World): ChassisCombatRuntimeState {
  let state = chassisCombatByWorld.get(world);
  if (!state) {
    state = {
      momentumStacks: 0,
      lastMomentumTick: -VANGUARD_MOMENTUM_DECAY_STEPS - 1,
      capacitorStacks: 0,
      lockedTarget: null,
    };
    chassisCombatByWorld.set(world, state);
  }
  return state;
}

function emitAudioEvent(sim: SimInternal, event: Record<string, unknown>): void {
  emit(sim, event as unknown as Parameters<typeof emit>[1]);
}

function numericMechanic(mechanics: Readonly<Record<string, number | boolean>>, key: string): number {
  const val = mechanics[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

function getWorldLiveMap(world: World): Map<Entity, EnemyLiveState> {
  let map = enemyLiveByWorld.get(world);
  if (!map) {
    map = new Map<Entity, EnemyLiveState>();
    enemyLiveByWorld.set(world, map);
  }
  return map;
}

function getWorldBaseHpMultMap(world: World): Map<Entity, number> {
  let map = enemyBaseHpMultByWorld.get(world);
  if (!map) {
    map = new Map<Entity, number>();
    enemyBaseHpMultByWorld.set(world, map);
  }
  return map;
}

export function getEnemyLiveState(world: World, e: Entity): EnemyLiveState | undefined {
  return enemyLiveByWorld.get(world)?.get(e);
}

export function setEnemyLiveState(world: World, e: Entity, state: EnemyLiveState): void {
  getWorldLiveMap(world).set(e, state);
}

export function getEnemyBaseHpMult(world: World, e: Entity): number {
  return enemyBaseHpMultByWorld.get(world)?.get(e) ?? 1;
}

export function clearEnemyLiveState(world: World, e: Entity): void {
  enemyLiveByWorld.get(world)?.delete(e);
  enemyBaseHpMultByWorld.get(world)?.delete(e);
}

/** hp/damage multiplier of an enemy level. */
export const levelMult = (level: number) => linear(1, ENEMY.levelScale, level - 1);

/** Chance that a waking enemy is promoted to elite at the given Friction. */
export const elitePromotionChance = (friction: number) => linear(0, 1 / RATING.eliteDiv, friction);

export function enemyDamage(kind: EnemyKind, level: number, elite: boolean): number {
  return ENEMY_STATS[kind].damage * levelMult(level) * (elite ? ENEMY.eliteDamage : 1);
}

export function enemyMaxHp(kind: EnemyKind, level: number, elite: boolean): number {
  return Math.round(ENEMY_STATS[kind].hp * levelMult(level) * (elite ? ENEMY.eliteHp : 1));
}

export function spawnEnemy(
  sim: SimInternal,
  kind: EnemyKind,
  x: number,
  z: number,
  o: {
    pack: number;
    elite: boolean;
    level: number;
    awake?: boolean;
    guard?: boolean;
    angle?: number;
    /** Species health multiplier (ecology roster); 1 when absent. */
    hpMult?: number;
    /** Damage factor of the floor; 1 when absent. */
    damageMult?: number;
  },
): Entity {
  const S = ENEMY_STATS[kind];
  const hp = Math.max(1, Math.round(enemyMaxHp(kind, o.level, o.elite) * (o.hpMult ?? 1)));
  const angle = o.angle ?? 0;
  const e = sim.world.spawn(
    Enemy({
      kind,
      state: o.awake ? 'chase' : 'idle',
      pack: o.pack,
      elite: o.elite,
      level: o.level,
      awake: o.awake ?? false,
    }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle, prev: angle }),
    Velocity,
    Body({ radius: S.radius * (o.elite ? ENEMY.eliteRadius : 1) }),
    Health({ hp, max: hp }),
    Tactic,
  );
  const extra: EnemyExtra = {
    tx: x,
    tz: z,
    side: sim.rng.spawn.chance(0.5) ? 1 : -1,
    struck: false,
    summons: 0,
    summonPending: false,
    leashArmed: true,
    pause: 0,
    guard: o.guard ?? false,
    floorDamage: o.damageMult ?? 1,
  };
  const baseHpMult = o.hpMult ?? 1;
  if (baseHpMult !== 1) getWorldBaseHpMultMap(sim.world).set(e, baseHpMult);
  sim.enemyExtra.set(e, extra);
  if (extra.guard) sim.guards++;
  return e;
}

export interface SpawnZoneBossAheadOptions extends BossSpawnAheadOptions {
  readonly level?: number;
  readonly pack?: number;
  readonly awake?: boolean;
  readonly guard?: boolean;
  readonly hpMult?: number;
  readonly seed?: number;
}

/**
 * Spawns a Sector 1 Zone Boss (`corroded_noir`, `subdeck_media`, or `cyanotype_vault`)
 * `6–8 m` ahead of K-04 on walkable floor and registers its 3-phase choreography state.
 */
export function spawnZoneBossAheadOfPlayer(
  sim: SimInternal,
  zoneId: Sector1ZoneBossId,
  opts: SpawnZoneBossAheadOptions = {},
): { readonly entity: Entity; readonly placement: BossSpawnPlacementResult } {
  const eco = TILESET_ECOLOGIES[zoneId];
  const bossSpec = eco?.boss;
  const kind: EnemyKind = bossSpec?.baseKind ?? 'understudy';
  const placement = findBossSpawnAheadOfPlayer(sim, {
    ...opts,
    bodyRadius: opts.bodyRadius ?? ENEMY_STATS[kind].radius,
  });
  const entity = spawnEnemy(sim, kind, placement.x, placement.z, {
    pack: opts.pack ?? 9999,
    elite: false,
    level: opts.level ?? Math.max(1, run(sim.world).level),
    awake: opts.awake ?? true,
    guard: opts.guard ?? false,
    angle: placement.facingToPlayer,
    hpMult: opts.hpMult ?? bossSpec?.hpMult ?? 1,
  });
  registerLiveBoss(sim, entity, { zoneId, seed: opts.seed });
  return { entity, placement };
}

/**
 * Wakes every sleeping member of a pack (elite promotion by Friction, Budget Cut fragility)
 * and naturally communicates with nearby unalerted packs (bounded radius & seeded randomness
 * so adjacent packs can chain-pull organically without pulling the entire map).
 */
export function wakePack(sim: SimInternal, pack: number, chainDepth = 0): void {
  const friction = run(sim.world).friction;
  let count = 0;
  let sx = 0;
  let sz = 0;
  let hasScout = false;
  let leadKind: EnemyKind | null = null;
  let leadEntity: Entity | null = null;
  const fragile = sim.fragileNext;
  for (const e of sim.world.query(Enemy)) {
    const E = must(e.get(Enemy));
    if (E.pack !== pack || E.awake) continue;
    E.awake = true;
    E.state = 'chase';
    E.stateSteps = 0;
    if (leadKind === null || (leadKind === 'understudy' && E.kind !== 'understudy')) {
      leadKind = E.kind;
      leadEntity = e;
    }
    if (E.kind === 'runner' || E.kind === 'drone') hasScout = true;
    if (fragile) E.fragile = true;
    if (!E.elite && friction > 0 && sim.rng.spawn.chance(elitePromotionChance(friction))) {
      E.elite = true;
      const h = must(e.get(Health));
      const live = getEnemyLiveState(sim.world, e);
      const mult = (live?.baseHpMult ?? getEnemyBaseHpMult(sim.world, e)) * (live?.affixHpMult ?? 1);
      const max = Math.max(1, Math.round(enemyMaxHp(E.kind, E.level, true) * mult));
      e.set(Health, { hp: Math.round((h.hp / h.max) * max), max });
      e.set(Body, { radius: ENEMY_STATS[E.kind].radius * ENEMY.eliteRadius });
    }
    e.set(Enemy, E);
    const p = must(e.get(Position));
    sx += p.x;
    sz += p.z;
    count++;
  }
  if (count === 0) return;
  if (fragile) sim.fragileNext = false;
  const cx = sx / count;
  const cz = sz / count;
  emit(sim, { type: 'wake', pack, x: cx, z: cz, count });
  if (leadKind && leadKind !== 'understudy') {
    const leadMeta = leadEntity !== null ? sim.sector2EntityMeta?.[leadEntity as number] : undefined;
    const leadLive = leadEntity !== null ? getEnemyLiveState(sim.world, leadEntity) : undefined;
    const archetype = leadLive?.archetypeId ?? leadMeta?.archetypeId;
    emitAudioEvent(sim, {
      type: 'aggro',
      kind: leadKind,
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
      x: cx,
      z: cz,
    });
  }

  // Organic pack-to-pack communication: pull 0–2 nearby packs with seeded probability (never cascades past depth 1).
  if (chainDepth < 1) {
    const commRadius = hasScout ? 13.5 : 10.5;
    const commR2 = commRadius * commRadius;
    const nearbyPacks = new Set<number>();
    for (const other of sim.world.query(Enemy, Position)) {
      const OE = must(other.get(Enemy));
      if (OE.awake || OE.pack === pack) continue;
      const op = must(other.get(Position));
      const d2 = (op.x - cx) ** 2 + (op.z - cz) ** 2;
      if (d2 <= commR2) nearbyPacks.add(OE.pack);
    }
    let pulled = 0;
    const pullChance = hasScout ? 0.58 : 0.42;
    for (const nextPack of nearbyPacks) {
      if (pulled >= 2) break;
      if (sim.rng.spawn.chance(pullChance)) {
        pulled++;
        wakePack(sim, nextPack, chainDepth + 1);
      }
    }
  }
}

export interface HitOpts {
  /** Roll a crit with the player's stats. */
  crit?: boolean;
  /** Crit decided by the caller (delayed hits). */
  forceCrit?: boolean;
  dirX: number;
  dirZ: number;
  knockback: number;
  stagger: number;
  /** Heal the player by leechPct of the damage. */
  leech?: boolean;
  /** A delayed Chromatic Shearing hit: never crits and never causes a kill shockwave. */
  delayed?: boolean;
  /** Secondary perk/splash hit (seismic shockwave, arc chain, harmonic burst): never recurses. */
  secondary?: boolean;
  /** Optional elemental ailment buildup values to apply on hit. */
  ailments?: Partial<Record<EnemyAilmentId, number>>;
  /** Optional tileset ID override for Sector 2+ combo gate resolution. */
  tilesetId?: string;
}

export interface CombatAilmentOpts {
  /** Secondary splash/proc: suppresses cross-ailment combo detonation so combos never recurse. */
  secondary?: boolean;
  /** Optional telemetry source label. */
  source?: string;
  /** Optional tileset ID override for Sector 2+ combo gate resolution. */
  tilesetId?: string;
}

function resolveCombatTilesetId(sim: SimInternal, override?: string): string | undefined {
  if (override !== undefined) return override;
  const theme = sim.level.theme;
  if (theme === 'tenement' || theme === 'foundry' || theme === 'stacks') {
    return sectorTileset(theme, sim.level.seed, sim.level.depth);
  }
  return undefined;
}

/**
 * Applies elemental ailment buildup to a living hostile in live combat.
 * Cross-ailment combo detonations are gated to Sector 2+ (Unit Level >= 7 or Sector 2+ combat zones)
 * and guarded by `!opts?.secondary` so detonations never recurse infinitely.
 */
export function applyCombatAilmentToEnemy(
  sim: SimInternal,
  e: Entity,
  ailment: EnemyAilmentId,
  rawAmount: number,
  opts?: CombatAilmentOpts,
): ApplyEnemyAilmentResult {
  if (!sim.world.has(e) || !e.has(Enemy)) {
    return { applied: false, activated: false, buildup: 0, stacks: 0, combo: null };
  }
  const r = run(sim.world);
  const tilesetId = resolveCombatTilesetId(sim, opts?.tilesetId);
  const allowCombo = !opts?.secondary && areAilmentCombosUnlocked(r.level, r.scene, tilesetId);
  const result = applyEnemyAilmentBuildup(sim, e, ailment, rawAmount, opts?.source ?? 'combat_hit', {
    allowCombo,
  });
  if (result.combo) {
    emit(sim, {
      type: 'explosion',
      x: result.combo.x,
      z: result.combo.z,
      radius: result.combo.radius,
    });
  }
  return result;
}

/** Crit chance (0..1) of a player hit on this target; conditional affixes count at the moment of the hit. */
function critChance(sim: SimInternal, E: { elite: boolean; state: string }, bonusCritPct = 0): number {
  const c = sim.p.cond;
  let pct = bonusCritPct;
  if (E.elite) pct += c.elite.critPct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.critPct ?? 0;
  return sheetCritChance(sim.p.stats, pct);
}

/** Crit multiplier of a player hit on this target. */
function critMult(sim: SimInternal, E: { elite: boolean; state: string }): number {
  const s = sim.p.stats;
  const c = sim.p.cond;
  const pl = sim.player ? sim.player.get(Player) : undefined;
  const still =
    pl && pl.weaponClass === 'rifle' && pl.stillSteps >= RIFLE_STILL.fullSteps
      ? (s.stillCritPct ?? 0) + (c.still.stillCritPct ?? 0)
      : 0;
  let pct = still;
  if (E.elite) pct += c.elite.critDamagePct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.critDamagePct ?? 0;
  return sheetCritMult(s, pct);
}

/**
 * Damage percentage that conditional affixes add on this target. Percentages add before multiplying,
 * so the caller rescales a raw amount that already carries the sheet's damagePct.
 */
function condDamagePct(sim: SimInternal, E: { elite: boolean; state: string }): number {
  const c = sim.p.cond;
  let pct = 0;
  if (E.elite) pct += c.elite.damagePct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.damagePct ?? 0;
  return pct;
}

/** Applies player damage to an enemy. Returns the damage dealt (0 when the target is gone). */
export function damageEnemy(sim: SimInternal, e: Entity, raw: number, o: HitOpts): number {
  if (!sim.world.has(e) || !e.has(Enemy)) return 0;
  const E = must(e.get(Enemy));
  if (E.kind === 'understudy' && isBossInvulnerable(sim.world, e)) {
    return 0;
  }
  const S = ENEMY_STATS[E.kind];
  const pos = must(e.get(Position));
  const chassisMods = getActiveChassisProfileModifiers(sim);
  const mechanics = chassisMods.mechanics;
  const chassisRuntime = getChassisCombatState(sim.world);
  const isPrimaryHit = !o.secondary && !o.delayed && !o.forceCrit;

  let playerDist = Number.POSITIVE_INFINITY;
  if (sim.player) {
    const pp = sim.player.get(Position);
    if (pp) {
      playerDist = Math.hypot(pos.x - pp.x, pos.z - pp.z);
    }
  }

  let crit = o.forceCrit ?? false;
  let amount = raw;
  // Weapon hits (those that roll a crit, and delayed Shearing parts) take conditional damage affixes.
  if (o.crit || o.delayed) {
    const extra = condDamagePct(sim, E);
    const sheetMult = 1 + (sim.p.stats.damagePct ?? 0) / 100;
    if (extra !== 0 && sheetMult > 0) amount *= (sheetMult + extra / 100) / sheetMult;
  }

  // Vanguard Breacher mid-tier: close-range impact bonus.
  if (isPrimaryHit) {
    const closeRangeBonusPct = numericMechanic(mechanics, 'closeRangeImpactBonusPct');
    if (closeRangeBonusPct > 0 && playerDist <= VANGUARD_CLOSE_RANGE_METERS) {
      amount *= 1 + closeRangeBonusPct / 100;
    }
  }

  // Vanguard Breacher endgame: staggered targets take bonus follow-up impact damage.
  if (!o.secondary && E.state === 'stagger') {
    const staggerVulnPct = numericMechanic(mechanics, 'staggerVulnerabilityPct');
    if (staggerVulnPct > 0) {
      amount *= 1 + staggerVulnPct / 100;
    }
  }

  // Optic Marksman mid-tier: Telemetry Lock bonus crit chance on locked or long-range targets.
  let telemetryCritPct = 0;
  if (isPrimaryHit) {
    const lockBonus = numericMechanic(mechanics, 'targetLockBonusCritPct');
    if (lockBonus > 0 && (chassisRuntime.lockedTarget === e || playerDist >= OPTIC_TELEMETRY_RANGE_METERS)) {
      telemetryCritPct = lockBonus;
    }
  }

  if (o.crit) {
    crit = sim.rng.combat.chance(critChance(sim, E, telemetryCritPct));
    if (crit) amount *= critMult(sim, E);
  }

  const h = must(e.get(Health));
  const executeThresholdPct = !o.secondary ? numericMechanic(mechanics, 'executeThresholdPct') : 0;

  // Optic Marksman endgame: Zero-Latency weakpoint multiplier on crits against staggered or low-HP bosses.
  if (crit && !o.secondary) {
    const weakpointMult = numericMechanic(mechanics, 'zeroLatencyWeakpointMult');
    const isLowHpBoss =
      E.kind === 'understudy' &&
      executeThresholdPct > 0 &&
      h.max > 0 &&
      (h.hp / h.max) * 100 <= executeThresholdPct;
    if (weakpointMult > 1 && (E.state === 'stagger' || isLowHpBoss)) {
      amount *= weakpointMult;
    }
  }

  const live = getEnemyLiveState(sim.world, e);
  const s2Meta = sim.sector2EntityMeta?.[e as number];
  const archetype = live?.archetypeId ?? s2Meta?.archetypeId;
  if (E.fragile) amount *= RATING.fragileMult;
  else amount -= S.armor + (live?.affixArmorBonus ?? 0);
  if (live) {
    const playerLevel = Math.max(1, run(sim.world).level);
    const levelMods = computeLevelDeltaCombatModifiers(live.spawnLevel, playerLevel);
    amount *= levelMods.damageTakenMult;
    const regenDelay =
      ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.kind === 'ferrofluid_lunge'
        ? ACT2_ENEMY_ROSTER.ferrofluid_hound.mechanic.ferroArmorRegenDelaySteps
        : 90;
    live.regenCooldownSteps = regenDelay;
    live.shieldRegenDelaySteps = ACT2_AFFIX_DEFS.shielded.shieldRegenDelaySteps;
  }
  const ailmentVulnMult = enemyIncomingDamageMult(sim, e);
  if (ailmentVulnMult !== 1) amount *= ailmentVulnMult;
  amount = Math.max(1, Math.round(amount * 10) / 10);

  // Optic Marksman endgame: execute non-boss targets at or below executeThresholdPct HP.
  if (executeThresholdPct > 0 && E.kind !== 'understudy' && h.max > 0 && h.hp > 0) {
    const postHitHp = h.hp - amount;
    if (postHitHp > 0 && (postHitHp / h.max) * 100 <= executeThresholdPct) {
      amount = Math.max(amount, Math.round(h.hp * 10) / 10);
    }
  }

  const tick = sim.world.get(Clock)?.tick ?? 0;
  const hasPhased = Boolean(
    live?.act2Affixes?.includes('phased') || (s2Meta && live?.affixes.includes('phase_flicker')),
  );
  const phasedActive = hasPhased && isAct2PhaseWindowActive(ACT2_AFFIX_DEFS.phased, tick);
  let shieldAbsorbed = 0;
  let hpDamage = amount;

  if (live && ((live.shieldPool ?? 0) > 0 || phasedActive)) {
    const shieldRes = applyAct2ShieldAbsorption({
      hp: h.hp,
      shield: live.shieldPool ?? 0,
      rawDamage: amount,
      armor: 0,
      phasedActive,
      phaseDamageReduction: ACT2_AFFIX_DEFS.phased.phaseDamageReduction,
    });
    live.shieldPool = shieldRes.nextShield;
    shieldAbsorbed = shieldRes.shieldAbsorbed;
    hpDamage = shieldRes.hpDamage;
    amount = hpDamage;
  }

  h.hp -= hpDamage;
  if (h.hp <= 0 && opensCore(sim.world, e)) h.hp = 1;
  e.set(Health, h);
  const killed = h.hp <= 0;
  if (isPrimaryHit) {
    chassisRuntime.lockedTarget = killed ? null : e;
  } else if (killed && chassisRuntime.lockedTarget === e) {
    chassisRuntime.lockedTarget = null;
  }
  emit(sim, {
    type: 'hit',
    target: e as number,
    x: pos.x,
    z: pos.z,
    amount: hpDamage + shieldAbsorbed,
    crit,
    player: false,
    killed,
  });
  if (shieldAbsorbed > 0) {
    emitAudioEvent(sim, {
      type: 'affix',
      affix: 'shielded',
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
      x: pos.x,
      z: pos.z,
    });
  }
  if (phasedActive) {
    emitAudioEvent(sim, {
      type: 'affix',
      affix: 'phased',
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
      x: pos.x,
      z: pos.z,
    });
  }
  if (!killed && E.kind !== 'understudy') {
    emitAudioEvent(sim, {
      type: 'hurt',
      kind: E.kind,
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
      x: pos.x,
      z: pos.z,
    });
  }
  if (o.leech && sim.player) {
    const leech = sim.p.stats.leechPct ?? 0;
    if (leech > 0) {
      const ph = must(sim.player.get(Health));
      if (ph.hp > 0)
        sim.player.set(Health, { hp: Math.min(ph.max, ph.hp + (amount * leech) / 100), max: ph.max });
    }
  }
  if (crit && !o.forceCrit && !o.delayed && !o.secondary && sim.player) {
    const ph = must(sim.player.get(Health));
    if (ph.hp > 0) {
      const siphon = onSurvivalCritOrKill(getPassiveSkillsState(sim), {
        kind: 'crit',
        hp: ph.hp,
        maxHp: ph.max,
      });
      if (siphon.hpRestored > 0) {
        sim.player.set(Health, { hp: siphon.hp, max: ph.max });
      }
      for (const ev of siphon.events) {
        emit(sim, ev as unknown as Parameters<typeof emit>[1]);
      }
    }
  }
  if (!E.awake) wakePack(sim, E.pack);

  // Arc Technician mid/endgame: Conductive Relay arc chain + Harmonic Overload stack detonation.
  const overloadAilmentPct = numericMechanic(mechanics, 'overloadAilmentPotencyPct');
  const ailmentPotencyMult = 1 + overloadAilmentPct / 100;
  if (isPrimaryHit) {
    const totalChainTargets =
      numericMechanic(mechanics, 'arcChainTargets') + numericMechanic(mechanics, 'extraArcChainTargets');
    const arcChainDamagePct = numericMechanic(mechanics, 'arcChainDamagePct');
    if (totalChainTargets > 0 && arcChainDamagePct > 0) {
      const chainR2 = ARC_CHAIN_RADIUS_METERS * ARC_CHAIN_RADIUS_METERS;
      const candidates: Array<{ entity: Entity; d2: number; dx: number; dz: number }> = [];
      for (const other of [...sim.world.query(Enemy, Position)]) {
        if (other === e || !sim.world.has(other)) continue;
        const op = other.get(Position);
        if (!op) continue;
        const dx = op.x - pos.x;
        const dz = op.z - pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= chainR2) {
          candidates.push({ entity: other, d2, dx, dz });
        }
      }
      candidates.sort((a, b) => a.d2 - b.d2 || (a.entity as number) - (b.entity as number));
      const chainDmg = Math.max(1, Math.round(amount * (arcChainDamagePct / 100) * 10) / 10);
      const chainStagger = Math.round(o.stagger * 0.35 * ailmentPotencyMult);
      for (let i = 0; i < Math.min(totalChainTargets, candidates.length); i++) {
        const target = candidates[i];
        if (!target || !sim.world.has(target.entity)) continue;
        const d = Math.sqrt(target.d2) || 1;
        damageEnemy(sim, target.entity, chainDmg, {
          crit: false,
          secondary: true,
          dirX: target.dx / d,
          dirZ: target.dz / d,
          knockback: 0.15,
          stagger: chainStagger,
          leech: false,
        });
      }
    }

    if (mechanics.harmonicDetonationOnFullStacks === true) {
      chassisRuntime.capacitorStacks++;
      if (chassisRuntime.capacitorStacks >= ARC_HARMONIC_STACK_THRESHOLD) {
        chassisRuntime.capacitorStacks = 0;
        const burstR = ARC_HARMONIC_RADIUS_METERS;
        const burstR2 = burstR * burstR;
        const burstDmg = Math.max(4, Math.round(amount * 0.75 * ailmentPotencyMult));
        emit(sim, { type: 'static', x: pos.x, z: pos.z, radius: burstR });
        for (const other of [...sim.world.query(Enemy, Position)]) {
          if (other === e || !sim.world.has(other)) continue;
          const op = other.get(Position);
          if (!op) continue;
          const dx = op.x - pos.x;
          const dz = op.z - pos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= burstR2) {
            const d = Math.sqrt(d2) || 1;
            damageEnemy(sim, other, burstDmg, {
              crit: false,
              secondary: true,
              dirX: dx / d,
              dirZ: dz / d,
              knockback: 0.5,
              stagger: Math.round(45 * ailmentPotencyMult),
              leech: false,
            });
          }
        }
      }
    }
  }

  if (killed) {
    // Optic Marksman endgame: critical eliminations reset dodge cooldown.
    if (crit && !o.secondary && !o.delayed && mechanics.critKillCooldownReset === true && sim.player) {
      const P = must(sim.player.get(Player));
      if (P.dodgeCooldown > 0) {
        P.dodgeCooldown = 0;
        sim.player.set(Player, P);
      }
    }
    killEnemy(sim, e, crit);
    // Kinetic shockwave splash on Crit Kills or Elite Kills for explosive pack-clearing fun!
    if ((crit || E.elite) && !o.forceCrit && !o.delayed && !o.secondary) {
      const blastR = E.elite ? 3.2 : 2.5;
      const blastR2 = blastR * blastR;
      const splashDmg = Math.max(4, Math.round(amount * (E.elite ? 0.45 : 0.32)));
      emit(sim, { type: 'explosion', x: pos.x, z: pos.z, radius: blastR });
      for (const other of [...sim.world.query(Enemy, Position)]) {
        if (other === e || !sim.world.has(other)) continue;
        const op = other.get(Position);
        if (!op) continue;
        const dx = op.x - pos.x;
        const dz = op.z - pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.001 && d2 <= blastR2) {
          const d = Math.sqrt(d2);
          damageEnemy(sim, other, splashDmg, {
            crit: false,
            forceCrit: true, // marks splash so it never infinite-recurses
            secondary: true,
            dirX: dx / d,
            dirZ: dz / d,
            knockback: 0.65,
            stagger: 35,
            leech: false,
          });
        }
      }
    }
    return amount;
  }
  // Live combat ailment buildup + Sector 2+ gated cross-ailment combo detonation (guarded against recursion).
  if (!o.secondary && sim.world.has(e) && e.has(Enemy)) {
    if (o.ailments) {
      for (const ailmentId of ENEMY_AILMENT_IDS) {
        const rawBuildup = o.ailments[ailmentId];
        if (typeof rawBuildup !== 'number' || !Number.isFinite(rawBuildup) || rawBuildup <= 0) continue;
        if (!sim.world.has(e) || !e.has(Enemy)) break;
        applyCombatAilmentToEnemy(sim, e, ailmentId, rawBuildup * ailmentPotencyMult, {
          secondary: o.secondary,
          source: 'combat_hit',
          tilesetId: o.tilesetId,
        });
      }
    }
    if (!o.delayed && o.stagger >= SHATTER_IMPACT_THRESHOLD && sim.world.has(e) && e.has(Enemy)) {
      const r = run(sim.world);
      const tilesetId = resolveCombatTilesetId(sim, o.tilesetId);
      const allowCombo = areAilmentCombosUnlocked(r.level, r.scene, tilesetId);
      const shatter = applyEnemyImpact(sim, e, o.stagger, SHATTER_IMPACT_THRESHOLD, { allowCombo });
      if (shatter) {
        emit(sim, { type: 'explosion', x: shatter.x, z: shatter.z, radius: shatter.radius });
      }
    }
    if (!sim.world.has(e) || !e.has(Enemy)) return amount;
  }
  // Knockback, scaled down for heavy bodies.
  if (o.knockback > 0) {
    const k = o.knockback / Math.sqrt(Math.max(1, S.staggerResist)) / (E.elite ? 1.3 : 1);
    moveCircle(sim.nav, pos, o.dirX * k, o.dirZ * k, must(e.get(Body)).radius);
    e.set(Position, pos);
  }
  const E2 = must(e.get(Enemy));
  if (E2.state !== 'frozen') {
    let momentumStaggerPct = 0;
    if (isPrimaryHit) {
      const stackPct = numericMechanic(mechanics, 'staggerMomentumStackPct');
      const maxStacks = numericMechanic(mechanics, 'maxMomentumStacks');
      if (stackPct > 0 && maxStacks > 0) {
        const tick = sim.world.get(Clock)?.tick ?? 0;
        if (tick - chassisRuntime.lastMomentumTick > VANGUARD_MOMENTUM_DECAY_STEPS) {
          chassisRuntime.momentumStacks = 0;
        }
        momentumStaggerPct = chassisRuntime.momentumStacks * stackPct;
        chassisRuntime.momentumStacks = Math.min(maxStacks, chassisRuntime.momentumStacks + 1);
        chassisRuntime.lastMomentumTick = tick;
      }
    }
    const totalStaggerPct = (sim.p.stats.staggerPct ?? 0) + momentumStaggerPct + overloadAilmentPct;
    E2.stagger += (o.stagger * (1 + totalStaggerPct / 100)) / S.staggerResist;
    let triggeredStagger = false;
    if (E2.stagger >= 100) {
      E2.stagger = 0;
      E2.state = 'stagger';
      E2.stateSteps = 0;
      triggeredStagger = true;
    }
    e.set(Enemy, E2);

    if (triggeredStagger) {
      // Arc Technician mid-tier: energy refund on ailment/stagger trigger.
      const energyRefund = numericMechanic(mechanics, 'energyRefundOnAilment');
      if (energyRefund > 0 && sim.player) {
        const P = must(sim.player.get(Player));
        P.energy = Math.min(P.energyMax, P.energy + energyRefund);
        sim.player.set(Player, P);
      }

      // Vanguard Breacher endgame: Seismic Overdrive shockwave on stagger.
      if (!o.secondary && !o.delayed && mechanics.seismicShockwaveOnStagger === true) {
        const shockR = numericMechanic(mechanics, 'shockwaveRadiusMeters') || 4.5;
        const shockR2 = shockR * shockR;
        const shockMult = numericMechanic(mechanics, 'shockwaveDamageMult') || 1.45;
        const shockDmg = Math.max(4, Math.round(amount * shockMult));
        emit(sim, { type: 'explosion', x: pos.x, z: pos.z, radius: shockR });
        for (const other of [...sim.world.query(Enemy, Position)]) {
          if (other === e || !sim.world.has(other)) continue;
          const op = other.get(Position);
          if (!op) continue;
          const dx = op.x - pos.x;
          const dz = op.z - pos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= shockR2) {
            const d = Math.sqrt(d2) || 1;
            damageEnemy(sim, other, shockDmg, {
              crit: false,
              secondary: true,
              dirX: dx / d,
              dirZ: dz / d,
              knockback: 0.9,
              stagger: 25,
              leech: false,
            });
          }
        }
      }
    }
  }
  if (E.kind === 'understudy') {
    const curHealth = e.get(Health);
    if (curHealth) {
      const phaseShift = onBossDamaged(sim, e, curHealth.hp, curHealth.max);
      if (phaseShift) {
        emitAudioEvent(sim, {
          type: 'phase',
          ...bossEventIds(sim, e, s2Meta?.archetypeId ?? live?.archetypeId),
          phase: phaseShift.toPhase,
          invulnTicks: phaseShift.invulnTicks,
          x: phaseShift.originX,
          z: phaseShift.originZ,
        });
      }
    }
  }
  return amount;
}

export interface ProvingHitOpts {
  /** Roll a crit with the player's stats. */
  crit?: boolean;
  /** Crit decided by the caller (delayed hits). */
  forceCrit?: boolean;
  /** Optional ailment buildup values to apply on hit. */
  ailments?: Partial<Record<ProvingAilment, number>>;
  /** Stagger buildup applied to the proving target. */
  stagger?: number;
  /** Heal the player by leechPct of the damage dealt. */
  leech?: boolean;
  /** Delayed Chromatic Shearing hit: skips crit siphon. */
  delayed?: boolean;
}

/**
 * Applies a player weapon or skill hit to a Proving Bay target using the player's
 * stats, conditional affixes (elite / staggered), crit rolls, leech, and survival passives.
 */
export function hitProvingTarget(
  sim: SimInternal,
  target: ProvingTarget,
  raw: number,
  o: ProvingHitOpts = {},
): ProvingHitResult | null {
  const bay = sim.provingBay;
  if (!bay) return null;

  const targetProfile = {
    elite: target.elite,
    state: target.ailmentActiveSteps.stagger > 0 ? 'stagger' : 'idle',
  };

  let amount = raw;
  if (o.crit || o.delayed) {
    const extra = condDamagePct(sim, targetProfile);
    const sheetMult = 1 + (sim.p.stats.damagePct ?? 0) / 100;
    if (extra !== 0 && sheetMult > 0) amount *= (sheetMult + extra / 100) / sheetMult;
  }

  let crit = o.forceCrit ?? false;
  if (o.crit) {
    crit = sim.rng.combat.chance(critChance(sim, targetProfile));
  }
  const mult = crit ? critMult(sim, targetProfile) : 1;

  const chassisMods = getActiveChassisProfileModifiers(sim);
  const overloadAilmentPct = numericMechanic(chassisMods.mechanics, 'overloadAilmentPotencyPct');
  const ailmentMult = 1 + overloadAilmentPct / 100;
  const ailments: Partial<Record<ProvingAilment, number>> = o.ailments ? { ...o.ailments } : {};
  if (ailmentMult > 1) {
    for (const key of Object.keys(ailments) as ProvingAilment[]) {
      const val = ailments[key];
      if (val !== undefined && val > 0) {
        ailments[key] = val * ailmentMult;
      }
    }
  }
  if (o.stagger && o.stagger > 0) {
    const staggerAmt = o.stagger * (1 + ((sim.p.stats.staggerPct ?? 0) + overloadAilmentPct) / 100);
    ailments.stagger = (ailments.stagger ?? 0) + staggerAmt;
  }

  const res = damageProvingTarget(
    bay,
    target.id,
    {
      amount: Math.max(0, amount),
      crit,
      critMult: mult,
      ailments,
    },
    sim.events,
  );

  const dealt = res.effectiveDamage;
  if (o.leech && sim.player && dealt > 0) {
    const leech = sim.p.stats.leechPct ?? 0;
    if (leech > 0) {
      const ph = must(sim.player.get(Health));
      if (ph.hp > 0) {
        sim.player.set(Health, { hp: Math.min(ph.max, ph.hp + (dealt * leech) / 100), max: ph.max });
      }
    }
  }
  if (crit && !o.forceCrit && !o.delayed && sim.player) {
    const ph = must(sim.player.get(Health));
    if (ph.hp > 0) {
      const siphon = onSurvivalCritOrKill(getPassiveSkillsState(sim), {
        kind: 'crit',
        hp: ph.hp,
        maxHp: ph.max,
      });
      if (siphon.hpRestored > 0) {
        sim.player.set(Health, { hp: siphon.hp, max: ph.max });
      }
      for (const ev of siphon.events) {
        emit(sim, ev as unknown as Parameters<typeof emit>[1]);
      }
    }
  }
  return res;
}

function killPaint(sim: SimInternal, crit: boolean): PaintId {
  const fx = sim.p.effects;
  if (fx.has('industrial_cyan')) return Paint.CYAN;
  if (fx.has('monochrome_bleach')) return Paint.WHITE;
  if (crit && fx.has('sodium_overdrive')) return Paint.AMBER;
  return Paint.CRIMSON;
}

/** Ids of a boss sound event: its model id as `kind`, and the id of its own sound set where it has one. */
function bossEventIds(
  sim: SimInternal,
  e: Entity,
  archetype: string | undefined,
): { kind: string; archetype?: string } {
  if (archetype && archetype !== 'understudy') return { kind: archetype, archetype };
  const soundId = zoneBossSoundId(sim.world, e);
  return {
    kind: getLiveBossState(sim.world, e)?.bossArchetype ?? 'ochre_sovereign',
    ...(soundId ? { archetype: soundId } : {}),
  };
}

/** Death: event, paint, drops, rating; the entity becomes a corpse. */
export function killEnemy(sim: SimInternal, e: Entity, crit: boolean): void {
  const E = must(e.get(Enemy));
  const pos = must(e.get(Position));
  const extra = sim.enemyExtra.get(e);
  const liveAtDeath = getEnemyLiveState(sim.world, e);
  const s2Meta = sim.sector2EntityMeta?.[e as number];
  const archetype = liveAtDeath?.archetypeId ?? s2Meta?.archetypeId;
  emit(sim, {
    type: 'death',
    entity: e as number,
    kind: E.kind,
    x: pos.x,
    z: pos.z,
    elite: E.elite,
    ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
  });
  if (E.kind === 'understudy') {
    emitAudioEvent(sim, {
      type: 'boss',
      action: 'death',
      ...bossEventIds(sim, e, archetype),
      x: pos.x,
      z: pos.z,
    });
  }
  if (liveAtDeath?.affixes.includes('volatile_core')) {
    emitAudioEvent(sim, { type: 'affix', affix: 'volatile_sump', x: pos.x, z: pos.z });
  }
  if (liveAtDeath?.act2Affixes?.includes('volatile')) {
    const volDef = ACT2_AFFIX_DEFS.volatile;
    queueDeathBlast(sim, {
      kind: E.kind,
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
      x: pos.x,
      z: pos.z,
      radius: volDef.deathExplosionRadius,
      damage: Math.round(
        enemyDamage(E.kind, liveAtDeath.spawnLevel, E.elite) *
          (extra?.floorDamage ?? 1) *
          volDef.deathExplosionDamageMult,
      ),
      level: liveAtDeath.spawnLevel,
    });
  }
  const rng = sim.rng.combat;
  const radius =
    (PAINT_RULES.killRadiusMin + rng.next() * (PAINT_RULES.killRadiusMax - PAINT_RULES.killRadiusMin)) *
    (1 + (sim.p.stats.splatterPct ?? 0) / 100) *
    splatScale(sim.level);
  splatBlob(sim, pos.x, pos.z, radius, killPaint(sim, crit), rng.range(0, Math.PI * 2));
  if (crit && sim.p.effects.has('cut_to_black') && paintCell(sim, pos.x, pos.z, Paint.VOID)) {
    emit(sim, { type: 'splat', x: pos.x, z: pos.z, radius: 0.5, paint: Paint.VOID, angle: 0, streak: 0 });
  }
  const r = run(sim.world);
  const inv = inventory(sim.world);
  const isBoss = E.kind === 'understudy';
  const live = getEnemyLiveState(sim.world, e);
  const effectiveEnemyLevel = live?.spawnLevel ?? E.level;
  const lootMult = isBoss ? NO_LOOT_MULT : campaignLootMult(sim, e, E.elite);
  const rolls = s2Meta
    ? rollSector2Drops(sim, {
        meta: s2Meta,
        elite: E.elite,
        level: effectiveEnemyLevel,
        friction: r.friction,
        scripPct: sim.p.stats.scripPct ?? 0,
        lootMult,
      })
    : (() => {
        const dropCtx = {
          enemyKind: E.kind,
          elite: E.elite,
          level: effectiveEnemyLevel,
          friction: r.friction,
          compliance: r.compliance,
          scripPct: sim.p.stats.scripPct ?? 0,
          lootMult,
          ...(isBoss ? { isBoss: true, boss: true } : {}),
        };
        const baseRolls = rollDrops(sim.rng.loot, inv, dropCtx as Parameters<typeof rollDrops>[2]);
        if (isBoss) {
          const tierLevel = Math.max(1, r.level);
          let sawItem = false;
          for (const roll of baseRolls) {
            if (roll.what !== 'item') continue;
            sawItem = true;
            const bossTier = rollTier(sim.rng.loot, {
              level: tierLevel,
              elite: E.elite,
              friction: r.friction,
              boss: true,
            });
            const bossItem = generateItem(sim.rng.loot, inv, {
              level: effectiveEnemyLevel,
              tier: bossTier,
              friction: r.friction,
            });
            roll.tier = bossItem.tier;
            roll.item = bossItem;
          }
          if (!sawItem) {
            const bossTier = rollTier(sim.rng.loot, {
              level: tierLevel,
              elite: E.elite,
              friction: r.friction,
              boss: true,
            });
            const bossItem = generateItem(sim.rng.loot, inv, {
              level: effectiveEnemyLevel,
              tier: bossTier,
              friction: r.friction,
            });
            baseRolls.push({ what: 'item', amount: 1, tier: bossItem.tier, item: bossItem });
          }
        }
        return baseRolls;
      })();
  // The guaranteed drop is the only gear in the prologue, so nothing can be mistaken for it.
  spawnDrops(sim, pos.x, pos.z, inActivePrologue(sim) ? rolls.filter((d) => d.what !== 'item') : rolls);
  const campaignXp = payCampaignKill(sim, e, E.kind, E.elite);
  if (live) {
    const playerLevel = Math.max(1, r.level);
    const levelMods = computeLevelDeltaCombatModifiers(live.spawnLevel, playerLevel);
    const baseXp = campaignXp ?? killXp(live.spawnLevel, E.elite, isBoss);
    onKill(sim, live.spawnLevel, E.elite, isBoss, baseXp * levelMods.xpMult);
  } else {
    onKill(sim, E.level, E.elite, isBoss, campaignXp ?? undefined);
  }
  sim.p.energyGain += PLAYER.energyPerKill;
  if (sim.player) {
    const ph = must(sim.player.get(Health));
    if (ph.hp > 0) {
      const siphon = onSurvivalCritOrKill(getPassiveSkillsState(sim), {
        kind: 'kill',
        hp: ph.hp,
        maxHp: ph.max,
      });
      if (siphon.hpRestored > 0) {
        sim.player.set(Health, { hp: siphon.hp, max: ph.max });
      }
      for (const ev of siphon.events) {
        emit(sim, ev as unknown as Parameters<typeof emit>[1]);
      }
    }
  }
  // Becomes a corpse: same entity id, so the view can play the death on the same mesh.
  e.remove(Enemy, Health, Body, Velocity);
  e.add(Corpse({ kind: E.kind, steps: ENEMY.corpseSteps }));
  sim.enemyExtra.delete(e);
  clearEnemyLiveState(sim.world, e);
  clearLiveBossState(sim.world, e);
  if (extra?.guard) {
    sim.guards--;
    const rr = run(sim.world);
    // In the prologue the exit opens with the guaranteed drop, not with the last guard.
    if (sim.guards <= 0 && !rr.exitOpen && rr.scene !== 'hub' && !inActivePrologue(sim)) {
      rr.exitOpen = true;
      sim.world.set(Run, rr);
      emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
    }
  }
}

/** Corpses dissolve into staging foam after their timer. */
export function corpseStep(sim: SimInternal): void {
  stepLiveBossChoreography(sim);
  for (const e of sim.world.query(Corpse, Position)) {
    const c = must(e.get(Corpse));
    c.steps--;
    if (c.steps > 0) {
      e.set(Corpse, c);
      continue;
    }
    const p = must(e.get(Position));
    if (paintCell(sim, p.x, p.z, Paint.FOAM)) {
      emit(sim, { type: 'splat', x: p.x, z: p.z, radius: 0.5, paint: Paint.FOAM, angle: 0, streak: 0 });
    }
    emit(sim, { type: 'foam', x: p.x, z: p.z });
    e.destroy();
  }
}

export interface HurtPlayerOpts {
  isProjectile?: boolean;
  /** Level of the attacker when `source` is not given (bolts, death explosions). */
  attackerLevel?: number;
  /** Steps the marker of this attack was shown. */
  warnSteps?: number;
  /** One tick of a lasting hazard: neither stopped by the grace period nor starting it. */
  tick?: boolean;
}

/** Level an enemy fights at. */
export function enemyFightLevel(sim: SimInternal, e: Entity): number | undefined {
  if (!sim.world.has(e)) return undefined;
  return getEnemyLiveState(sim.world, e)?.spawnLevel ?? e.get(Enemy)?.level;
}

/**
 * Damages the player. Returns false when iframes or death absorbed it (`dodged` true for iframes).
 * Armour: damage * 100 / (100 + armor), then survival passive mitigation, shields, and cheat-death.
 */
export function hurtPlayer(
  sim: SimInternal,
  raw: number,
  fromX: number,
  fromZ: number,
  knockback: number,
  source: Entity | null,
  opts?: HurtPlayerOpts,
): boolean {
  const pe = sim.player;
  if (!pe) return false;
  const P = must(pe.get(Player));
  const h = must(pe.get(Health));
  if (P.state === 'dead' || h.hp <= 0) return false;
  if (P.iframes > 0) {
    if (source && sim.p.effects.has('missed_mark') && sim.world.has(source) && source.has(Enemy)) {
      const E = must(source.get(Enemy));
      if (E.kind !== 'understudy' && E.state !== 'frozen') {
        E.state = 'frozen';
        E.stateSteps = 0;
        source.set(Enemy, E);
        emit(sim, { type: 'bark', ...BARKS.frozen });
      }
    }
    return false;
  }
  if (!opts?.tick && inGrace(sim)) return false;
  const attackerLevel = opts?.attackerLevel ?? (source ? enemyFightLevel(sim, source) : undefined);
  const hit = limitHit(raw, h.max, run(sim.world).level, attackerLevel, opts?.warnSteps);
  const pos = must(pe.get(Position));
  const paintArmor = sim.p.cond.paint.armor ?? 0;
  const onPaint = paintArmor !== 0 && paintAt(sim, pos.x, pos.z) !== 0;
  const rawArmor = Math.max(0, (sim.p.stats.armor ?? 0) + (onPaint ? paintArmor : 0));
  const armorShredded = (playerArmorShredByWorld.get(sim.world) ?? 0) > 0;
  const armor = armorShredded ? Math.round(rawArmor * 0.65) : rawArmor;
  const dmgRes = applySurvivalIncomingDamage(getPassiveSkillsState(sim), {
    rawDamage: hit,
    hp: h.hp,
    maxHp: h.max,
    baseArmor: armor,
    isProjectile: opts?.isProjectile,
    godMode: sim.god,
  });
  for (const ev of dmgRes.events) {
    emit(sim, ev as unknown as Parameters<typeof emit>[1]);
  }
  if (dmgRes.deflected) {
    return true;
  }
  // Debug god mode: hits still land and show, but never kill; godStep refills at step end.
  h.hp = dmgRes.hp;
  pe.set(Health, h);
  const amount = dmgRes.damageToHp;
  if (!opts?.tick) noteHit(sim, amount, h.max);
  const killed = dmgRes.killed;
  emit(sim, {
    type: 'hit',
    target: pe as number,
    x: pos.x,
    z: pos.z,
    amount,
    crit: false,
    player: true,
    killed,
  });
  if (source && sim.world.has(source) && source.has(Enemy)) {
    const SE = must(source.get(Enemy));
    const sourceLive = getEnemyLiveState(sim.world, source);
    const s2Meta = sim.sector2EntityMeta?.[source as number];
    const archetype = sourceLive?.archetypeId ?? s2Meta?.archetypeId;
    emitAudioEvent(sim, {
      type: 'attack',
      ...(SE.kind === 'understudy'
        ? bossEventIds(sim, source, archetype)
        : { kind: SE.kind, ...(archetype && archetype !== 'understudy' ? { archetype } : {}) }),
      x: fromX,
      z: fromZ,
    });
    const act2Affixes = sourceLive?.act2Affixes ?? [];
    if (act2Affixes.length > 0) {
      const primaryAct2 = act2Affixes[0];
      if (primaryAct2) {
        emitAudioEvent(sim, {
          type: 'affix',
          affix: primaryAct2,
          ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
          x: fromX,
          z: fromZ,
        });
      }
      if (act2Affixes.includes('vampiric') && amount > 0) {
        const sh = source.get(Health);
        if (sh && sh.hp > 0 && sh.hp < sh.max) {
          const heal = Math.max(1, Math.round(amount * ACT2_AFFIX_DEFS.vampiric.leechRatio));
          source.set(Health, { hp: Math.min(sh.max, sh.hp + heal), max: sh.max });
          emitAudioEvent(sim, {
            type: 'affix',
            affix: 'vampiric',
            ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
            x: fromX,
            z: fromZ,
          });
        }
      }
      for (const id of act2Affixes) {
        const ail = ACT2_AFFIX_DEFS[id].ailment;
        if (!ail) continue;
        const ailKind = ail.kind === 'thermal_burn' ? 'burn' : ail.kind === 'arc_shock' ? 'shock' : 'poison';
        applyAilmentBuildup(sim, ailKind, ail.hitBuildup, id);
      }
    } else {
      const primaryAffix = sourceLive?.affixes[0];
      if (primaryAffix) {
        emitAudioEvent(sim, { type: 'affix', affix: primaryAffix, x: fromX, z: fromZ });
      }
    }
  }
  if (knockback > 0 && !killed && amount > 0) {
    let dx = pos.x - fromX;
    let dz = pos.z - fromZ;
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) {
      dx /= len;
      dz /= len;
      moveCircle(sim.nav, pos, dx * knockback, dz * knockback, must(pe.get(Body)).radius);
      pe.set(Position, pos);
    }
  }
  if (killed) {
    playerDies(sim);
    return true;
  }
  if (amount >= h.max * PLAYER.hitStateShare && P.state !== 'attack' && P.state !== 'dodge') {
    P.state = 'hit';
    P.stateSteps = 0;
    pe.set(Player, P);
  }
  return true;
}

export function playerDies(sim: SimInternal): void {
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  P.state = 'dead';
  P.stateSteps = 0;
  P.attackSteps = 0;
  pe.set(Player, P);
  pe.set(Velocity, { x: 0, z: 0 });
  sim.p.stimSteps = 0;
  const r = run(sim.world);
  r.flow = 'dead';
  r.streak = 0;
  r.streakSteps = 0;
  sim.world.set(Run, r);
  const pos = must(pe.get(Position));
  emit(sim, { type: 'playerDeath', x: pos.x, z: pos.z });
}

registerAilmentCombatHooks({ wakePack, killEnemy });
