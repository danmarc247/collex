/**
 * Runs the Sector IV enemy, elite and boss mechanics of `act4BleachRoster` on the live world:
 * drone volleys, warden shield and freezing pulse, phantom cloak and ambush, auditor drain and
 * barrier, elite affixes, boss stages, floor hazards and the overexposure sweep. Movement and basic
 * attacks stay with `enemies.ts`.
 */

import './sector4Combat';
import { type Entity, getStore } from 'koota';
import {
  ACT4_CAPSTONE_BOSS_SPEC,
  ACT4_ENEMY_ROSTER,
  ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
  type Act4BossPatternId,
  createAct4OverexposureSweepState,
  evaluateAct4BossPhaseTransition,
  evaluateAct4CryoLockPulse,
  evaluateAct4MonochromeAuditStep,
  evaluateAct4ZoneBossTransition,
  resolveAct4BossPhase,
  rollAct4EliteAffix,
  stepAct4OverexposureSweepState,
} from '../enemies';
import type { EnemyKind } from '../level';
import { Q_ENEMY_POS_HEALTH } from '../world/queries';
import type { Sim } from '../world/sim';
import { Body, Clock, Enemy, Health, Player, Position } from '../world/traits';
import { startMarkedAbility, stopMarkedAbilities } from './abilityTurns';
import { applyAilmentBuildup } from './ailments';
import { applyBossShift, registerLiveBoss } from './bossChoreography';
import { enemyDamage, hurtPlayer } from './combat';
import { bossEventIds } from './combat/death';
import { describeEnemy } from './damageHistory';
import { DEATH_BLAST_WARN_STEPS } from './deathBlasts';
import { stepVolley } from './draftingVolley';
import { emit, must, run, type SimInternal } from './internal';
import { stepLateZoneHazards } from './lateZoneHazards';
import { strikeThreat } from './preciseDodge';
import {
  ARCHETYPE,
  AUDIT,
  BODY,
  byWorld,
  CAPSTONE_ZONE,
  CLOAK,
  CRYO,
  isSector4Zone,
  readSector4Behaviours,
  SECTOR4_BEHAVIOUR,
  type Sector4Behaviours,
  type Sector4EnemyState,
  SWEEP,
  setAffix,
  VOLLEY,
  ZONE_BOSS,
} from './sector4Mechanics';
import {
  canSpend,
  createBudget,
  SECTOR_PLAYER_AILMENT,
  spend,
  splitFreshBolts,
  stepBlasts,
  summonAround,
  toWorld,
  warnBlast,
  warnDeadEliteBlast,
} from './sectorBehaviourKit';

export {
  forceSector4Affix,
  readSector4Behaviours,
  SECTOR4_BEHAVIOUR,
  SECTOR4_ZONES,
  type Sector4Behaviours,
  type Sector4EnemyState,
  type Sector4Zone,
} from './sector4Mechanics';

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
