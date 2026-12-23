/** How much Friction raises the rolls of Paradox affixes. */

import { linear } from '../../curves';
import { clampFriction, roundFixed } from './numbers';

/**
 * Deterministic Friction multiplier (`0` at `friction <= 0`; `1.0`..`1.5` for `friction` in `1..100`).
 * It raises the rolled value when the affix is made; the downside is fixed.
 */
export function paradoxFrictionScale(friction: number): number {
  const clamped = clampFriction(friction);
  if (clamped <= 0) return 0;
  return roundFixed(linear(1, 0.005, clamped), 4);
}
