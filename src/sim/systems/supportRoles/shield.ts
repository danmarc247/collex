/**
 * The shield carrier. Its shield stops shots from the front, for itself and for allies close behind
 * it. Swings, explosions and shots from other sides pass. Stopped shots still wear the carrier down,
 * so steady fire breaks its guard.
 */
import type { Entity } from 'koota';
import { SUPPORT } from '../../enemies/supportRoles';
import { Clock, Enemy, Facing, Position } from '../../traits';
import { ENEMY_STATS } from '../../tuning';
import { addStagger } from '../bossAilmentLimits';
import { wakePack } from '../combat';
import type { EnemyRec } from '../enemies/shared';
import { angleDiff, emit, must, type SimInternal } from '../internal';
import { holdAttack, type SupportOf, supportMap } from './state';

const HALF = SUPPORT.carrier.arc / 2 + 1e-6;

export const shieldUp = (st: SupportOf<'carrier'>, state: EnemyRec['state']): boolean =>
  st.downUntil === 0 && state !== 'stagger';

export function stepCarrier(
  sim: SimInternal,
  e: Entity,
  E: EnemyRec,
  st: SupportOf<'carrier'>,
  pos: { x: number; z: number },
  facing: number,
  target: { x: number; z: number } | null,
  tick: number,
): void {
  const staggered = E.state === 'stagger';
  const say = (action: 'drop' | 'raise') =>
    emit(sim, { type: 'support', role: 'carrier', action, entity: e as number, x: pos.x, z: pos.z });
  if (staggered && !st.staggered) {
    st.downUntil = tick + SUPPORT.carrier.downSteps;
    say('drop');
  } else if (st.downUntil > 0 && tick >= st.downUntil) {
    st.downUntil = 0;
    say('raise');
  }
  st.staggered = staggered;
  // Behind its shield it strikes only at what stands in front of it, so going round it pays.
  if (!target || !shieldUp(st, E.state)) return;
  if (Math.abs(angleDiff(Math.atan2(target.x - pos.x, target.z - pos.z), facing)) > HALF) holdAttack(E);
}

/** Whether the carrier `c` covers `target` against something that flies along `vel`. */
function covers(c: Entity, target: Entity, vel: { x: number; z: number }): boolean {
  const facing = must(c.get(Facing)).angle;
  if (Math.abs(angleDiff(Math.atan2(-vel.x, -vel.z), facing)) > HALF) return false;
  if (c === target) return true;
  const from = must(c.get(Position));
  const to = target.get(Position);
  if (!to) return false;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (Math.hypot(dx, dz) > SUPPORT.carrier.cover) return false;
  return Math.abs(angleDiff(Math.atan2(-dx, -dz), facing)) <= HALF;
}

/** A shot of the player is about to hit `target`. True: a shield took it. */
export function shieldStops(
  sim: SimInternal,
  target: Entity,
  vel: { x: number; z: number },
  stagger: number,
): boolean {
  const map = supportMap(sim.world);
  if (!map) return false;
  for (const [c, st] of map) {
    if (st.role !== 'carrier') continue;
    const seen = c.get(Enemy);
    if (!seen || !shieldUp(st, seen.state) || !covers(c, target, vel)) continue;
    if (!seen.awake) wakePack(sim, seen.pack);
    const C = must(c.get(Enemy));
    addStagger(sim, c, C, stagger / ENEMY_STATS[C.kind].staggerResist);
    c.set(Enemy, C);
    st.blockedAt = must(sim.world.get(Clock)).tick;
    const { x, z } = must(c.get(Position));
    emit(sim, { type: 'support', role: 'carrier', action: 'block', entity: c as number, x, z });
    return true;
  }
  return false;
}

/** Share of the usual turn rate of a carrier, which turns slowly behind its shield; null for others. */
export function shieldTurn(sim: SimInternal, e: Entity, state: EnemyRec['state']): number | null {
  const st = supportMap(sim.world)?.get(e);
  if (st?.role !== 'carrier') return null;
  return shieldUp(st, state) ? SUPPORT.carrier.turn : 1;
}
