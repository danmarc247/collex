/** Drafting drone: a volley aimed at where the player will be. */

import { DEG, normalizeAngleRad } from '../../math/angles';
import { ACT4_ENEMY_ROSTER } from './enemies.data';

export interface Act4DraftingProjectile {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly angleRad: number;
  readonly speed: number;
  readonly radius: number;
  readonly damage: number;
  readonly remainingSteps: number;
}

export interface Act4DraftingVolleyResult {
  readonly predictedX: number;
  readonly predictedY: number;
  readonly leadSeconds: number;
  readonly aimAngleRad: number;
  readonly projectiles: readonly Act4DraftingProjectile[];
}

/**
 * Computes a deterministic predicted-intercept ranged suppression volley for a Drafting Drone
 * based on the player's current position and velocity vector.
 */
export function evaluateAct4DraftingDroneVolley(input: {
  readonly droneX: number;
  readonly droneY: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly playerVx: number;
  readonly playerVy: number;
  readonly projectileSpeed?: number;
  readonly projectileRadius?: number;
  readonly volleyCount?: number;
  readonly volleySpreadRad?: number;
  readonly baseDamage?: number;
  readonly maxPredictionTimeSec?: number;
}): Act4DraftingVolleyResult {
  const def = ACT4_ENEMY_ROSTER.drafting_drone;
  const mech = def.mechanic;
  const speed = Math.max(1, input.projectileSpeed ?? def.projectileSpeed);
  const radius = input.projectileRadius ?? def.projectileRadius;
  const volleyCount = Math.max(
    1,
    Math.floor(input.volleyCount ?? (mech.kind === 'drafting_suppression' ? mech.volleyCount : 3)),
  );
  const spreadRad =
    input.volleySpreadRad ?? (mech.kind === 'drafting_suppression' ? mech.volleySpreadRad : 12 * DEG);
  const leadFactor = mech.kind === 'drafting_suppression' ? mech.predictionLeadFactor : 1.0;
  const maxLeadSec =
    input.maxPredictionTimeSec ?? (mech.kind === 'drafting_suppression' ? mech.maxPredictionTimeSec : 0.9);
  const baseDamage = Math.max(1, Math.round(input.baseDamage ?? def.damage));

  const dx = input.playerX - input.droneX;
  const dy = input.playerY - input.droneY;
  const dist = Math.hypot(dx, dy);
  const leadSeconds = Number(Math.min(maxLeadSec, Math.max(0, (dist / speed) * leadFactor)).toFixed(4));

  const predictedX = Number((input.playerX + input.playerVx * leadSeconds).toFixed(4));
  const predictedY = Number((input.playerY + input.playerVy * leadSeconds).toFixed(4));
  const aimDx = predictedX - input.droneX;
  const aimDy = predictedY - input.droneY;
  const aimAngleRad = normalizeAngleRad(Math.atan2(aimDy, aimDx));

  // End the bolt inside the advertised attack cone, including the collision radius.
  const remainingSteps = Math.max(1, Math.floor(((def.attackRange - radius) * 60) / speed));
  const centerOffset = (volleyCount - 1) * 0.5;
  const projectiles: Act4DraftingProjectile[] = [];
  for (let idx = 0; idx < volleyCount; idx++) {
    const angleRad = normalizeAngleRad(aimAngleRad + (idx - centerOffset) * spreadRad);
    projectiles.push({
      index: idx,
      x: input.droneX,
      y: input.droneY,
      vx: Number((Math.cos(angleRad) * speed).toFixed(4)),
      vy: Number((Math.sin(angleRad) * speed).toFixed(4)),
      angleRad,
      speed,
      radius,
      damage: baseDamage,
      remainingSteps,
    });
  }

  return {
    predictedX,
    predictedY,
    leadSeconds,
    aimAngleRad,
    projectiles,
  };
}
