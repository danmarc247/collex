/** XP ring and level label. */

import { MAX_LEVEL } from '../../../../sim/items';

export interface XpProgress {
  /** 0..1 fill of the ring. */
  frac: number;
  /** Whole percent, rounded down. */
  pct: number;
  atCap: boolean;
}

export function xpProgress(level: number, xp: number, xpNext: number): XpProgress {
  if (level >= MAX_LEVEL) return { frac: 1, pct: 100, atCap: true };
  const frac = xpNext > 0 ? Math.max(0, Math.min(1, xp / xpNext)) : 0;
  return { frac, pct: Math.floor(frac * 100), atCap: false };
}

/** Two-digit zero-padded level label, e.g. "LV 03". */
export function levelLabel(level: number): string {
  return `LV ${String(Math.max(1, Math.floor(level))).padStart(2, '0')}`;
}
