/** Synaptic weaver: blink towards a distant target, then a tether beam. */

import { DEG, normalizeAngleRad } from '../../math/angles';
import { round4 } from './constants';
import { ACT5_ENEMY_ROSTER } from './enemies.data';

export interface Act5WeaverBlinkTetherInput {
  readonly weaverX: number;
  readonly weaverY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly blinkCooldownRemainingSteps: number;
  readonly currentAnomalyBuildup: number;
  readonly currentAnomalyStacks: number;
  readonly flankSign?: 1 | -1;
}

export interface Act5WeaverBlinkTetherResult {
  readonly blinked: boolean;
  readonly nextX: number;
  readonly nextY: number;
  readonly nextBlinkCooldownSteps: number;
  readonly tetherFired: boolean;
  readonly distanceAfterMove: number;
  readonly anomalyBuildup: number;
  readonly anomalyStacks: number;
  readonly anomalyTriggered: boolean;
}

/**
 * Evaluates Synaptic Weaver teleport blink when distance exceeds threshold,
 * followed by a tether beam that applies stacking anomaly buildup.
 */
export function evaluateAct5WeaverBlinkAndTether(
  input: Act5WeaverBlinkTetherInput,
): Act5WeaverBlinkTetherResult {
  const mech = ACT5_ENEMY_ROSTER.synaptic_weaver.mechanic;
  if (mech.kind !== 'synaptic_tether') {
    throw new Error('synaptic_weaver mechanic mismatch');
  }

  const dx = input.weaverX - input.targetX;
  const dy = input.weaverY - input.targetY;
  const initialDist = Math.hypot(dx, dy);
  const ux = initialDist > 1e-6 ? dx / initialDist : 1;
  const uy = initialDist > 1e-6 ? dy / initialDist : 0;

  let blinked = false;
  let nextX = input.weaverX;
  let nextY = input.weaverY;
  let nextBlinkCooldownSteps = Math.max(0, input.blinkCooldownRemainingSteps);

  if (initialDist > mech.blinkTriggerDistanceMeters && nextBlinkCooldownSteps === 0) {
    blinked = true;
    const flank = input.flankSign ?? 1;
    const baseAngle = Math.atan2(uy, ux);
    const blinkAngle = normalizeAngleRad(baseAngle + flank * 24 * DEG);
    nextX = round4(input.targetX + Math.cos(blinkAngle) * mech.blinkLandingDistanceMeters);
    nextY = round4(input.targetY + Math.sin(blinkAngle) * mech.blinkLandingDistanceMeters);
    nextBlinkCooldownSteps = mech.blinkCooldownSteps;
  }

  const distanceAfterMove = round4(Math.hypot(nextX - input.targetX, nextY - input.targetY));
  const tetherFired = blinked || distanceAfterMove <= mech.tetherRangeMeters;

  let anomalyBuildup = Math.max(0, input.currentAnomalyBuildup);
  let anomalyStacks = Math.max(0, Math.min(mech.anomalyMaxStacks, Math.floor(input.currentAnomalyStacks)));
  let anomalyTriggered = false;

  if (tetherFired) {
    anomalyBuildup = round4(anomalyBuildup + mech.anomalyBuildupPerHit);
    while (anomalyBuildup >= mech.anomalyThreshold) {
      anomalyBuildup = round4(anomalyBuildup - mech.anomalyThreshold);
      anomalyStacks = Math.min(mech.anomalyMaxStacks, anomalyStacks + 1);
      anomalyTriggered = true;
    }
  }

  return {
    blinked,
    nextX,
    nextY,
    nextBlinkCooldownSteps,
    tetherFired,
    distanceAfterMove,
    anomalyBuildup,
    anomalyStacks,
    anomalyTriggered,
  };
}
