/**
 * Tiny seeded PRNG for placement of decoration (litter, steam vents, sign strokes, paint drips).
 * Render-side only: the simulation has its own Rng. Same seed, same sequence.
 */
export type ViewRng = () => number;

/** mulberry32: returns floats in [0, 1). */
export function viewRng(seed: number): ViewRng {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mixes numbers into one 32-bit seed. */
export function seedOf(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) {
    h ^= Math.floor(p * 1000) | 0;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
