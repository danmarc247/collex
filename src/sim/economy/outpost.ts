/**
 * Outpost-04 economy: the stat multiplier per calibration pip (`0..15`) and item prices.
 *
 * Pure TypeScript simulation logic: zero Three.js, zero DOM, zero non-deterministic RNG, zero wall clock.
 */

import { linear } from '../curves';
import { CALIBRATION_BONUS, ITEM_SLOTS, type Item, MAX_CALIBRATION } from '../items';
import { scrapValue } from '../items/resale';
import { BUY_MARKUP } from './tuning';

export const OUTPOST04_MIN_CALIBRATION = 0;
export const OUTPOST04_MAX_CALIBRATION = MAX_CALIBRATION;
export const OUTPOST04_CALIBRATION_BONUS_PER_PIP = CALIBRATION_BONUS;

/** Returns true if an item belongs to a calibratable gear/weapon slot (`weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`). */
export function isCalibratableItem(item: Pick<Item, 'kind'>): boolean {
  return (ITEM_SLOTS as readonly string[]).includes(item.kind);
}

/**
 * Deterministic stat multiplier for calibration level `pip` (`0..15`):
 * `1.00` at pip `0`, `+6%` (`+0.06`) per pip up to `1.90` at pip `15`.
 */
export function calibrationStatMultiplier(pip: number): number {
  const clamped = Number.isFinite(pip)
    ? Math.max(OUTPOST04_MIN_CALIBRATION, Math.min(OUTPOST04_MAX_CALIBRATION, Math.floor(pip)))
    : 0;
  return Math.round(linear(1, OUTPOST04_CALIBRATION_BONUS_PER_PIP, clamped) * 10_000) / 10_000;
}

/** Computes Outpost-04 vendor sell/buy scrip prices and scrap tape yield for an item. */
export function outpostItemEconomy(item: Item): {
  readonly sellScrip: number;
  readonly buyScrip: number;
  readonly scrapTape: number;
} {
  if (item.kind === 'prop') {
    return { sellScrip: 0, buyScrip: 1, scrapTape: 1 };
  }
  const sellScrip = item.value;
  const buyScrip = Math.max(1, Math.ceil(sellScrip * BUY_MARKUP));
  const scrapTape = scrapValue(item);
  return { sellScrip, buyScrip, scrapTape };
}
