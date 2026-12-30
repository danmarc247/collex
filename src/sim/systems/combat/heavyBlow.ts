/** When a hit on the player counts as critical. For picture and sound only: nothing here changes damage. */
export const HEAVY_BLOW = {
  /** Share of maximum health one hit takes. */
  share: 0.18,
  /** Falling below this share of maximum health counts with any hit. */
  brink: 0.25,
} as const;

/** `tick`: damage over time, which counts only when it takes the player below the brink. */
export function isHeavyBlow(before: number, after: number, max: number, tick = false): boolean {
  if (max <= 0 || after >= before) return false;
  if (before > max * HEAVY_BLOW.brink && after < max * HEAVY_BLOW.brink) return true;
  return !tick && before - after >= max * HEAVY_BLOW.share;
}
