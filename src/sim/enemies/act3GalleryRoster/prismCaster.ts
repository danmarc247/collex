/** Prism caster: crystal core that splits an incoming bolt. */

import { DEG, normalizeAngleRad } from '../../math/angles';
import { ACT3_ENEMY_ROSTER } from './enemies.data';

export interface Act3PrismScatterProjectile {
  readonly index: 0 | 1 | 2;
  readonly angleRad: number;
  readonly damage: number;
  readonly speed: number;
}

export interface Act3PrismRefractionResult {
  readonly fractured: boolean;
  readonly scatterProjectiles: readonly Act3PrismScatterProjectile[];
}

/**
 * Refracts an incoming energy bolt striking a Prism Caster's crystal core
 * into 3 deterministic secondary scatter projectiles with reduced damage.
 */
export function refractAct3PrismBolt(input: {
  readonly incomingAngleRad: number;
  readonly incomingDamage: number;
  readonly projectileSpeed?: number;
  readonly coreHit?: boolean;
}): Act3PrismRefractionResult {
  if (input.coreHit === false || input.incomingDamage <= 0) {
    return { fractured: false, scatterProjectiles: [] };
  }

  const mech = ACT3_ENEMY_ROSTER.prism_caster.mechanic;
  const damageMult = mech.kind === 'prism_refraction' ? mech.scatterDamageMult : 0.45;
  const spreadRad = mech.kind === 'prism_refraction' ? mech.scatterSpreadRad : 32 * DEG;
  const speedMult = mech.kind === 'prism_refraction' ? mech.scatterSpeedMult : 1.12;

  const baseSpeed = input.projectileSpeed ?? ACT3_ENEMY_ROSTER.prism_caster.projectileSpeed;
  const reducedDamage = Math.max(
    1,
    Math.min(input.incomingDamage - 1, Math.round(input.incomingDamage * damageMult)),
  );
  const scatterSpeed = Number((baseSpeed * speedMult).toFixed(3));
  const offsets: readonly [-1, 0, 1] = [-1, 0, 1];

  const scatterProjectiles = offsets.map((offset, idx) => ({
    index: idx as 0 | 1 | 2,
    angleRad: normalizeAngleRad(input.incomingAngleRad + offset * spreadRad),
    damage: reducedDamage,
    speed: scatterSpeed,
  }));

  return {
    fractured: true,
    scatterProjectiles,
  };
}
