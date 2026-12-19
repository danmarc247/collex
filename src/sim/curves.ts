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

/**
 * Soft cap: identity up to `knee`, then it saturates exponentially toward `cap` and never reaches it.
 * Monotonic. Needs 0 <= knee < cap; otherwise the value is simply limited to `cap`.
 */
export function softCapped(value: number, knee: number, cap: number): number {
  const v = total(value);
  const k = total(knee);
  const c = total(cap);
  if (!(c > k)) return Math.min(v, c);
  if (v <= k) return v;
  const room = c - k;
  return k + room * (1 - Math.exp(-(v - k) / room));
}

/** Rounds half up to an integer, total: NaN gives 0, magnitudes are limited to CURVE_MAX. */
export function rounded(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.max(-CURVE_MAX, Math.min(CURVE_MAX, Math.round(v)));
}

/* ---------- summed costs ---------- */

/** Largest number of levels any "affordable" search considers. */
export const MAX_AFFORDABLE = 1_000_000;

function count(n: number): number {
  return Math.min(MAX_AFFORDABLE, Math.floor(steps(n)));
}

/**
 * Total cost of buying `n` levels in a row, starting at step `from`, when the price of step i is
 * `base * growth ^ i` (closed form: `base * growth^from * (growth^n - 1) / (growth - 1)`).
 */
export function geometricSum(base: number, growth: number, from: number, n: number): number {
  const k = count(n);
  const f = steps(from);
  if (k === 0) return 0;
  if (growth === 1) return total(base * k);
  const first = base * growth ** f;
  return total((first * (growth ** k - 1)) / (growth - 1));
}

/** Total cost of buying `n` levels from step `from` when the price of step i is `base + perStep * i`. */
export function linearSum(base: number, perStep: number, from: number, n: number): number {
  const k = count(n);
  const f = steps(from);
  if (k === 0) return 0;
  return total(k * base + perStep * (k * f + (k * (k - 1)) / 2));
}

/**
 * How many levels the budget buys one after another, given a total-cost function of the level count.
 * `sumOf(k)` must be non-decreasing in k. Never returns a count whose cost exceeds the budget.
 */
export function levelsAffordable(budget: number, sumOf: (k: number) => number, guess = 0): number {
  const b = total(budget);
  let k = Math.min(MAX_AFFORDABLE, Math.max(0, Math.floor(total(guess))));
  while (k > 0 && sumOf(k) > b) k--;
  while (k < MAX_AFFORDABLE && sumOf(k + 1) <= b) k++;
  return k;
}

/** Levels affordable with `budget` on a geometric price curve starting at step `from`. */
export function geometricLevelsAffordable(
  budget: number,
  base: number,
  growth: number,
  from: number,
): number {
  const b = total(budget);
  const first = base * growth ** steps(from);
  let guess = 0;
  if (first > 0 && b > 0) {
    guess =
      growth === 1 ? b / first : growth > 1 ? Math.log(1 + (b * (growth - 1)) / first) / Math.log(growth) : 0;
  }
  return levelsAffordable(b, (k) => geometricSum(base, growth, from, k), Number.isFinite(guess) ? guess : 0);
}

/** Levels affordable with `budget` on a linear price curve starting at step `from`. */
export function linearLevelsAffordable(budget: number, base: number, perStep: number, from: number): number {
  const b = total(budget);
  const first = base + perStep * steps(from);
  let guess = 0;
  if (first > 0 && b > 0) {
    // Solve k * first + perStep * k * (k - 1) / 2 = budget for k.
    const a = 2 * first - perStep;
    guess = perStep > 0 ? (-a + Math.sqrt(a * a + 8 * perStep * b)) / (2 * perStep) : b / first;
  }
  return levelsAffordable(b, (k) => linearSum(base, perStep, from, k), Number.isFinite(guess) ? guess : 0);
}
