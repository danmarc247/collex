/** Orbital arbiter: energy shield that answers with a projectile barrage. */

import { normalizeAngleRad, TAU } from '../../math/angles';
import { ACT5_ENEMY_ROSTER } from './enemies.data';

export interface Act5OrbitalBarrageProjectile {
  readonly index: number;
  readonly angleRad: number;
  readonly speed: number;
  readonly damage: number;
  readonly originX: number;
  readonly originY: number;
}

export interface Act5ArbiterShieldHitInput {
  readonly hp: number;
  readonly shieldHp: number;
  readonly rawDamage: number;
  readonly armor: number;
  readonly arbiterX: number;
  readonly arbiterY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly baseDamage?: number;
}

export interface Act5ArbiterShieldHitResult {
  readonly deflected: boolean;
  readonly shieldDepletedNow: boolean;
  readonly nextShieldHp: number;
  readonly nextHp: number;
  readonly shieldDamage: number;
  readonly hpDamage: number;
  readonly barrageTriggered: boolean;
  readonly barrageProjectiles: readonly Act5OrbitalBarrageProjectile[];
}

/**
 * Evaluates player attack damage against an Astrolabe Arbiter's kinetic shield.
 * Active shielding deflects HP damage until shield depletion, triggering an orbital barrage counter-attack.
 */
export function evaluateAct5ArbiterShieldHit(input: Act5ArbiterShieldHitInput): Act5ArbiterShieldHitResult {
  const mech = ACT5_ENEMY_ROSTER.astrolabe_arbiter.mechanic;
  if (mech.kind !== 'astrolabe_aegis') {
    throw new Error('astrolabe_arbiter mechanic mismatch');
  }

  const incoming = Math.max(0, input.rawDamage);
  const currentShield = Math.max(0, input.shieldHp);
  const currentHp = Math.max(0, input.hp);

  if (incoming <= 0) {
    return {
      deflected: currentShield > 0,
      shieldDepletedNow: false,
      nextShieldHp: currentShield,
      nextHp: currentHp,
      shieldDamage: 0,
      hpDamage: 0,
      barrageTriggered: false,
      barrageProjectiles: [],
    };
  }

  if (currentShield > 0) {
    const shieldDamage = Math.min(currentShield, Math.round(incoming));
    const nextShieldHp = Math.max(0, currentShield - shieldDamage);
    const shieldDepletedNow = nextShieldHp === 0;
    const barrageProjectiles: Act5OrbitalBarrageProjectile[] = [];

    if (shieldDepletedNow) {
      const baseAngle = Math.atan2(input.targetY - input.arbiterY, input.targetX - input.arbiterX);
      const count = mech.barrageProjectileCount;
      const projDamage = Math.max(
        1,
        Math.round((input.baseDamage ?? ACT5_ENEMY_ROSTER.astrolabe_arbiter.damage) * mech.barrageDamageMult),
      );
      for (let i = 0; i < count; i++) {
        barrageProjectiles.push({
          index: i,
          angleRad: normalizeAngleRad(baseAngle + (i * TAU) / count),
          speed: mech.barrageProjectileSpeed,
          damage: projDamage,
          originX: input.arbiterX,
          originY: input.arbiterY,
        });
      }
    }

    return {
      deflected: true,
      shieldDepletedNow,
      nextShieldHp,
      nextHp: currentHp,
      shieldDamage,
      hpDamage: 0,
      barrageTriggered: shieldDepletedNow,
      barrageProjectiles,
    };
  }

  const hpDamage = Math.max(1, Math.round(incoming - Math.max(0, input.armor)));
  return {
    deflected: false,
    shieldDepletedNow: false,
    nextShieldHp: 0,
    nextHp: Math.max(0, currentHp - hpDamage),
    shieldDamage: 0,
    hpDamage,
    barrageTriggered: false,
    barrageProjectiles: [],
  };
}
