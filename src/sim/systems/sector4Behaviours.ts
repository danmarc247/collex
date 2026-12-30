/**
 * Runs the Sector IV enemy, elite and boss mechanics of `act4BleachRoster` on the live world:
 * drone volleys, warden shield and freezing pulse, phantom cloak and ambush, auditor drain and
 * barrier, elite affixes, boss stages, floor hazards and the overexposure sweep. Movement and basic
 * attacks stay with `enemies.ts`.
 */

import { type Entity, getStore } from 'koota';
import {
  ACT4_CAPSTONE_ATTACK_SPECS,
  ACT4_CAPSTONE_BOSS_SPEC,
  ACT4_ENEMY_ROSTER,
  ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
  ACT4_ZONE_BOSS_IDS,
  ACT4_ZONE_BOSS_SPECS,
  type Act4AffixDef,
  type Act4BossPatternId,
  type Act4CapstoneArenaHazard,
  type Act4EnemyKind,
  type Act4OverexposureSweepState,
  createAct4OverexposureSweepState,
  evaluateAct4BossPhaseTransition,
  evaluateAct4CryoLockPulse,
  evaluateAct4CryoShieldBlock,
  evaluateAct4MonochromeAuditStep,
  evaluateAct4ZoneBossTransition,
  isAct4BleachPulseActive,
  resolveAct4Affix,
  resolveAct4BossPhase,
  resolveAct4VellumPhantomAmbush,
  rollAct4EliteAffix,
  stepAct4OverexposureSweepState,
} from '../enemies';
import type { EnemyKind } from '../level';
import { Q_ENEMY_POS_HEALTH } from '../world/queries';
import type { Sim } from '../world/sim';
import { Body, Clock, Enemy, Facing, Health, Player, Position } from '../world/traits';
import { startMarkedAbility, stopMarkedAbilities } from './abilityTurns';
import { applyAilmentBuildup } from './ailments';
import { applyBossShift, registerLiveBoss } from './bossChoreography';
import { enemyDamage, hurtPlayer } from './combat';
import { bossEventIds } from './combat/death';
import { registerCombatHooks } from './combatHooks';
import { describeEnemy } from './damageHistory';
import { DEATH_BLAST_WARN_STEPS } from './deathBlasts';
import { stepVolley, type Volley } from './draftingVolley';
import { emit, must, run, type SimInternal } from './internal';
import { stepLateZoneHazards } from './lateZoneHazards';
import { strikeThreat } from './preciseDodge';
import {
  type AbilityBudget,
  applyAffixAilment,
  type Blast,
  canSpend,
  createBudget,
  reflectPlayerAilments,
  SECTOR_PLAYER_AILMENT,
  spend,
  splitFreshBolts,
  stepBlasts,
  summonAround,
  toMath,
  toWorld,
  warnBlast,
  warnDeadEliteBlast,
} from './sectorBehaviourKit';

const mechanic = <K extends Act4EnemyKind, M extends string>(kind: K, id: M) => {
  const m = ACT4_ENEMY_ROSTER[kind].mechanic;
  if (m.kind !== id) throw new Error(`${kind} has no ${id} mechanic`);
  return m as Extract<typeof m, { kind: M }>;
};
const VOLLEY = mechanic('drafting_drone', 'drafting_suppression');
const CRYO = mechanic('cryo_lock_warden', 'cryo_lock_denial');
const CLOAK = mechanic('vellum_phantom', 'vellum_ambush');
const AUDIT = mechanic('monochrome_auditor', 'monochrome_audit');
const SWEEP = ACT4_CAPSTONE_ATTACK_SPECS.overexposure_sweep;

export const SECTOR4_ZONES = ['white_void', 'schematic_vellum', 'frost_monolith'] as const;
export type Sector4Zone = (typeof SECTOR4_ZONES)[number];

export const SECTOR4_BEHAVIOUR = {
  /** Volleys a whole zone may start within `volleyWindowSteps`: a swarm holds up to 20 drones. */
  volleyMax: 3,
  volleyWindowSteps: 60,
  /** Freezing pulses a whole zone may start within `pulseWindowSteps`. */
  pulseMax: 2,
  pulseWindowSteps: 90,
  /** Warning before a freezing pulse. */
  pulseTelegraphSteps: 45,
  /** Chill lost per step; a full meter is gone after 5 s. */
  chillDecayPerStep: 1 / 3,
  /** Walking speed lost just below a full chill meter. */
  chillMaxSlow: 0.5,
  /** At a full meter: this many steps with `frozenSlow`, then the meter is empty. */
  frozenSteps: 60,
  frozenSlow: 0.75,
  /** Share of its barrier an auditor starts with. */
  auditorStartBarrier: 0.5,
  /** Steps between two waves of a boss's floor hazard, and the warning of each. */
  hazardEverySteps: 300,
  hazardTelegraphSteps: 75,
  hazardRadius: 2.2,
  /** Damage of a floor hazard and of the sweep against the boss's own. */
  hazardDamageMult: 0.8,
  /** A summoned helper is this many levels below its boss. */
  summonLevelDelta: 3,
} as const;

const BODY: Record<Act4EnemyKind, EnemyKind> = {
  drafting_drone: 'drone',
  cryo_lock_warden: 'enforcer',
  vellum_phantom: 'runner',
  monochrome_auditor: 'heretic',
};
/** Stand-ins have no ability: they are the plain bulk of a floor. */
const ARCHETYPE: Partial<Record<EnemyKind, Act4EnemyKind>> = Object.fromEntries(
  Object.entries(BODY).map(([archetype, kind]) => [kind, archetype]),
);

const ZONE_BOSS = Object.fromEntries(
  ACT4_ZONE_BOSS_IDS.map((id) => [ACT4_ZONE_BOSS_SPECS[id].tilesetId, ACT4_ZONE_BOSS_SPECS[id]]),
) as Record<Sector4Zone, (typeof ACT4_ZONE_BOSS_SPECS)[keyof typeof ACT4_ZONE_BOSS_SPECS]>;
/** The boss of the sector's last zone is its capstone, the Ink Colossus. */
const CAPSTONE_ZONE: Sector4Zone = 'frost_monolith';

export interface Sector4EnemyState {
  /** Null for the zone boss and for stand-ins. */
  readonly archetype: Act4EnemyKind | null;
  readonly kind: EnemyKind;
  /** Damage factor of the floor it spawned on, as for its normal attacks. */
  readonly floorDamage: number;
  affix: Act4AffixDef | null;
  cloaked: boolean;
  /** Steps until the cloak switches. */
  cloakSteps: number;
  /** Steps until the next volley or freezing pulse. */
  cooldown: number;
  /** Steps left until a warned pulse goes off; 0 when none is running. */
  pulseIn: number;
  /** Drone: the warned volley; it flies where it was aimed when the warning started. */
  volley: Volley | null;
  /** Warden: frontal shield. Auditor: barrier. */
  shield: number;
  shieldMax: number;
  /** Shield of the affix; covers every side and does not come back. */
  affixShield: number;
  affixShieldMax: number;
  immuneSteps: number;
  /** Boss: health at the end of the previous step. */
  lowestHpRatio: number;
  hazard: Act4CapstoneArenaHazard | null;
  hazardIn: number;
  sweep: Act4OverexposureSweepState | null;
  sweepIn: number;
  sweepHit: boolean;
  x: number;
  z: number;
  level: number;
}

export interface Sector4Behaviours {
  readonly level: Sim['level'];
  readonly zoneId: Sector4Zone;
  readonly enemies: Map<Entity, Sector4EnemyState>;
  blasts: Blast[];
  /** Floor hazards of the boss, apart from the blasts of dead elites: a new stage clears them. */
  hazards: Blast[];
  /** 0..100. */
  chill: number;
  frozenSteps: number;
  /** Steps left in which the player takes more damage after an ambush. */
  vulnerabilitySteps: number;
  /** An auditor or a Silencing elite drains the player in this step. */
  draining: boolean;
  /** Enemies seen so far; seeds each elite's affix. */
  seen: number;
  readonly bolts: Set<Entity>;
  readonly volleys: AbilityBudget;
  readonly pulses: AbilityBudget;
}

const byWorld = new WeakMap<object, Sector4Behaviours>();
const isSector4Zone = (id: string | undefined): id is Sector4Zone =>
  (SECTOR4_ZONES as readonly (string | undefined)[]).includes(id);

/** State of the current Sector IV zone, or undefined elsewhere. For the view, the HUD and tests. */
export function readSector4Behaviours(sim: Sim): Sector4Behaviours | undefined {
  const s = byWorld.get(sim.world);
  return s?.level === sim.level ? s : undefined;
}

/** Test and debug seam: replaces an enemy's affix. */
export function forceSector4Affix(sim: Sim, e: Entity, affix: string): void {
  const st = readSector4Behaviours(sim)?.enemies.get(e);
  if (st) setAffix(st, resolveAct4Affix(affix) ?? null, e.get(Health)?.max ?? 0);
}

function setAffix(st: Sector4EnemyState, affix: Act4AffixDef | null, maxHp: number): void {
  st.affix = affix;
  st.affixShieldMax = Math.round(maxHp * (affix?.shieldRatio ?? 0));
  st.affixShield = st.affixShieldMax;
}

export function stepSector4Behaviours(simIn: Sim): void {
  const sim = simIn as SimInternal;
  const zoneId = sim.level.tilesetId;
  if (!isSector4Zone(zoneId)) {
    byWorld.delete(sim.world);
    return;
  }
  let s = readSector4Behaviours(sim);
  if (!s) {
    s = {
      level: sim.level,
      zoneId,
      enemies: new Map(),
      blasts: [],
      hazards: [],
      chill: 0,
      frozenSteps: 0,
      vulnerabilitySteps: 0,
      draining: false,
      seen: 0,
      bolts: new Set(),
      volleys: createBudget(SECTOR4_BEHAVIOUR.volleyMax, SECTOR4_BEHAVIOUR.volleyWindowSteps),
      pulses: createBudget(SECTOR4_BEHAVIOUR.pulseMax, SECTOR4_BEHAVIOUR.pulseWindowSteps),
    };
    byWorld.set(sim.world, s);
  }
  if (s.vulnerabilitySteps > 0) s.vulnerabilitySteps--;
  if (s.frozenSteps > 0) s.frozenSteps--;
  s.chill = Math.max(0, s.chill - SECTOR4_BEHAVIOUR.chillDecayPerStep);
  forgetDead(sim, s);
  const tick = must(sim.world.get(Clock)).tick;
  let drain = 0;
  let hasScatter = false;
  const enemies = sim.world.query(Q_ENEMY_POS_HEALTH);
  if (enemies.length > 0) {
    const enemyStore = getStore(sim.world, Enemy);
    const healthStore = getStore(sim.world, Health);
    const posStore = getStore(sim.world, Position);
    let playerDead = !sim.player?.has(Position) || run(sim.world).flow === 'dead';
    const pRow = sim.player ? (sim.player as number) & 0xfffff : -1;
    const pp = { x: 0, z: 0 };
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i] as Entity;
      const row = (e as number) & 0xfffff;
      const kind = enemyStore.kind[row] as EnemyKind;
      const level = enemyStore.level[row] as number;
      const maxHp = healthStore.max[row] as number;
      const st = s.enemies.get(e) ?? track(sim, s, e, kind, level, maxHp);
      if (enemyStore.elite[row] && !st.affix)
        setAffix(st, rollAct4EliteAffix(s.level.seed + s.seen, s.zoneId), maxHp);
      if ((st.affix?.scatterProjectiles ?? 0) >= 3) hasScatter = true;
      st.x = posStore.x[row] as number;
      st.z = posStore.z[row] as number;
      st.level = level;
      if (st.immuneSteps > 0) st.immuneSteps--;
      if (st.cooldown > 0) st.cooldown--;
      const hp = healthStore.hp[row] as number;
      if (!enemyStore.awake[row] || hp <= 0 || playerDead) continue;
      pp.x = posStore.x[pRow] as number;
      pp.z = posStore.z[pRow] as number;
      const state = enemyStore.state[row];
      const canAct = state !== 'stagger' && state !== 'frozen';
      const dist = Math.hypot(pp.x - st.x, pp.z - st.z);
      if (st.archetype === 'vellum_phantom' && --st.cloakSteps <= 0) {
        st.cloaked = !st.cloaked;
        st.cloakSteps = st.cloaked ? CLOAK.cloakDurationSteps : CLOAK.cloakCooldownSteps;
      }
      if (st.archetype === 'drafting_drone') stepVolley(sim, s, e, st, pp, dist, canAct, tick);
      if (st.archetype === 'cryo_lock_warden') stepPulse(sim, s, e, st, pp, dist, canAct, tick);
      if (kind === 'understudy') {
        stepBoss(sim, s, e, st, hp, maxHp, pp, dist);
        playerDead = run(sim.world).flow === 'dead';
      }
      const ail = st.affix?.ailment;
      if (ail && dist <= ail.proximityRange)
        applyAilmentBuildup(
          sim,
          SECTOR_PLAYER_AILMENT[ail.kind],
          ail.proximityBuildupPerStep,
          st.affix?.id,
          e,
        );
      drain = Math.max(drain, stepDrain(sim, st, pp, dist));
    }
  }
  drainPlayer(sim, s, drain);
  splitFreshBolts(
    sim,
    s.bolts,
    VOLLEY.volleySpreadRad,
    (e) => (s.enemies.get(e)?.affix?.scatterProjectiles ?? 0) >= 3,
    hasScatter,
  );
  s.blasts = stepBlasts(sim, s.blasts);
  s.hazards = stepBlasts(sim, s.hazards);
  stepLateZoneHazards(sim, (amount) => addChill(s, amount));
}

function track(
  sim: SimInternal,
  s: Sector4Behaviours,
  e: Entity,
  kind: EnemyKind,
  level: number,
  max: number,
): Sector4EnemyState {
  const archetype = ARCHETYPE[kind] ?? null;
  const ratio =
    archetype === 'cryo_lock_warden'
      ? CRYO.shieldHp / ACT4_ENEMY_ROSTER.cryo_lock_warden.hp
      : archetype === 'monochrome_auditor'
        ? AUDIT.barrierMax / ACT4_ENEMY_ROSTER.monochrome_auditor.hp
        : 0;
  const shieldMax = Math.round(max * ratio);
  const st: Sector4EnemyState = {
    archetype,
    kind,
    floorDamage: sim.enemyExtra.get(e)?.floorDamage ?? 1,
    affix: null,
    cloaked: archetype === 'vellum_phantom',
    cloakSteps: CLOAK.cloakDurationSteps,
    cooldown: 30 + ((s.seen * 17) % 60),
    pulseIn: 0,
    volley: null,
    shield:
      archetype === 'monochrome_auditor' ? shieldMax * SECTOR4_BEHAVIOUR.auditorStartBarrier : shieldMax,
    shieldMax,
    affixShield: 0,
    affixShieldMax: 0,
    immuneSteps: 0,
    lowestHpRatio: 1,
    hazard: null,
    hazardIn: 0,
    sweep: null,
    sweepIn: SWEEP.cooldownSteps,
    sweepHit: false,
    x: 0,
    z: 0,
    level,
  };
  s.seen++;
  s.enemies.set(e, st);
  return st;
}

/** Returns the energy this awake enemy drains from the player in this step. */
function stepDrain(
  sim: SimInternal,
  st: Sector4EnemyState,
  pp: { x: number; z: number },
  dist: number,
): number {
  let drain = 0;
  if (st.archetype === 'monochrome_auditor') {
    const res = evaluateAct4MonochromeAuditStep({
      auditorX: st.x,
      auditorY: st.z,
      auditorBarrier: (st.shield / Math.max(1, st.shieldMax)) * AUDIT.barrierMax,
      playerX: pp.x,
      playerY: pp.z,
      playerResource: sim.player?.get(Player)?.energy ?? 0,
    });
    if (res.inDrainField) {
      st.shield = (res.nextAuditorBarrier / AUDIT.barrierMax) * st.shieldMax;
      drain = AUDIT.drainPerStep;
      if (st.cooldown === 0) {
        st.cooldown = ACT4_ENEMY_ROSTER.monochrome_auditor.attackCooldown;
        emit(sim, {
          type: 'enemy_ability',
          archetype: 'monochrome_auditor',
          action: 'drain',
          x: st.x,
          z: st.z,
          tx: pp.x,
          tz: pp.z,
        });
      }
    }
  }
  if (st.affix && dist <= st.affix.silenceAuraRadius) drain = Math.max(drain, st.affix.resourceDrainPerStep);
  return drain;
}

/** Only the strongest drain counts: a group of auditors is no faster than one. */
function drainPlayer(sim: SimInternal, s: Sector4Behaviours, amount: number): void {
  s.draining = amount > 0;
  const pe = sim.player;
  if (!pe || amount <= 0 || sim.god) return;
  const P = must(pe.get(Player));
  P.energy = Math.max(0, P.energy - amount);
  pe.set(Player, P);
}

// --- Cryo-Lock Warden --------------------------------------------------------------------------

function addChill(s: Sector4Behaviours, amount: number): void {
  if (s.frozenSteps > 0) return;
  s.chill += amount;
  if (s.chill < 100) return;
  s.chill = 0;
  s.frozenSteps = SECTOR4_BEHAVIOUR.frozenSteps;
}

/** The pulse needs an unbroken shield, so breaking the shield also stops a warned pulse. */
function stepPulse(
  sim: SimInternal,
  s: Sector4Behaviours,
  e: Entity,
  st: Sector4EnemyState,
  pp: { x: number; z: number },
  dist: number,
  canAct: boolean,
  tick: number,
): void {
  if (st.shield <= 0 || !canAct) {
    if (st.pulseIn > 0) stopMarkedAbilities(sim, e);
    st.pulseIn = 0;
    return;
  }
  if (st.pulseIn === 0) {
    if (st.cooldown > 0 || dist > CRYO.pulseRadiusMeters || !canSpend(s.pulses, tick)) return;
    if (!startMarkedAbility(sim, e, SECTOR4_BEHAVIOUR.pulseTelegraphSteps)) return;
    spend(s.pulses, tick);
    st.cooldown = CRYO.pulseIntervalSteps;
    st.pulseIn = SECTOR4_BEHAVIOUR.pulseTelegraphSteps;
    emit(sim, {
      type: 'telegraph',
      entity: e as number,
      kind: st.kind,
      archetype: 'cryo_lock_warden',
      x: st.x,
      z: st.z,
      angle: 0,
      arc: Math.PI * 2,
      range: CRYO.pulseRadiusMeters,
      steps: st.pulseIn,
    });
    return;
  }
  if (--st.pulseIn > 0) return;
  const pulse = evaluateAct4CryoLockPulse({
    wardenX: st.x,
    wardenY: st.z,
    shieldActive: true,
    targets: [{ id: 'player', x: pp.x, y: pp.z, currentChill: s.chill }],
  });
  if ((sim.player?.get(Player)?.iframes ?? 0) === 0)
    for (const hit of pulse.hits) addChill(s, hit.chillBuildup);
  emit(sim, { type: 'enemy_ability', archetype: 'cryo_lock_warden', action: 'cryo_pulse', x: st.x, z: st.z });
}

function stepBoss(
  sim: SimInternal,
  s: Sector4Behaviours,
  e: Entity,
  st: Sector4EnemyState,
  hp: number,
  maxHp: number,
  pp: { x: number; z: number },
  dist: number,
): void {
  const zone = ZONE_BOSS[s.zoneId];
  const capstone = s.zoneId === CAPSTONE_ZONE;
  const t = capstone
    ? evaluateAct4BossPhaseTransition(st.lowestHpRatio, hp / maxHp, 1)
    : evaluateAct4ZoneBossTransition(zone.id, st.lowestHpRatio, hp / maxHp, 1);
  const phase = resolveAct4BossPhase(hp, maxHp);
  const live = registerLiveBoss(sim, e);
  live.invulnTicks = st.immuneSteps;
  if (t.transitioned) {
    st.lowestHpRatio = hp / maxHp;
    applyBossShift(sim, live, phase, st.lowestHpRatio, t.invulnerabilitySteps);
    const add = 'addKind' in t ? t.addKind : t.summonKind;
    const count = 'addSpawnCount' in t ? t.addSpawnCount : t.summonCount;
    st.immuneSteps = t.invulnerabilitySteps;
    st.sweep = null;
    st.sweepIn = SWEEP.cooldownSteps;
    stopMarkedAbilities(sim, e);
    s.hazards = [];
    st.hazard = 'arenaHazard' in t ? t.arenaHazard : t.hazardKind;
    st.hazardIn = t.invulnerabilitySteps;
    if (add) summonAround(sim, e, st, BODY[add], count, SECTOR4_BEHAVIOUR.summonLevelDelta);
    emit(sim, {
      type: 'boss',
      action: 'phase',
      ...bossEventIds(sim, e, undefined),
      invulnTicks: t.invulnerabilitySteps,
      x: st.x,
      z: st.z,
    });
  }
  const phaseSpec = ACT4_CAPSTONE_BOSS_SPEC.phases[phase];
  const damage =
    enemyDamage(st.kind, st.level, false) *
    st.floorDamage *
    SECTOR4_BEHAVIOUR.hazardDamageMult *
    phaseSpec.damageMultiplier;
  if (st.hazard && --st.hazardIn <= 0) {
    st.hazardIn = SECTOR4_BEHAVIOUR.hazardEverySteps;
    layHazard(sim, s, e, st, pp, damage);
  }
  const patterns: readonly Act4BossPatternId[] = capstone ? phaseSpec.attackSequence : zone.patterns;
  if (st.sweep || patterns.includes('overexposure_sweep')) stepSweep(sim, e, st, pp, dist, phase, damage);
}

/** One wave of circles: a grid around the player, a line through them, or a ring around the boss. */
function layHazard(
  sim: SimInternal,
  s: Sector4Behaviours,
  e: Entity,
  st: Sector4EnemyState,
  pp: { x: number; z: number },
  damage: number,
): void {
  const radius = SECTOR4_BEHAVIOUR.hazardRadius;
  const spots: { x: number; z: number }[] = [];
  const angle = Math.atan2(pp.x - st.x, pp.z - st.z);
  const gap = radius * 2.4;
  if (st.hazard === 'cryo_void_collapse') {
    for (let i = 0; i < 6; i++) {
      const a = angle + (i * Math.PI) / 3;
      spots.push({ x: st.x + Math.sin(a) * gap, z: st.z + Math.cos(a) * gap });
    }
  } else if (st.hazard === 'ink_draft_lines') {
    for (let i = -2; i <= 2; i++)
      spots.push({ x: pp.x + Math.sin(angle) * gap * i, z: pp.z + Math.cos(angle) * gap * i });
  } else {
    spots.push({ x: pp.x, z: pp.z });
    for (let i = 0; i < 4; i++) {
      const a = angle + Math.PI / 4 + (i * Math.PI) / 2;
      spots.push({ x: pp.x + Math.sin(a) * gap, z: pp.z + Math.cos(a) * gap });
    }
  }
  startMarkedAbility(sim, e, SECTOR4_BEHAVIOUR.hazardTelegraphSteps);
  const src = describeEnemy(sim, e);
  for (const p of spots)
    warnBlast(
      sim,
      s.hazards,
      { entity: e, kind: st.kind },
      {
        ...p,
        radius,
        damage,
        level: st.level,
        warnSteps: SECTOR4_BEHAVIOUR.hazardTelegraphSteps,
        source: src,
      },
    );
}

function stepSweep(
  sim: SimInternal,
  e: Entity,
  st: Sector4EnemyState,
  pp: { x: number; z: number },
  dist: number,
  phase: 1 | 2 | 3,
  damage: number,
): void {
  if (!st.sweep) {
    if (st.sweepIn > 0) st.sweepIn--;
    if (st.sweepIn > 0 || st.immuneSteps > 0 || dist > SWEEP.rangeMeters) return;
    // The player starts between two beams, never on one.
    const base = Math.atan2(pp.z - st.z, pp.x - st.x) + Math.PI / 4;
    st.sweep = createAct4OverexposureSweepState({ phase, originX: st.x, originY: st.z, baseAngleRad: base });
    st.sweepHit = false;
    startMarkedAbility(sim, e, st.sweep.telegraphSteps + st.sweep.activeSteps);
    for (let i = 0; i < 4; i++) {
      emit(sim, {
        type: 'telegraph',
        entity: e as number,
        kind: st.kind,
        x: st.x,
        z: st.z,
        angle: toWorld(base + (i * Math.PI) / 2),
        arc: SWEEP.widthMeters / SWEEP.rangeMeters,
        range: SWEEP.rangeMeters,
        steps: ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
      });
    }
    return;
  }
  const radius = sim.player?.get(Body)?.radius ?? 0.4;
  const res = stepAct4OverexposureSweepState(st.sweep, [{ id: 'player', x: pp.x, y: pp.z, radius }]);
  st.sweep = res.state;
  // A sweep hits once; a dodge through a beam does not use the hit up.
  const threat = strikeThreat(sim, e, st.sweep.elapsedSteps);
  const opts = { warnSteps: ACT4_OVEREXPOSURE_TELEGRAPH_STEPS, threat };
  st.sweepHit ||= res.hits.length > 0 && hurtPlayer(sim, damage, st.x, st.z, SWEEP.knockbackMeters, e, opts);
  if (st.sweep.stage === 'complete') {
    st.sweep = null;
    st.sweepIn = SWEEP.cooldownSteps;
  }
}

// --- Elite affixes --------------------------------------------------------------------------------

function forgetDead(sim: SimInternal, s: Sector4Behaviours): void {
  for (const [e, st] of s.enemies) {
    if (sim.world.has(e) && e.has(Enemy)) continue;
    s.enemies.delete(e);
    if (st.kind === 'understudy') s.hazards = [];
    const delay = st.affix ? Math.max(st.affix.deathExplosionDelaySteps, DEATH_BLAST_WARN_STEPS) : 0;
    warnDeadEliteBlast(sim, s.blasts, e, st, st.affix, delay);
  }
}

// --- Hooks into the shared combat code ----------------------------------------------------------------

registerCombatHooks({
  identity: (sim, e) => readSector4Behaviours(sim)?.enemies.get(e),

  enemyImmune(sim, e, ailments) {
    const st = readSector4Behaviours(sim)?.enemies.get(e);
    if (!st) return false;
    if (st.immuneSteps > 0) return true;
    if (!isAct4BleachPulseActive(st.affix, must(sim.world.get(Clock)).tick)) return false;
    if (st.affix?.reflectsStatusBuildup)
      reflectPlayerAilments(sim, ailments, st.affix.statusReflectRatio, st.affix.id, e);
    return true;
  },

  absorbEnemyDamage(sim, e, amount, dir) {
    const st = readSector4Behaviours(sim)?.enemies.get(e);
    if (!st || amount <= 0) return 0;
    let absorbed = amount * (st.affix?.damageReductionPct ?? 0);
    const fromAffix = Math.min(st.affixShield, amount - absorbed);
    st.affixShield -= fromAffix;
    absorbed += fromAffix;
    const left = amount - absorbed;
    if (st.archetype === 'cryo_lock_warden' && (dir.x !== 0 || dir.z !== 0)) {
      const res = evaluateAct4CryoShieldBlock({
        wardenFacingRad: toMath(e.get(Facing)?.angle ?? 0),
        shieldActive: st.shield > 0,
        shieldHp: st.shield,
        incomingTravelAngleRad: Math.atan2(dir.z, dir.x),
        incomingDamage: left,
      });
      st.shield = res.nextShieldHp;
      absorbed += left - res.hpDamage;
    } else if (st.archetype === 'monochrome_auditor') {
      const taken = Math.min(st.shield, left);
      st.shield -= taken;
      absorbed += taken;
    }
    return absorbed;
  },

  playerMoveMult(sim) {
    const s = readSector4Behaviours(sim);
    if (!s) return 1;
    if (s.frozenSteps > 0) return 1 - SECTOR4_BEHAVIOUR.frozenSlow;
    return 1 - SECTOR4_BEHAVIOUR.chillMaxSlow * (s.chill / 100);
  },

  playerDamageMult(sim, source) {
    const s = readSector4Behaviours(sim);
    if (!s) return 1;
    let mult = s.vulnerabilitySteps > 0 ? 1 + CLOAK.vulnerabilityDebuffPct : 1;
    const st = source ? s.enemies.get(source) : undefined;
    const pp = sim.player?.get(Position);
    if (!st || !pp) return mult;
    if (st.cloaked) {
      const ambush = resolveAct4VellumPhantomAmbush({
        cloaked: true,
        distanceToTarget: Math.hypot(pp.x - st.x, pp.z - st.z),
        baseDamage: 1000,
      });
      if (ambush.ambushed) {
        mult *= ambush.burstDamage / 1000;
        st.cloaked = false;
        st.cloakSteps = CLOAK.cloakCooldownSteps;
        s.vulnerabilitySteps = ambush.vulnerabilityDurationSteps;
        emit(sim, { type: 'enemy_ability', archetype: 'vellum_phantom', action: 'ambush', x: st.x, z: st.z });
      }
    }
    applyAffixAilment(sim, st.affix, source);
    return mult;
  },

  projectileContact(sim, target, c) {
    const st = readSector4Behaviours(sim)?.enemies.get(target);
    const half = st?.affix?.deflectArcRad ?? 0;
    if (half <= 0) return false;
    const facing = toMath(target.get(Facing)?.angle ?? 0);
    const from = Math.atan2(-c.vel.z, -c.vel.x);
    const delta = Math.atan2(Math.sin(from - facing), Math.cos(from - facing));
    if (Math.abs(delta) > half) return false;
    const speed = Math.hypot(c.vel.x, c.vel.z);
    c.vel.x = Math.cos(facing - delta) * speed;
    c.vel.z = Math.sin(facing - delta) * speed;
    return true;
  },
});
