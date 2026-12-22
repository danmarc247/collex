/** Which floor shape a telegraph gets and how far its windup is. */

import { clamp01, finiteOr, TAU } from '../numbers';
import { FLOOR_TELEGRAPH_MIN_WINDUP_STEPS, type FloorTelegraphInput, type FloorTelegraphKind } from './types';

export function resolveTelegraphKind(t: FloorTelegraphInput, arcRad: number): FloorTelegraphKind {
  if (t.shape === 'hazard' || t.kind === 'hazard' || t.kind === 'molten_floor') {
    return 'hazard';
  }
  if (t.shape === 'cone' || t.shape === 'sweep' || t.kind === 'cone') {
    return 'cone';
  }
  if (
    t.shape === 'circle' ||
    t.shape === 'slam' ||
    t.shape === 'phase_shift_ring' ||
    t.kind === 'slam' ||
    t.kind === 'phase_shift_ring' ||
    t.isHeavySlam === true
  ) {
    return 'slam';
  }
  return arcRad < TAU - 0.01 ? 'cone' : 'slam';
}

export function resolveTelegraphProgress(t: FloorTelegraphInput): number {
  if (typeof t.progress === 'number' && Number.isFinite(t.progress)) {
    return clamp01(t.progress);
  }
  const totalSteps = Math.max(1, finiteOr(t.windupSteps ?? t.steps, FLOOR_TELEGRAPH_MIN_WINDUP_STEPS));
  const elapsed = t.elapsedSteps ?? t.statusStep ?? t.step;
  if (typeof elapsed === 'number' && Number.isFinite(elapsed)) {
    return clamp01(elapsed / totalSteps);
  }
  if (typeof t.remainingSteps === 'number' && Number.isFinite(t.remainingSteps)) {
    return clamp01(1 - t.remainingSteps / totalSteps);
  }
  return 1;
}
