/** Counts flashes by the rule of the photosensitive-safety spec. */

/**
 * Ticks at which a series completes an opposite brightness change of at least 10 % whose darker end is
 * below 80 %. Two of them make one flash. Full brightness is 1.
 */
export function transitions(levels: readonly number[]): number[] {
  const out: number[] = [];
  let low = levels[0] ?? 0;
  let high = low;
  let direction = 0;
  levels.forEach((v, t) => {
    low = Math.min(low, v);
    high = Math.max(high, v);
    if (direction >= 0 && high - v >= 0.1 && v < 0.8) {
      out.push(t);
      direction = -1;
      low = v;
      high = v;
    } else if (direction <= 0 && v - low >= 0.1 && low < 0.8) {
      out.push(t);
      direction = 1;
      low = v;
      high = v;
    } else if (direction > 0) low = v;
    else if (direction < 0) high = v;
  });
  return out;
}

/** Most flashes of a series, one value per tick, within any 60 ticks. */
export function mostFlashes(levels: readonly number[]): number {
  const at = transitions(levels);
  let most = 0;
  for (let i = 0, from = 0; i < at.length; i++) {
    while ((at[i] as number) - (at[from] as number) > 60) from++;
    most = Math.max(most, i - from + 1);
  }
  return most / 2;
}
