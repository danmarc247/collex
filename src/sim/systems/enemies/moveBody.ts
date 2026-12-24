/** One step of an enemy body over the floor: inertia, traction, walls. The same for awake and sleeping ones. */
import type { Entity } from 'koota';
import { Surface } from '../../level';
import { type EnemyStats, PAINT_RULES } from '../../tuning';
import { Paint } from '../../world/events';
import { cellAt } from '../../world/nav';
import type { PaintState } from '../../world/traits';
import { isBossInvulnerable } from '../bossChoreography';
import { resolveEnemySurfaceTraction, stepEnemyHexMove } from '../enemyLocomotion';
import { type coolantPoolsOf, slowedByCoolant } from '../hazardStrikes';
import type { SimInternal } from '../internal';
import { paintIn } from '../paint';
import { inertiaProfileFor } from './inertiaProfile';
import { type EnemyRec, STEP_S } from './shared';

/** What lies on the floor in this step. */
export interface Ground {
  readonly paint: PaintState;
  readonly pools: ReturnType<typeof coolantPoolsOf>;
}

/** States in which an enemy stands, whatever it wants. */
export const standsStill = (
  sim: SimInternal,
  e: Entity,
  state: EnemyRec['state'],
  kind: EnemyRec['kind'],
): boolean =>
  state === 'windup' ||
  state === 'frozen' ||
  state === 'stagger' ||
  state === 'strike' ||
  (kind === 'understudy' && isBossInvulnerable(sim.world, e));

/** Paint under a body; a flying one is above it. */
export const paintUnder = (ground: Ground, S: EnemyStats, pos: { x: number; z: number }): number =>
  S.flying ? 0 : paintIn(ground.paint, pos.x, pos.z);

/** Moves `pos` and `vel` one step towards the wish and returns the speed in m/s. */
export function moveBody(
  sim: SimInternal,
  ground: Ground,
  paint: number,
  kind: EnemyRec['kind'],
  radius: number,
  pos: { x: number; z: number },
  vel: { x: number; z: number },
  wantX: number,
  wantZ: number,
  speed: number,
): number {
  const cell = cellAt(sim.nav, pos.x, pos.z);
  const surface = cell >= 0 ? (sim.level.surface[cell] ?? Surface.CONCRETE) : Surface.CONCRETE;
  const profile = inertiaProfileFor(kind, radius);
  const dry = resolveEnemySurfaceTraction(profile, surface, paint);
  const wet = slowedByCoolant(ground.pools, pos.x, pos.z, dry);
  const traction = paint === Paint.OCHRE ? { ...wet, speedMult: PAINT_RULES.ochreSlow } : wet;
  const { x, z } = pos;
  const res = stepEnemyHexMove(x, z, vel.x, vel.z, wantX, wantZ, profile, sim.nav, traction, STEP_S, speed);
  pos.x = res.x;
  pos.z = res.z;
  vel.x = res.vx;
  vel.z = res.vz;
  return Math.hypot(res.x - x, res.z - z) / STEP_S;
}
