/**
 * Runs the Sector V enemy, elite and zone boss mechanics of `act5CollapseRoster` on the live world:
 * weaver blink and tether, arbiter shield and barrage, hound pounce and distortion field, elite
 * affixes and the helpers of the zone bosses. Movement and basic attacks stay with `enemies.ts`;
 * the finale boss has its own module.
 */
import type { Entity } from 'koota';
import {
  ACT5_ENEMY_ROSTER,
  ACT5_ZONE_BOSS_IDS,
  ACT5_ZONE_BOSS_SPECS,
  type Act5AffixDef,
  type Act5EnemyKind,
  type Act5TemporalDistortionField,
  type Act5ZoneBossSpec,
  computeAct5PlayerSpeedWithDistortion,
  evaluateAct5ArbiterShieldHit,
  evaluateAct5HoundPounce,
  evaluateAct5WeaverBlinkAndTether,
  resolveAct5Affix,
  rollAct5EliteAffix,
  stepAct5TemporalDistortionFields,
} from '../enemies/act5CollapseRoster';
import type { EnemyKind } from '../level';
import { lineOfSight } from '../nav';
import type { Sim } from '../sim';
import { Body, Clock, Enemy, Health, Player, Position } from '../traits';
import { startMarkedAbility, stopMarkedAbilities } from './abilityTurns';
import { type AilmentId, applyAilmentBuildup } from './ailments';
import { BARRAGE_WARN_STEPS, stepBarrage } from './arbiterBarrage';
import { type BossPhase, resolveBossPhaseFromRatio } from './bossChoreography';
import { circleFree, moveCircle } from './collide';
import { enemyDamage, hurtPlayer } from './combat';
import { registerCombatHooks } from './combatHooks';
import { DEATH_BLAST_WARN_STEPS } from './deathBlasts';
import { minWarnSteps } from './hitLimits';
import { emit, must, run, type SimInternal } from './internal';
import { stepLateZoneHazards } from './lateZoneHazards';
import {
  type AbilityBudget,
  type Blast,
  canSpend,
  createBudget,
  deadElite,
  spend,
  stepBlasts,
  summonAround,
  warnBlast,
} from './sectorBehaviourKit';

const mechanic = <K extends Act5EnemyKind, M extends string>(kind: K, id: M) => {
  const m = ACT5_ENEMY_ROSTER[kind].mechanic;
  if (m.kind !== id) throw new Error(`${kind} has no ${id} mechanic`);
  return m as Extract<typeof m, { kind: M }>;
};
const TETHER = mechanic('synaptic_weaver', 'synaptic_tether');
const AEGIS = mechanic('astrolabe_arbiter', 'astrolabe_aegis');
const POUNCE = mechanic('void_fracture_hound', 'void_pounce_distortion');

export const SECTOR5_ZONES = ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex'] as const;
export type Sector5Zone = (typeof SECTOR5_ZONES)[number];

export const SECTOR5_BEHAVIOUR = {
  /** Blinks and tethers a whole zone may start within `tetherWindowSteps`. */
  tetherMax: 2,
  tetherWindowSteps: 60,
  /** Pounces a whole zone may start within `pounceWindowSteps`: a swarm holds up to 24 hounds. */
  pounceMax: 3,
  pounceWindowSteps: 60,
  /** Half width of the tether line; it is aimed when the warning starts. */
  tetherHalfWidth: 0.6,
  /** More damage taken per anomaly stack, and steps without a tether hit until the stacks are gone. */
  anomalyDamagePct: 0.05,
  anomalyFadeSteps: 300,
  /** Distance to the player (m) at which a weaver or a hound circles until it is its turn. */
  tetherWaitRange: 8,
  pounceWaitRange: 4.6,
  /** Steps of the leap itself, after its warning. */
  leapSteps: 8,
  /** Reach of the landing. */
  pounceRadius: 1.1,
  /** A shield has to be at least this full once before breaking it causes another barrage. */
  barrageRearmRatio: 0.5,
  /** Warning before a dead elite explodes. */
  deathBlastSteps: DEATH_BLAST_WARN_STEPS,
  /** A summoned helper is this many levels below its boss. */
  summonLevelDelta: 3,
} as const;

/** Stand-ins have no ability: they are the plain bulk of a floor. */
const ARCHETYPE: Partial<Record<EnemyKind, Act5EnemyKind>> = {
  drone: 'synaptic_weaver',
  heretic: 'astrolabe_arbiter',
  enforcer: 'astrolabe_arbiter',
  runner: 'void_fracture_hound',
};
const BODY: Record<Act5EnemyKind, EnemyKind> = {
  synaptic_weaver: 'drone',
  astrolabe_arbiter: 'heretic',
  void_fracture_hound: 'runner',
};
const ZONE_BOSS = Object.fromEntries(
  ACT5_ZONE_BOSS_IDS.map((id) => [ACT5_ZONE_BOSS_SPECS[id].tilesetId, ACT5_ZONE_BOSS_SPECS[id]]),
) as Record<Sector5Zone, Act5ZoneBossSpec>;
const PLAYER_AILMENT = { thermal_burn: 'burn', arc_shock: 'shock', corrosive_acid: 'poison' } as const;

/** A warned ability: it hits the spot it was aimed at, not where the player is later. */
interface Aim {
  steps: number;
  readonly warnSteps: number;
  readonly x: number;
  readonly z: number;
}

export interface Sector5EnemyState {
  /** Null for zone bosses and stand-ins. */
  readonly archetype: Act5EnemyKind | null;
  readonly kind: EnemyKind;
  readonly floorDamage: number;
  affix: Act5AffixDef | null;
  /** Steps until the next tether or pounce. */
  cooldown: number;
  blinkCooldown: number;
  readonly flank: 1 | -1;
  tether: Aim | null;
  /** Warning and leap of a pounce; it is in the air for the last `leapSteps`. */
  pounce: Aim | null;
  shield: number;
  shieldMax: number;
  sinceHit: number;
  /** The next break of the shield causes a barrage. */
  barrageArmed: boolean;
  /** The shield broke; its barrage waits for its turn. */
  barrageAsked: boolean;
  /** Steps until the barrage; 0 when none is coming. */
  barrageIn: number;
  /** Full length of that warning. */
  barrageWarnSteps: number;
  bossPhase: BossPhase;
  x: number;
  z: number;
  level: number;
}

export interface Sector5Behaviours {
  readonly level: Sim['level'];
  readonly zoneId: Sector5Zone;
  readonly enemies: Map<Entity, Sector5EnemyState>;
  blasts: Blast[];
  fields: readonly Act5TemporalDistortionField[];
  /** 0..100; a full meter becomes a stack. */
  anomalyBuildup: number;
  anomalyStacks: number;
  anomalyFade: number;
  /** Enemies seen so far; seeds each elite's affix. */
  seen: number;
  readonly tethers: AbilityBudget;
  readonly pounces: AbilityBudget;
}

const byWorld = new WeakMap<object, Sector5Behaviours>();
const isSector5Zone = (id: string | undefined): id is Sector5Zone =>
  (SECTOR5_ZONES as readonly (string | undefined)[]).includes(id);

/** State of the current Sector V zone, or undefined elsewhere. For the view, the HUD and tests. */
export function readSector5Behaviours(sim: Sim): Sector5Behaviours | undefined {
  const s = byWorld.get(sim.world);
  return s?.level === sim.level ? s : undefined;
}

/** Test and debug seam: replaces an enemy's affix. */
export function forceSector5Affix(sim: Sim, e: Entity, affix: string): void {
  const st = readSector5Behaviours(sim)?.enemies.get(e);
  if (st) setAffix(st, resolveAct5Affix(affix) ?? null, e.get(Health)?.max ?? 0);
}

function setAffix(st: Sector5EnemyState, affix: Act5AffixDef | null, maxHp: number): void {
  st.affix = affix;
  // The roster gives the shield in its own health scale; live health has level and species factors.
  const own =
    st.archetype === 'astrolabe_arbiter'
      ? AEGIS.kineticShieldMax / ACT5_ENEMY_ROSTER.astrolabe_arbiter.hp
      : 0;
  st.shieldMax = Math.round(maxHp * (own + (affix?.shieldRatio ?? 0)));
  st.shield = st.shieldMax;
}

const hasBarrage = (st: Sector5EnemyState) =>
  st.archetype === 'astrolabe_arbiter' || st.affix?.id === 'astrolabe_bastion';

export function stepSector5Behaviours(simIn: Sim): void {
  const sim = simIn as SimInternal;
  const zoneId = sim.level.tilesetId;
  if (!isSector5Zone(zoneId)) {
    byWorld.delete(sim.world);
    return;
  }
  let s = readSector5Behaviours(sim);
  if (!s) {
    s = {
      level: sim.level,
      zoneId,
      enemies: new Map(),
      blasts: [],
      fields: [],
      anomalyBuildup: 0,
      anomalyStacks: 0,
      anomalyFade: 0,
      seen: 0,
      tethers: createBudget(SECTOR5_BEHAVIOUR.tetherMax, SECTOR5_BEHAVIOUR.tetherWindowSteps),
      pounces: createBudget(SECTOR5_BEHAVIOUR.pounceMax, SECTOR5_BEHAVIOUR.pounceWindowSteps),
    };
    byWorld.set(sim.world, s);
  }
  s.fields = stepAct5TemporalDistortionFields(s.fields);
  if (s.anomalyFade > 0 && --s.anomalyFade === 0) {
    s.anomalyBuildup = 0;
    s.anomalyStacks = 0;
  }
  forgetDead(sim, s);
  const tick = must(sim.world.get(Clock)).tick;
  for (const e of [...sim.world.query(Enemy, Position, Health)]) stepEnemy(sim, s, e, tick);
  s.blasts = stepBlasts(sim, s.blasts);
  stepLateZoneHazards(sim);
}

function track(
  sim: SimInternal,
  s: Sector5Behaviours,
  e: Entity,
  kind: EnemyKind,
  level: number,
): Sector5EnemyState {
  const h = must(e.get(Health));
  const st: Sector5EnemyState = {
    archetype: ARCHETYPE[kind] ?? null,
    kind,
    floorDamage: sim.enemyExtra.get(e)?.floorDamage ?? 1,
    affix: null,
    // spreads the first abilities of a pack over time
    cooldown: 30 + ((s.seen * 17) % 60),
    blinkCooldown: 0,
    flank: s.seen % 2 === 0 ? 1 : -1,
    tether: null,
    pounce: null,
    shield: 0,
    shieldMax: 0,
    sinceHit: 0,
    barrageArmed: true,
    barrageAsked: false,
    barrageIn: 0,
    barrageWarnSteps: BARRAGE_WARN_STEPS,
    bossPhase: resolveBossPhaseFromRatio(h.hp / Math.max(1, h.max)),
    x: 0,
    z: 0,
    level,
  };
  setAffix(st, null, h.max);
  s.seen++;
  s.enemies.set(e, st);
  return st;
}

type Spot = { x: number; z: number };

function stepEnemy(sim: SimInternal, s: Sector5Behaviours, e: Entity, tick: number): void {
  const E = must(e.get(Enemy));
  const h = must(e.get(Health));
  const pos = must(e.get(Position));
  const st = s.enemies.get(e) ?? track(sim, s, e, E.kind, E.level);
  // Friction can promote an enemy to elite after it spawned.
  if (E.elite && !st.affix) setAffix(st, rollAct5EliteAffix(s.level.seed + s.seen, s.zoneId), h.max);
  st.x = pos.x;
  st.z = pos.z;
  st.level = E.level;
  if (st.cooldown > 0) st.cooldown--;
  if (st.blinkCooldown > 0) st.blinkCooldown--;
  if (!E.awake || h.hp <= 0) return;
  stepShield(sim, e, st);

  const pp = sim.player?.get(Position);
  if (!pp || run(sim.world).flow === 'dead') return;
  if (E.state === 'stagger' || E.state === 'frozen') {
    // a stagger breaks a warned tether or pounce
    if (st.tether || st.pounce) stopMarkedAbilities(sim, e);
    st.tether = null;
    st.pounce = null;
  } else if (st.archetype === 'synaptic_weaver') stepWeaver(sim, s, e, st, pp, tick);
  else if (st.archetype === 'void_fracture_hound') stepHound(sim, s, e, st, pp, tick);
  if (E.kind === 'understudy') stepBoss(sim, s, e, st, h);

  const ailment = st.affix?.ailment;
  if (ailment && Math.hypot(pp.x - st.x, pp.z - st.z) <= ailment.proximityRange)
    applyAilmentBuildup(sim, PLAYER_AILMENT[ailment.kind], ailment.proximityBuildupPerStep, st.affix?.id, e);
}

// --- Synaptic Weaver ---------------------------------------------------------------------------

function weave(s: Sector5Behaviours, st: Sector5EnemyState, pp: Spot, blinkCooldown: number, flank: 1 | -1) {
  return evaluateAct5WeaverBlinkAndTether({
    weaverX: st.x,
    weaverY: st.z,
    targetX: pp.x,
    targetY: pp.z,
    blinkCooldownRemainingSteps: blinkCooldown,
    currentAnomalyBuildup: s.anomalyBuildup,
    currentAnomalyStacks: s.anomalyStacks,
    flankSign: flank,
  });
}

function stepWeaver(
  sim: SimInternal,
  s: Sector5Behaviours,
  e: Entity,
  st: Sector5EnemyState,
  pp: Spot,
  tick: number,
): void {
  if (st.tether) {
    if (--st.tether.steps > 0) return;
    fireTether(sim, s, st, st.tether, pp);
    st.tether = null;
    return;
  }
  const def = ACT5_ENEMY_ROSTER.synaptic_weaver;
  const dist = Math.hypot(pp.x - st.x, pp.z - st.z);
  if (st.cooldown > 0 || dist > def.aggroRadius || !canSpend(s.tethers, tick)) return;
  const far = dist > TETHER.blinkTriggerDistanceMeters;
  if (far) {
    if (st.blinkCooldown > 0) return;
    const radius = e.get(Body)?.radius ?? 0.5;
    const landing = [st.flank, -st.flank as 1 | -1]
      .map((flank) => weave(s, st, pp, 0, flank))
      .find(
        (r) =>
          circleFree(sim.nav, r.nextX, r.nextY, radius) &&
          lineOfSight(sim.nav, sim.level, r.nextX, r.nextY, pp.x, pp.z),
      );
    if (!landing || !startMarkedAbility(sim, e, def.telegraphSteps)) return;
    emit(sim, {
      type: 'enemy_ability',
      archetype: 'synaptic_weaver',
      action: 'blink',
      x: st.x,
      z: st.z,
      tx: landing.nextX,
      tz: landing.nextY,
    });
    st.x = landing.nextX;
    st.z = landing.nextY;
    e.set(Position, { x: st.x, z: st.z });
    st.blinkCooldown = Math.round(TETHER.blinkCooldownSteps * (st.affix?.blinkCooldownMult ?? 1));
  } else {
    if (!lineOfSight(sim.nav, sim.level, st.x, st.z, pp.x, pp.z)) return;
    if (!startMarkedAbility(sim, e, def.telegraphSteps, SECTOR5_BEHAVIOUR.tetherWaitRange)) return;
  }
  spend(s.tethers, tick);
  st.cooldown = def.attackCooldown + def.telegraphSteps;
  st.tether = { steps: def.telegraphSteps, warnSteps: def.telegraphSteps, x: pp.x, z: pp.z };
  emit(sim, {
    type: 'telegraph',
    entity: e as number,
    kind: st.kind,
    archetype: 'synaptic_weaver',
    x: st.x,
    z: st.z,
    angle: Math.atan2(pp.x - st.x, pp.z - st.z),
    arc: (2 * SECTOR5_BEHAVIOUR.tetherHalfWidth) / TETHER.tetherRangeMeters,
    range: TETHER.tetherRangeMeters,
    steps: def.telegraphSteps,
  });
}

/** The tether deals no damage; it hits along the line that was shown. */
function fireTether(sim: SimInternal, s: Sector5Behaviours, st: Sector5EnemyState, aim: Aim, pp: Spot): void {
  emit(sim, {
    type: 'enemy_ability',
    archetype: 'synaptic_weaver',
    action: 'tether',
    x: st.x,
    z: st.z,
    tx: aim.x,
    tz: aim.z,
  });
  const len = Math.hypot(aim.x - st.x, aim.z - st.z) || 1;
  const ux = (aim.x - st.x) / len;
  const uz = (aim.z - st.z) / len;
  const along = (pp.x - st.x) * ux + (pp.z - st.z) * uz;
  const beside = Math.abs((pp.x - st.x) * uz - (pp.z - st.z) * ux);
  const radius = sim.player?.get(Body)?.radius ?? 0.4;
  if (along < 0 || beside > SECTOR5_BEHAVIOUR.tetherHalfWidth + radius) return;
  if (sim.god || (sim.player?.get(Player)?.iframes ?? 0) > 0) return;
  if (!lineOfSight(sim.nav, sim.level, st.x, st.z, pp.x, pp.z)) return;
  const res = weave(s, st, pp, 1, st.flank);
  if (!res.tetherFired) return;
  s.anomalyBuildup = res.anomalyBuildup;
  s.anomalyStacks = res.anomalyStacks;
  s.anomalyFade = SECTOR5_BEHAVIOUR.anomalyFadeSteps;
}

// --- Astrolabe Arbiter -------------------------------------------------------------------------

function stepShield(sim: SimInternal, e: Entity, st: Sector5EnemyState): void {
  st.sinceHit++;
  if (!hasBarrage(st)) return;
  if (st.sinceHit >= AEGIS.shieldRegenDelaySteps && st.shield < st.shieldMax) {
    const perStep = (AEGIS.shieldRegenPerStep / AEGIS.kineticShieldMax) * st.shieldMax;
    st.shield = Math.min(st.shieldMax, st.shield + perStep);
  }
  if (st.shield >= st.shieldMax * SECTOR5_BEHAVIOUR.barrageRearmRatio) st.barrageArmed = true;
  stepBarrage(sim, e, st);
}

// --- Void Fracture Hound -----------------------------------------------------------------------

function stepHound(
  sim: SimInternal,
  s: Sector5Behaviours,
  e: Entity,
  st: Sector5EnemyState,
  pp: Spot,
  tick: number,
): void {
  const { leapSteps, pounceRadius } = SECTOR5_BEHAVIOUR;
  const leap = st.pounce;
  if (leap) {
    if (leap.steps <= leapSteps) {
      const at = { x: st.x, z: st.z };
      const share = 1 / leap.steps;
      moveCircle(sim.nav, at, (leap.x - at.x) * share, (leap.z - at.z) * share, e.get(Body)?.radius ?? 0.46);
      e.set(Position, at);
      st.x = at.x;
      st.z = at.z;
    }
    if (--leap.steps > 0) return;
    st.pounce = null;
    land(sim, s, e, st, pp);
    return;
  }
  if (!lineOfSight(sim.nav, sim.level, st.x, st.z, pp.x, pp.z)) return;
  const res = evaluateAct5HoundPounce({
    houndId: String(e),
    houndX: st.x,
    houndY: st.z,
    targetX: pp.x,
    targetY: pp.z,
    pounceCooldownRemainingSteps: st.cooldown,
  });
  if (!res.pounced || !canSpend(s.pounces, tick)) return;
  const own = ACT5_ENEMY_ROSTER.void_fracture_hound.telegraphSteps + leapSteps;
  const steps = Math.max(own, minWarnSteps(pounceDamage(st), st.level));
  if (!startMarkedAbility(sim, e, steps, SECTOR5_BEHAVIOUR.pounceWaitRange)) return;
  spend(s.pounces, tick);
  st.cooldown = res.nextPounceCooldownSteps + steps;
  st.pounce = { steps, warnSteps: steps, x: res.nextX, z: res.nextY };
  emit(sim, {
    type: 'telegraph',
    entity: e as number,
    kind: st.kind,
    archetype: 'void_fracture_hound',
    x: res.nextX,
    z: res.nextY,
    angle: 0,
    arc: Math.PI * 2,
    range: pounceRadius,
    steps,
  });
}

const pounceDamage = (st: Sector5EnemyState) =>
  enemyDamage(st.kind, st.level, st.affix !== null) * st.floorDamage * POUNCE.pounceDamageMult;

function land(sim: SimInternal, s: Sector5Behaviours, e: Entity, st: Sector5EnemyState, pp: Spot): void {
  const reach = SECTOR5_BEHAVIOUR.pounceRadius + (sim.player?.get(Body)?.radius ?? 0.4);
  if (Math.hypot(pp.x - st.x, pp.z - st.z) <= reach)
    hurtPlayer(sim, pounceDamage(st), st.x, st.z, ACT5_ENEMY_ROSTER.void_fracture_hound.knockback, e);
  // A hound renews its own field instead of stacking them.
  const id = `${e as number}_distortion`;
  s.fields = [
    ...s.fields.filter((f) => f.id !== id),
    {
      id,
      x: st.x,
      y: st.z,
      radiusMeters: POUNCE.distortionRadiusMeters,
      remainingSteps: POUNCE.distortionDurationSteps,
      slowPct: POUNCE.distortionSlowPct + (st.affix?.distortionSlowBonusPct ?? 0),
    },
  ];
  for (const action of ['pounce', 'distortion'] as const)
    emit(sim, { type: 'enemy_ability', archetype: 'void_fracture_hound', action, x: st.x, z: st.z });
}

// --- Zone bosses and elites ----------------------------------------------------------------------

/** Immunity and shockwave of a phase change belong to `bossChoreography.ts`; here come the helpers. */
function stepBoss(
  sim: SimInternal,
  s: Sector5Behaviours,
  e: Entity,
  st: Sector5EnemyState,
  h: { hp: number; max: number },
): void {
  const phase = resolveBossPhaseFromRatio(h.hp / Math.max(1, h.max));
  if (phase <= st.bossPhase) return;
  const spec = ZONE_BOSS[s.zoneId];
  const count = spec.summonCount * (phase - st.bossPhase);
  st.bossPhase = phase;
  summonAround(sim, e, st, BODY[spec.summonKind], count, SECTOR5_BEHAVIOUR.summonLevelDelta);
}

function forgetDead(sim: SimInternal, s: Sector5Behaviours): void {
  for (const [e, st] of s.enemies) {
    if (sim.world.has(e) && e.has(Enemy)) continue;
    s.enemies.delete(e);
    if (!st.affix || st.affix.deathExplosionRadius <= 0) continue;
    warnBlast(
      sim,
      s.blasts,
      { entity: e, kind: st.kind },
      {
        x: st.x,
        z: st.z,
        radius: st.affix.deathExplosionRadius,
        damage: enemyDamage(st.kind, st.level, true) * st.floorDamage * st.affix.deathExplosionDamageMult,
        level: st.level,
        warnSteps: SECTOR5_BEHAVIOUR.deathBlastSteps,
        source: deadElite(st),
      },
    );
  }
}

// --- Hooks into the shared combat code -------------------------------------------------------------

registerCombatHooks({
  identity: (sim, e) => readSector5Behaviours(sim)?.enemies.get(e),

  enemyImmune(sim, e, ailments) {
    const affix = readSector5Behaviours(sim)?.enemies.get(e)?.affix;
    if (affix && affix.anomalyReflectRatio > 0 && ailments) {
      for (const [id, amount] of Object.entries(ailments)) {
        // The player has no cryo ailment.
        if (id === 'cryo' || !amount) continue;
        applyAilmentBuildup(sim, id as AilmentId, amount * affix.anomalyReflectRatio, affix.id, e);
      }
    }
    return false;
  },

  absorbEnemyDamage(sim, e, amount) {
    const st = readSector5Behaviours(sim)?.enemies.get(e);
    if (!st || amount <= 0) return 0;
    st.sinceHit = 0;
    if (st.shield <= 0) return 0;
    if (!hasBarrage(st)) {
      const taken = Math.min(st.shield, amount);
      st.shield -= taken;
      return taken;
    }
    // The hit that breaks the shield is still deflected as a whole. Whole numbers only, so a tiny
    // hit cannot be deflected for free.
    const res = evaluateAct5ArbiterShieldHit({
      hp: 1,
      shieldHp: st.shield,
      rawDamage: Math.max(1, amount),
      armor: 0,
      arbiterX: st.x,
      arbiterY: st.z,
      targetX: st.x,
      targetY: st.z,
    });
    st.shield = res.nextShieldHp;
    if (res.shieldDepletedNow) {
      emit(sim, {
        type: 'enemy_ability',
        archetype: 'astrolabe_arbiter',
        action: 'shield',
        x: st.x,
        z: st.z,
      });
      if (st.barrageArmed) {
        st.barrageArmed = false;
        st.barrageAsked = true;
      }
    }
    return amount;
  },

  playerMoveMult(sim) {
    const s = readSector5Behaviours(sim);
    const pp = sim.player?.get(Position);
    if (!s || !pp || s.fields.length === 0) return 1;
    return 1 - computeAct5PlayerSpeedWithDistortion(1, pp.x, pp.z, s.fields).slowPct;
  },

  playerDamageMult(sim, source) {
    const s = readSector5Behaviours(sim);
    if (!s) return 1;
    const affix = source ? s.enemies.get(source)?.affix : null;
    if (affix?.ailment)
      applyAilmentBuildup(
        sim,
        PLAYER_AILMENT[affix.ailment.kind],
        affix.ailment.hitBuildup,
        affix.id,
        source ?? undefined,
      );
    return 1 + SECTOR5_BEHAVIOUR.anomalyDamagePct * s.anomalyStacks;
  },
});
