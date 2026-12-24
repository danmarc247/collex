import type { Entity } from 'koota';
import { ACT2_ENEMY_ROSTER } from '../../enemies/act2FoundryRoster';
import { BOSS_ATTACKS, ENEMY, type EnemyStats } from '../../tuning';
import type { Target } from '../attackTurns';
import { getEnemyLiveState } from '../combat';
import { slowedWindup } from '../enemyPace';
import { attackDamage } from '../enemyStats';
import { type EnemyExtra, emit, type SimInternal } from '../internal';
import { warnStepsAgainst } from '../levelGap';
import { turretEvent } from '../supportRoles/burst';
import { type EnemyRec, TAU } from './shared';
import { speciesSize } from './species';

export function phaseSteps(E: EnemyRec, S: EnemyStats) {
  if (E.kind === 'understudy') return BOSS_ATTACKS[E.attack] ?? BOSS_ATTACKS[0];
  return S;
}

export function beginWindup(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  S: EnemyStats,
  ex: EnemyExtra,
  pos: { x: number; z: number },
  fac: { angle: number },
  t: Target,
): void {
  const angle = Math.atan2(t.x - pos.x, t.z - pos.z);
  fac.angle = angle;
  if (E.kind === 'understudy') {
    E.attack = ex.summonPending ? 2 : E.attack === 0 ? 1 : 0;
    ex.summonPending = false;
  }
  E.state = 'windup';
  E.stateSteps = 0;
  ex.struck = false;
  const id = e as number;
  const live = getEnemyLiveState(sim.world, e);
  const s2Meta = sim.sector2EntityMeta?.[id];
  const archetype = live?.archetypeId ?? s2Meta?.archetypeId;
  const damage = attackDamage(E, ex, live, archetype);
  // A canister's marker also runs while it flies, so its throw needs no longer wind-up.
  const flight = S.shape === 'canister' && archetype !== 'foundry_smelter' ? ENEMY.canisterSteps : 0;
  const minimum = warnStepsAgainst(sim, e, damage, live?.spawnLevel ?? E.level) - flight;
  const steps = slowedWindup(sim, e, Math.max(phaseSteps(E, S).windup, minimum));
  ex.warn = steps;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const tele = (x: number, z: number, arc: number, range: number, n: number, facing = angle) =>
    emit(sim, {
      type: 'telegraph',
      entity: id,
      kind: E.kind,
      x,
      z,
      angle: facing,
      arc,
      range,
      steps: n,
      ...(archetype && archetype !== 'understudy' ? { archetype } : {}),
    });
  if (archetype === 'foundry_smelter') {
    // One line per bolt, ending when the bolts leave.
    const { attackRange, projectileRadius } = ACT2_ENEMY_ROSTER.foundry_smelter;
    ex.tx = t.x;
    ex.tz = t.z;
    const length = S.radius + attackRange + projectileRadius;
    for (const lane of smelterLanes(angle)) tele(pos.x, pos.z, 0, length, steps, lane);
    return;
  }
  if (S.shape === 'burst') turretEvent(sim, e, 'aim', pos);
  switch (S.shape) {
    case 'lunge':
      ex.tx = pos.x;
      ex.tz = pos.z;
      tele(pos.x, pos.z, S.arc, S.reach, steps);
      break;
    case 'arc':
    case 'zap':
    case 'burst':
      tele(pos.x, pos.z, S.arc, S.reach, steps);
      break;
    case 'slam':
      ex.tx = pos.x + sin * ENEMY.slamOffset * speciesSize(sim.world, e);
      ex.tz = pos.z + cos * ENEMY.slamOffset * speciesSize(sim.world, e);
      tele(ex.tx, ex.tz, TAU, S.reach, steps);
      break;
    case 'canister':
      ex.tx = t.x;
      ex.tz = t.z;
      tele(t.x, t.z, TAU, ENEMY.canisterPool, steps + ENEMY.canisterSteps);
      break;
    case 'boss':
      if (E.attack === 0) tele(pos.x, pos.z, S.arc, S.reach, steps);
      else if (E.attack === 1) {
        for (let i = 0; i < 3; i++) {
          const d = ENEMY.bossSlamStart + i * ENEMY.bossSlamSpacing;
          tele(pos.x + sin * d, pos.z + cos * d, TAU, ENEMY.bossSlamRadius, steps + i * ENEMY.bossSlamGap);
        }
      } else tele(pos.x, pos.z, TAU, ENEMY.bossSummonRadius, steps);
      break;
  }
}

/** Directions of the bolts a Foundry Smelter fires while facing `angle`. */
export function smelterLanes(angle: number): number[] {
  const mech = ACT2_ENEMY_ROSTER.foundry_smelter.mechanic;
  if (mech.kind !== 'thermal_crucible' || mech.projectileCount < 2) return [angle];
  const { projectileCount: count, projectileSpreadRad: spread } = mech;
  return Array.from({ length: count }, (_, k) => angle + (k / (count - 1) - 0.5) * spread);
}
