/** The turret: three shots along the line it marked. */
import type { Entity } from 'koota';
import { SUPPORT, TURRET_STATS } from '../../enemies/supportRoles';
import { ENEMY } from '../../tuning';
import { emit, type SimInternal } from '../internal';

const { shotGap, shotShare } = SUPPORT.turret;
const TTL = Math.ceil((TURRET_STATS.reach / ENEMY.zapSpeed) * 60);

type FireBolt = (angle: number, damage: number, ttl: number) => void;

export function turretEvent(
  sim: SimInternal,
  e: Entity,
  action: 'aim' | 'fire',
  pos: { x: number; z: number },
): void {
  emit(sim, { type: 'support', role: 'turret', action, entity: e as number, x: pos.x, z: pos.z });
}

/** Runs in every step of the strike; `step` starts at 0. */
export function fireBurst(
  sim: SimInternal,
  e: Entity,
  step: number,
  pos: { x: number; z: number },
  angle: number,
  damage: number,
  fire: FireBolt,
): void {
  if (step % shotGap !== 0) return;
  fire(angle, damage * shotShare, TTL);
  turretEvent(sim, e, 'fire', pos);
}
