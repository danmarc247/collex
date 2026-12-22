/** Safe inputs for the sync functions. */

import { SECTOR_01_WING_COUNT } from './outpost1.data';

export function clampWingsCleared(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(SECTOR_01_WING_COUNT, Math.floor(value)));
}

export function sanitizeDt(dtS: number): number {
  if (!Number.isFinite(dtS) || dtS <= 0) return 0;
  return Math.min(dtS, 0.25);
}
