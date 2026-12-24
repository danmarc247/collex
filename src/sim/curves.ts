/**
 * Growth and cost curves: pure functions that turn a step count (a level, a depth, a count, a streak)
 * into a number. Every scaled number of the simulation comes from one of these, with its constants in a
 * tuning file. No state, no time, no randomness.
 *
 * Conventions shared by all curves:
 * - `n` is the number of steps above the start (level - 1, depth - 1, count). A negative or non-finite
 *   `n` counts as 0, so the result at the start is always `base`.
 * - Results are finite and never negative. Values beyond `CURVE_MAX` are clamped to `CURVE_MAX`; NaN
 *   inputs fall back to the start value (never NaN out).
 * - Curves return unrounded reals. The call site rounds (`Math.round`, half up) when it needs an integer.
 */

/** Largest value any curve returns (2^53 - 1), so sums and comparisons stay exact integers. */
export const CURVE_MAX = Number.MAX_SAFE_INTEGER;

/** Steps below the start (or NaN) count as 0. */
function steps(n: number): number {
  return Number.isFinite(n) ? Math.max(0, n) : n === Number.POSITIVE_INFINITY ? CURVE_MAX : 0;
}

/** A result made total: NaN becomes `fallback`, negatives become 0, huge values become CURVE_MAX. */
function total(v: number, fallback = 0): number {
  if (Number.isNaN(v)) return fallback;
  return Math.min(CURVE_MAX, Math.max(0, v));
}

/** `base + perStep * n`, never below `min` (default 0). Item level scale, prices, XP per kill. */
export function linear(base: number, perStep: number, n: number, min = 0): number {
  return Math.max(min, total(base + perStep * steps(n), total(base)));
}

/** `base * growth ^ n`. The XP needed per level. growth 1 is flat; growth below 1 decays toward 0. */
export function geometric(base: number, growth: number, n: number): number {
  return total(base * growth ** steps(n), total(base));
}

/** `base + coef * n ^ exponent`. A gentler-than-geometric curve with a tunable bend. */
export function polynomial(base: number, coef: number, exponent: number, n: number): number {
  return total(base + coef * steps(n) ** exponent, total(base));
}

/** `base + perStep * floor(n / every)`: a number that moves in jumps every `every` steps (every >= 1). */
export function stepped(base: number, perStep: number, n: number, every: number): number {
  const e = Number.isFinite(every) && every >= 1 ? every : 1;
  return total(base + Math.floor(steps(n) / e) * perStep, total(base));
}

/** Rounds half up to an integer, total: NaN gives 0, magnitudes are limited to CURVE_MAX. */
export function rounded(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.max(-CURVE_MAX, Math.min(CURVE_MAX, Math.round(v)));
}
