/** When Friction switches Paradox affixes on, and how much it scales them. */

import { linear } from '../../curves';
import { clampFriction, roundFixed } from './numbers';

/** Returns true when `friction` satisfies the Tier 6 Paradox activation threshold. */
export function isParadoxFrictionEligible(friction: number, minFriction = 1): boolean {
  const clamped = clampFriction(friction);
  return clamped > 0 && clamped >= minFriction;
}

/**
 * Deterministic Friction multiplier (`0` at `friction <= 0`; `1.0`..`1.5` for `friction` in `1..100`).
 * Scales both Paradox affix potency and double-edged backlash consistently.
 */
export function paradoxFrictionScale(friction: number): number {
  const clamped = clampFriction(friction);
  if (clamped <= 0) return 0;
  return roundFixed(linear(1, 0.005, clamped), 4);
}
