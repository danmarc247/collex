/**
 * Crossfade of two detail levels by a screen-door pattern: no blending, every pixel comes from exactly one
 * level, in the picture and in the shadow maps. Everything that fades in and out this way uses the pattern
 * of `LOD.transition` (three.js), so that several fades on one thing never draw a pixel twice.
 *
 * The state of a level is one number: 1 drawn alone, `arriving(p)` while it fades in, `leaving(p)` while it
 * fades out. 0 draws nothing.
 */
import {
  interleavedGradientNoise,
  lodDither,
  lodTransitionState,
  overrideNodes,
  screenCoordinate,
} from 'three/tsl';
import type { Node } from 'three/webgpu';

/** Progress moves in these steps. Both masks then compare with the same number, bit for bit. */
export const STEPS = 256;

const stepped = (p: number): number => Math.round(Math.min(1, Math.max(0, p)) * STEPS) / STEPS;

/** How far the change between two levels has come at `distance`: 0 before `start`, 1 from `end` on. */
export const bandProgress = (distance: number, start: number, end: number): number =>
  stepped((distance - start) / (end - start));

export const arriving = (p: number): number => stepped(p);
export const leaving = (p: number): number => stepped(p) - 1;

/** `maskNode` of a material whose state is `state`. Objects below a `THREE.LOD` take `lodDither()` itself. */
export const crossfadeMask = (state: Node<'float'>): Node<'bool'> =>
  overrideNodes(
    [[lodTransitionState, state]],
    lodDither(interleavedGradientNoise(screenCoordinate.xy)),
  ) as unknown as Node<'bool'>;

const fract = (v: number): number => v - Math.floor(v);

/** The threshold of a pixel (its middle, so .5), as the graphics card works it out. */
export const threshold = (x: number, y: number): number =>
  fract(52.9829189 * fract(x * 0.06711056 + y * 0.00583715));

/** Whether a level in `state` draws the pixel: the mask in plain numbers, for tests and measurements. */
export function shows(state: number, x: number, y: number): boolean {
  const t = threshold(x, y);
  return state >= 0 ? t < state : t >= state + 1;
}
