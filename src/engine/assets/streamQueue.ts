export const DEFAULT_REVEAL_DURATION_MS = 220;

/**
 * Advances a normalized dither/opacity reveal factor monotonically from 0 to 1
 * over `durationMs`, or snaps immediately to 1 when `reducedMotion` is enabled.
 */
export function stepDitherReveal(
  currentReveal: number,
  dtMs: number,
  reducedMotion: boolean,
  durationMs = DEFAULT_REVEAL_DURATION_MS,
): number {
  if (reducedMotion) return 1;

  const base = Number.isFinite(currentReveal) ? Math.min(1, Math.max(0, currentReveal)) : 0;
  if (!Number.isFinite(dtMs) || dtMs <= 0) return base;

  const safeDuration = Number.isNaN(durationMs) ? DEFAULT_REVEAL_DURATION_MS : durationMs;
  if (safeDuration <= 0) return 1;

  return Math.min(1, base + dtMs / safeDuration);
}
