/**
 * Support enemies next to the normal state machine (enemies/step.ts). Carrier and turret fight with it;
 * repairer and caller keep away from the player and act on their own. Spec: enemy-support-roles.
 */
import type { Entity } from 'koota';
import { SUPPORT } from '../../enemies';
import { lineOfSight } from '../../world/nav';
import type { EnemyRec } from '../enemies/shared';
import type { SimInternal } from '../internal';
import { callsLeft, stepCaller } from './call';
import { stepRepairer } from './repair';
import { stepCarrier } from './shield';
import { holdAttack, supportState } from './state';

export { readSupport, type SupportView } from './read';
export { shieldStops, shieldTurn } from './shield';
export { holdPosts, isFixed, setSupportRole, supportMap, supportStats } from './state';

/** Where a support enemy wants to go; it does nothing else in this step. */
export interface SupportWish {
  readonly x: number;
  readonly z: number;
}

const STAY: SupportWish = { x: 0, z: 0 };

/** Runs an awake support enemy. Null: it moves and attacks like any other enemy in this step. */
export function stepSupport(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  pos: { x: number; z: number },
  facing: number,
  target: { x: number; z: number } | null,
  tick: number,
): SupportWish | null {
  const st = supportState(sim.world, e);
  if (!st || st.role === 'turret') return null;
  if (st.role === 'carrier') {
    stepCarrier(sim, e, E, st, pos, facing, target, tick);
    return null;
  }
  const dx = target ? target.x - pos.x : 0;
  const dz = target ? target.z - pos.z : 0;
  const dist = target ? Math.hypot(dx, dz) : Number.POSITIVE_INFINITY;
  const { near, far, speed } = SUPPORT.hold;
  const sees =
    target !== null &&
    dist <= SUPPORT.caller.range &&
    lineOfSight(sim.nav, sim.level, pos.x, pos.z, target.x, target.z);
  if (st.role === 'repairer') stepRepairer(sim, e, E, st, pos);
  else {
    stepCaller(sim, e, E, st, pos, facing, dist, sees);
    if (st.callIn > 0) return STAY;
    if (!callsLeft(st)) return null;
  }
  holdAttack(E);
  if (E.state !== 'chase' || !sees || dist > far) return null;
  if (dist >= near || dist < 1e-6) return STAY;
  return { x: (-dx / dist) * speed, z: (-dz / dist) * speed };
}
