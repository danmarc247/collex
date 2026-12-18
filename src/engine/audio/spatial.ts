/**
 * Pure helpers shared by the audio engine and its tests: seeded randomness, distance attenuation
 * and screen-relative stereo pan. No Web Audio here.
 */

/** Tiny seeded PRNG (mulberry32). Returns a function giving floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp01 = (v: number) => (v < 0 ? 0 : Math.min(v, 1));

/** Random float in [lo, hi). */
export const range = (rnd: () => number, lo: number, hi: number) => lo + (hi - lo) * rnd();

/**
 * Gain 0..1 for a source `d` metres from the listener: flat inside `ref`, inverse-distance
 * beyond it, faded smoothly to silence at `max`.
 */
export function attenuation(d: number, ref = 3, max = 30): number {
  if (!(d >= 0)) return 0;
  if (d >= max) return 0;
  const inv = d <= ref ? 1 : ref / d;
  const edge = clamp01((max - d) / (max * 0.25));
  return inv * edge;
}

/**
 * Stereo pan -1..1 of a world-space offset (dx east, dz south) as seen on screen.
 * Camera convention (THREE.Spherical theta): the camera sits at focus + (sin a, cos a) * r on the
 * ground plane and looks back at the focus, so screen right is (cos a, -sin a).
 * The pan narrows close to the listener so sources at the feet are centred.
 */
export function panFor(dx: number, dz: number, azimuth: number): number {
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return 0;
  const right = (dx * Math.cos(azimuth) - dz * Math.sin(azimuth)) / d;
  const width = clamp01(d / 4) * 0.85;
  return Math.max(-1, Math.min(1, right * width));
}
