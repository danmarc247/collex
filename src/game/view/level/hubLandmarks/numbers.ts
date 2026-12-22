/** Safe inputs for the sync functions and the seeded scatter. */

import { SECTOR_01_WING_COUNT } from './outpost1.data';

export function clampWingsCleared(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(SECTOR_01_WING_COUNT, Math.floor(value)));
}

export function sanitizeDt(dtS: number): number {
  if (!Number.isFinite(dtS) || dtS <= 0) return 0;
  return Math.min(dtS, 0.25);
}

/** Deterministic PRNG (Mulberry32) for static skylight/steam scatter without `Math.random()`. */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
