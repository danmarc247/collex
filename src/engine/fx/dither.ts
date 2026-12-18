/**
 * Screen-door transparency: discard a stable pattern of pixels instead of blending.
 *
 * Opaque materials stay opaque (correct depth, shadows, no sorting) and still fade. The pattern
 * is interleaved gradient noise on the screen pixel, which reads as an even fine grain rather
 * than a visible checkerboard.
 */
import { interleavedGradientNoise, screenCoordinate } from 'three/tsl';
import type { BoolNode, FloatNode } from './tsl';

/** True for pixels that survive when `fade` (0..1) of the surface should disappear. */
export function ditherKeep(fade: FloatNode): BoolNode {
  return interleavedGradientNoise(screenCoordinate.xy).greaterThanEqual(fade);
}
