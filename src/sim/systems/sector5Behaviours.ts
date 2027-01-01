/**
 * Runs the Sector V enemy, elite and zone boss mechanics of `act5CollapseRoster` on the live world:
 * weaver blink and tether, arbiter shield and barrage, hound pounce and distortion field, elite
 * affixes and the helpers of the zone bosses. Movement and basic attacks stay with `enemies.ts`;
 * the finale boss has its own module.
 */
import { type Entity, getStore } from 'koota';
import {
  ACT5_ENEMY_ROSTER,
  computeAct5PlayerSpeedWithDistortion,
  evaluateAct5ArbiterShieldHit,
  evaluateAct5HoundPounce,
  evaluateAct5WeaverBlinkAndTether,
  rollAct5EliteAffix,
  stepAct5TemporalDistortionFields,
} from '../enemies';
import type { EnemyKind } from '../level';
import { lineOfSight } from '../world/nav';
import { Q_ENEMY_POS_HEALTH } from '../world/queries';
import type { Sim } from '../world/sim';
import { Body, Clock, Enemy, Health, Player, Position } from '../world/traits';
import { startMarkedAbility, stopMarkedAbilities } from './abilityTurns';
import { applyAilmentBuildup } from './ailments';
import { BARRAGE_WARN_STEPS, stepBarrage } from './arbiterBarrage';
import { resolveBossPhaseFromRatio } from './bossChoreography';
import { circleFree, moveCircle } from './collide';
import { enemyDamage } from './combat';
import { registerCombatHooks } from './combatHooks';
import { emit, must, run, type SimInternal } from './internal';
import { stepLateZoneHazards } from './lateZoneHazards';
import { warnStepsAgainst } from './levelGap';
import {
  AEGIS,
  type Aim,
  ARCHETYPE,
  BODY,
  byWorld,
  hasBarrage,
  isSector5Zone,
  PLAYER_AILMENT,
  POUNCE,
  readSector5Behaviours,
  SECTOR5_BEHAVIOUR,
  type Sector5Behaviours,
  type Sector5EnemyState,
  setAffix,
  TETHER,
  ZONE_BOSS,
} from './sector5Mechanics';
import {
  blowAround,
  canSpend,
  createBudget,
  reflectPlayerAilments,
  spend,
  stepBlasts,
  summonAround,
  warnDeadEliteBlast,
} from './sectorBehaviourKit';

export {
  forceSector5Affix,
  readSector5Behaviours,
  SECTOR5_BEHAVIOUR,
  SECTOR5_ZONES,
  type Sector5Behaviours,
  type Sector5EnemyState,
  type Sector5Zone,
} from './sector5Mechanics';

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
  const enemies = sim.world.query(Q_ENEMY_POS_HEALTH);
  if (enemies.length > 0) {
    const enemyStore = getStore(sim.world, Enemy);
    const healthStore = getStore(sim.world, Health);
    const posStore = getStore(sim.world, Position);
    let playerDead = !sim.player?.has(Position) || run(sim.world).flow === 'dead';
    const pRow = sim.player ? (sim.player as number) & 0xfffff : -1;
    const pp: Spot = { x: 0, z: 0 };
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i] as Entity;
      const row = (e as number) & 0xfffff;
      const kind = enemyStore.kind[row] as EnemyKind;
      const level = enemyStore.level[row] as number;
      const hp = healthStore.hp[row] as number;
      const maxHp = healthStore.max[row] as number;
      const st = s.enemies.get(e) ?? track(sim, s, e, kind, level, hp, maxHp);
      if (enemyStore.elite[row] && !st.affix)
        setAffix(st, rollAct5EliteAffix(s.level.seed + s.seen, s.zoneId), maxHp);
      st.x = posStore.x[row] as number;
      st.z = posStore.z[row] as number;
      st.level = level;
      if (st.cooldown > 0) st.cooldown--;
      if (st.blinkCooldown > 0) st.blinkCooldown--;
      if (!enemyStore.awake[row] || hp <= 0) continue;
      stepShield(sim, e, st);
      if (playerDead) continue;
      pp.x = posStore.x[pRow] as number;
      pp.z = posStore.z[pRow] as number;
      const state = enemyStore.state[row];
      if (state === 'stagger' || state === 'frozen') {
        if (st.tether || st.pounce) stopMarkedAbilities(sim, e);
        st.tether = null;
        st.pounce = null;
      } else if (st.archetype === 'synaptic_weaver') stepWeaver(sim, s, e, st, pp, tick);
      else if (st.archetype === 'void_fracture_hound') {
        const wasLeaping = st.pounce !== null && st.pounce.steps <= 1;
        stepHound(sim, s, e, st, pp, tick);
        if (wasLeaping) playerDead = run(sim.world).flow === 'dead';
      }
      if (kind === 'understudy') stepBoss(sim, s, e, st, hp, maxHp);
      const ail = st.affix?.ailment;
      if (ail && Math.hypot(pp.x - st.x, pp.z - st.z) <= ail.proximityRange)
        applyAilmentBuildup(sim, PLAYER_AILMENT[ail.kind], ail.proximityBuildupPerStep, st.affix?.id, e);
    }
  }
  s.blasts = stepBlasts(sim, s.blasts);
  stepLateZoneHazards(sim);
}

function track(
  sim: SimInternal,
  s: Sector5Behaviours,
  e: Entity,
  kind: EnemyKind,
  level: number,
  hp: number,
  maxHp: number,
): Sector5EnemyState {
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
    barrageAim: null,
    barrageIn: 0,
    barrageWarnSteps: BARRAGE_WARN_STEPS,
    bossPhase: resolveBossPhaseFromRatio(hp / Math.max(1, maxHp)),
    x: 0,
    z: 0,
    level,
  };
  setAffix(st, null, maxHp);
  s.seen++;
  s.enemies.set(e, st);
  return st;
}

type Spot = { x: number; z: number };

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
  if (dist > TETHER.blinkTriggerDistanceMeters) {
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
  const steps = Math.max(own, warnStepsAgainst(sim, e, pounceDamage(st), st.level));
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
  blowAround(sim, e, st, reach, pounceDamage(st), ACT5_ENEMY_ROSTER.void_fracture_hound.knockback, pp);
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
  hp: number,
  maxHp: number,
): void {
  const phase = resolveBossPhaseFromRatio(hp / Math.max(1, maxHp));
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
    warnDeadEliteBlast(sim, s.blasts, e, st, st.affix, SECTOR5_BEHAVIOUR.deathBlastSteps);
  }
}

// --- Hooks into the shared combat code -------------------------------------------------------------

registerCombatHooks({
  identity: (sim, e) => readSector5Behaviours(sim)?.enemies.get(e),

  enemyImmune(sim, e, ailments) {
    const affix = readSector5Behaviours(sim)?.enemies.get(e)?.affix;
    if (affix) reflectPlayerAilments(sim, ailments, affix.anomalyReflectRatio, affix.id, e);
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
    if (affix?.ailment) {
      applyAilmentBuildup(
        sim,
        PLAYER_AILMENT[affix.ailment.kind],
        affix.ailment.hitBuildup,
        affix.id,
        source ?? undefined,
      );
    }
    return 1 + SECTOR5_BEHAVIOUR.anomalyDamagePct * s.anomalyStacks;
  },
});
