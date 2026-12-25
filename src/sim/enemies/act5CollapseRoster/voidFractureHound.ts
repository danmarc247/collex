/** Void fracture hound: pounce that leaves a field slowing the player. */

import { round4 } from './constants';
import { ACT5_ENEMY_ROSTER } from './enemies.data';

export interface Act5TemporalDistortionField {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radiusMeters: number;
  readonly remainingSteps: number;
  readonly slowPct: number;
}

export interface Act5HoundPounceInput {
  readonly houndId: string;
  readonly houndX: number;
  readonly houndY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly pounceCooldownRemainingSteps: number;
  readonly baseDamage?: number;
}

export interface Act5HoundPounceResult {
  readonly pounced: boolean;
  readonly nextX: number;
  readonly nextY: number;
  readonly nextPounceCooldownSteps: number;
  readonly pounceDamage: number;
  readonly distortionField: Act5TemporalDistortionField | null;
}

/**
 * Evaluates Void Fracture Hound pounce and spawns a 60-step local temporal distortion field.
 */
export function evaluateAct5HoundPounce(input: Act5HoundPounceInput): Act5HoundPounceResult {
  const def = ACT5_ENEMY_ROSTER.void_fracture_hound;
  const mech = def.mechanic;
  if (mech.kind !== 'void_pounce_distortion') {
    throw new Error('void_fracture_hound mechanic mismatch');
  }

  const dx = input.targetX - input.houndX;
  const dy = input.targetY - input.houndY;
  const dist = Math.hypot(dx, dy);
  const cooldown = Math.max(0, input.pounceCooldownRemainingSteps);

  if (cooldown > 0 || dist > mech.pounceRangeMeters || dist < mech.pounceMinDistanceMeters) {
    return {
      pounced: false,
      nextX: input.houndX,
      nextY: input.houndY,
      nextPounceCooldownSteps: cooldown,
      pounceDamage: 0,
      distortionField: null,
    };
  }

  const dirX = dist > 1e-6 ? dx / dist : 1;
  const dirY = dist > 1e-6 ? dy / dist : 0;
  const landingOffset = 0.75;
  const nextX = round4(input.targetX - dirX * landingOffset);
  const nextY = round4(input.targetY - dirY * landingOffset);

  return {
    pounced: true,
    nextX,
    nextY,
    nextPounceCooldownSteps: mech.pounceCooldownSteps,
    pounceDamage: Math.max(1, Math.round((input.baseDamage ?? def.damage) * mech.pounceDamageMult)),
    distortionField: {
      id: `${input.houndId}_distortion`,
      x: round4(input.targetX),
      y: round4(input.targetY),
      radiusMeters: mech.distortionRadiusMeters,
      remainingSteps: mech.distortionDurationSteps,
      slowPct: mech.distortionSlowPct,
    },
  };
}

/** Computes effective player movement speed after applying active local temporal distortion fields. */
export function computeAct5PlayerSpeedWithDistortion(
  baseSpeed: number,
  playerX: number,
  playerY: number,
  fields: readonly Act5TemporalDistortionField[],
): { readonly effectiveSpeed: number; readonly slowPct: number; readonly slowed: boolean } {
  let maxSlow = 0;
  for (const field of fields) {
    if (field.remainingSteps <= 0) continue;
    const dist = Math.hypot(playerX - field.x, playerY - field.y);
    if (dist <= field.radiusMeters) {
      maxSlow = Math.max(maxSlow, Math.min(0.85, Math.max(0, field.slowPct)));
    }
  }
  return {
    effectiveSpeed: round4(baseSpeed * (1 - maxSlow)),
    slowPct: maxSlow,
    slowed: maxSlow > 0,
  };
}

/** Advances all active temporal distortion fields by one fixed simulation step (1/60s). */
export function stepAct5TemporalDistortionFields(
  fields: readonly Act5TemporalDistortionField[],
): readonly Act5TemporalDistortionField[] {
  return fields
    .map((field) => ({ ...field, remainingSteps: field.remainingSteps - 1 }))
    .filter((field) => field.remainingSteps > 0);
}
