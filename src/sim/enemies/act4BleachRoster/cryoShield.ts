/** Cryo shield: frontal block and the lock pulse around the bearer. */

import { DEG, normalizeAngleRad } from '../../math/angles';
import { ACT4_ENEMY_ROSTER } from './enemies.data';

export interface Act4CryoShieldBlockResult {
  readonly blockedByShield: boolean;
  readonly incidenceAngleRad: number;
  readonly nextShieldHp: number;
  readonly hpDamage: number;
}

/**
 * Evaluates whether a Cryo-Lock Warden's directional energy shield intercepts an incoming attack.
 */
export function evaluateAct4CryoShieldBlock(input: {
  readonly wardenFacingRad: number;
  readonly shieldActive: boolean;
  readonly shieldHp: number;
  readonly incomingTravelAngleRad: number;
  readonly incomingDamage: number;
  readonly shieldHalfAngleRad?: number;
}): Act4CryoShieldBlockResult {
  const mech = ACT4_ENEMY_ROSTER.cryo_lock_warden.mechanic;
  const halfAngle =
    input.shieldHalfAngleRad ?? (mech.kind === 'cryo_lock_denial' ? mech.shieldHalfAngleRad : 60 * DEG);
  const incomingFromRad = normalizeAngleRad(input.incomingTravelAngleRad + Math.PI);
  const incidenceAngleRad = Math.abs(normalizeAngleRad(incomingFromRad - input.wardenFacingRad));
  const dmg = Math.max(0, input.incomingDamage);

  if (input.shieldActive && input.shieldHp > 0 && incidenceAngleRad <= halfAngle + 1e-9) {
    const absorbed = Math.min(input.shieldHp, dmg);
    const overflow = Math.max(0, dmg - absorbed);
    return {
      blockedByShield: true,
      incidenceAngleRad,
      nextShieldHp: Number((input.shieldHp - absorbed).toFixed(4)),
      hpDamage: overflow,
    };
  }

  return {
    blockedByShield: false,
    incidenceAngleRad,
    nextShieldHp: Math.max(0, input.shieldHp),
    hpDamage: dmg,
  };
}

export interface Act4CryoPulseTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly currentChill?: number;
}

export interface Act4CryoPulseHit {
  readonly targetId: string;
  readonly distance: number;
  readonly chillBuildup: number;
  readonly nextChill: number;
  readonly frozen: boolean;
}

export interface Act4CryoPulseResult {
  readonly triggered: boolean;
  readonly radiusMeters: number;
  readonly hits: readonly Act4CryoPulseHit[];
}

/**
 * Evaluates a Cryo-Lock Warden's localized freezing pulse, applying deterministic chill buildup
 * scaled inversely by distance to every entity within the pulse radius.
 */
export function evaluateAct4CryoLockPulse(input: {
  readonly wardenX: number;
  readonly wardenY: number;
  readonly shieldActive: boolean;
  readonly pulseRadiusMeters?: number;
  readonly maxChillBuildup?: number;
  readonly minChillBuildupRatio?: number;
  readonly targets: readonly Act4CryoPulseTarget[];
}): Act4CryoPulseResult {
  const mech = ACT4_ENEMY_ROSTER.cryo_lock_warden.mechanic;
  const radius = input.pulseRadiusMeters ?? (mech.kind === 'cryo_lock_denial' ? mech.pulseRadiusMeters : 5.5);
  const maxChill = input.maxChillBuildup ?? (mech.kind === 'cryo_lock_denial' ? mech.maxChillBuildup : 44);
  const minRatio =
    input.minChillBuildupRatio ?? (mech.kind === 'cryo_lock_denial' ? mech.minChillBuildupRatio : 0.2);

  if (!input.shieldActive || radius <= 0) {
    return { triggered: false, radiusMeters: radius, hits: [] };
  }

  const hits: Act4CryoPulseHit[] = [];
  for (const target of input.targets) {
    const distance = Math.hypot(target.x - input.wardenX, target.y - input.wardenY);
    if (distance <= radius + 1e-9) {
      const distanceScale = Math.max(minRatio, Math.min(1, 1 - distance / radius));
      const chillBuildup = Number((maxChill * distanceScale).toFixed(3));
      const nextChill = Number(((target.currentChill ?? 0) + chillBuildup).toFixed(3));
      hits.push({
        targetId: target.id,
        distance: Number(distance.toFixed(4)),
        chillBuildup,
        nextChill,
        frozen: nextChill >= 100,
      });
    }
  }

  return {
    triggered: true,
    radiusMeters: radius,
    hits,
  };
}
