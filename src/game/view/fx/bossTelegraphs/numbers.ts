/** Angles, safe numbers and the seeded noise shared by all telegraphs. */

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const finiteOr = (value: number | undefined, fallback: number): number =>
  value !== undefined && Number.isFinite(value) ? value : fallback;

export const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

/** Deterministic signed hash in `[-1, 1]` for jagged fracture offsets (zero allocations). */
export function deterministicSignedNoise(seed: number, branchIdx: number, stepIdx: number): number {
  let h = (seed | 0) ^ Math.imul(branchIdx + 1, 0x9e3779b1) ^ Math.imul(stepIdx + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return ((h >>> 0) / 0xffffffff) * 2 - 1;
}
