/**
 * Flicker levels of all level lights for one tick, written into a reusable array.
 *
 * Uses the shared `flickerLevel` (the audio engine hears the same function), indexed by the
 * light's index in level.lights. With reduced motion, hard flashes are softened: levels are
 * compressed toward a steady glow so strobes and dying tubes no longer flash.
 */
import { type Flicker, flickerLevel } from '../../../../engine/flicker';
import type { Level } from '../../../../sim/level/schema';

export function computeFlickerLevels(
  level: Level,
  tick: number,
  reducedMotion: boolean,
  out: Float32Array,
): void {
  const lights = level.lights;
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    if (!l) continue;
    const v = flickerLevel(l.flicker as Flicker, i, tick);
    out[i] = reducedMotion ? 0.7 + 0.3 * v : v;
  }
}
