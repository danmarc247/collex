/** Monolith warden: barrier it deploys at low health. */

import { normalizeAngleRad } from '../../math/angles';
import { ACT3_ENEMY_ROSTER } from './enemies.data';

export interface Act3MonolithBarrierField {
  readonly x: number;
  readonly y: number;
  readonly facingRad: number;
  readonly widthMeters: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly remainingSteps: number;
  readonly blocksMovement: true;
  readonly blocksProjectiles: true;
}

export interface Act3MonolithBarrierDecision {
  readonly shouldDeploy: boolean;
  readonly barrier: Act3MonolithBarrierField | null;
}

/**
 * Evaluates whether a Monolith Warden below 50% HP triggers its defensive protocol
 * to deploy an immovable energy barrier blocking movement and ranged projectiles.
 */
export function evaluateAct3MonolithBarrier(input: {
  readonly hp: number;
  readonly maxHp: number;
  readonly barrierActive: boolean;
  readonly cooldownRemainingSteps: number;
  readonly wardenX: number;
  readonly wardenY: number;
  readonly facingRad: number;
}): Act3MonolithBarrierDecision {
  const mech = ACT3_ENEMY_ROSTER.monolith_warden.mechanic;
  const threshold = mech.kind === 'monolith_barrier' ? mech.barrierHpThresholdRatio : 0.5;
  const barrierHp = mech.kind === 'monolith_barrier' ? mech.barrierHp : 220;
  const widthMeters = mech.kind === 'monolith_barrier' ? mech.barrierWidthMeters : 3.2;
  const durationSteps = mech.kind === 'monolith_barrier' ? mech.barrierDurationSteps : 240;

  if (
    input.barrierActive ||
    input.cooldownRemainingSteps > 0 ||
    input.maxHp <= 0 ||
    input.hp <= 0 ||
    input.hp / input.maxHp >= threshold
  ) {
    return { shouldDeploy: false, barrier: null };
  }

  const offsetMeters = 1.6;
  return {
    shouldDeploy: true,
    barrier: {
      x: Number((input.wardenX + Math.cos(input.facingRad) * offsetMeters).toFixed(4)),
      y: Number((input.wardenY + Math.sin(input.facingRad) * offsetMeters).toFixed(4)),
      facingRad: normalizeAngleRad(input.facingRad),
      widthMeters,
      hp: barrierHp,
      maxHp: barrierHp,
      remainingSteps: durationSteps,
      blocksMovement: true,
      blocksProjectiles: true,
    },
  };
}
