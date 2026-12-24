/** Refractive sentinel: front shield that deflects projectiles. */

import { DEG, normalizeAngleRad } from '../../math/angles';
import { ACT3_ENEMY_ROSTER } from './enemies.data';

export interface Act3SentinelDeflectionInput {
  /** Facing angle of the sentinel's front refractive shield in radians. */
  readonly sentinelFacingRad: number;
  /** Direction the incoming projectile is travelling in radians. */
  readonly projectileTravelAngleRad: number;
  readonly projectileDamage: number;
  readonly shieldHalfAngleRad?: number;
}

export interface Act3SentinelDeflectionResult {
  readonly deflected: boolean;
  readonly incidenceAngleRad: number;
  readonly deflectedAngleRad: number;
  readonly damageApplied: number;
}

/**
 * Evaluates whether a front-facing Refractive Sentinel deflects an incoming projectile.
 * Projectiles striking within 45 degrees of the facing normal bounce deterministically
 * without damaging the sentinel.
 */
export function evaluateAct3SentinelDeflection(
  input: Act3SentinelDeflectionInput,
): Act3SentinelDeflectionResult {
  const defaultShieldHalf =
    ACT3_ENEMY_ROSTER.refractive_sentinel.mechanic.kind === 'refractive_deflection'
      ? ACT3_ENEMY_ROSTER.refractive_sentinel.mechanic.shieldHalfAngleRad
      : 45 * DEG;
  const halfAngle = Math.max(0, input.shieldHalfAngleRad ?? defaultShieldHalf);
  const incomingFromRad = normalizeAngleRad(input.projectileTravelAngleRad + Math.PI);
  const signedDelta = normalizeAngleRad(incomingFromRad - input.sentinelFacingRad);
  const incidenceAngleRad = Math.abs(signedDelta);

  if (incidenceAngleRad <= halfAngle + 1e-9) {
    const deflectedAngleRad = normalizeAngleRad(input.sentinelFacingRad - signedDelta);
    return {
      deflected: true,
      incidenceAngleRad,
      deflectedAngleRad,
      damageApplied: 0,
    };
  }

  return {
    deflected: false,
    incidenceAngleRad,
    deflectedAngleRad: normalizeAngleRad(input.projectileTravelAngleRad),
    damageApplied: Math.max(0, input.projectileDamage),
  };
}
