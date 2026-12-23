/**
 * Outpost-04 Calibration Economy (`0..15` calibration pips): scrip price per pip,
 * and deterministic stat scaling per calibration pip.
 *
 * Pure TypeScript simulation logic: zero Three.js, zero DOM, zero non-deterministic RNG, zero wall clock.
 */

import { linear, polynomial, rounded } from '../curves';
import {
  CALIBRATED_STATS,
  CALIBRATION_BONUS,
  clampLevel,
  ITEM_SLOTS,
  type Item,
  MAX_CALIBRATION,
  STAT_KEYS,
  type Stats,
  type Tier,
} from '../items';
import { scrapValue } from '../items/resale';
import { BUY_MARKUP } from './tuning';

export const OUTPOST04_MIN_CALIBRATION = 0;
export const OUTPOST04_MAX_CALIBRATION = MAX_CALIBRATION;
export const OUTPOST04_CALIBRATION_BONUS_PER_PIP = CALIBRATION_BONUS;

/** Base Outpost-04 scrip cost at item level 1, pip 0 -> 1. */
export const OUTPOST04_SCRIP_BASE = 25;
/** Additional scrip cost per item level above 1 before pip/tier multipliers. */
export const OUTPOST04_SCRIP_PER_LEVEL = 8;
/** Linear calibration pip slope per pip (`0..14`). */
export const OUTPOST04_SCRIP_PIP_SLOPE = 0.25;
/** Quadratic calibration pip bend coefficient (`coef * pip^2`). */
export const OUTPOST04_SCRIP_PIP_POLY_COEF = 0.04;
export const OUTPOST04_SCRIP_PIP_POLY_EXP = 2;

export const OUTPOST04_TIER_COST_MULT: Readonly<Record<Tier, number>> = {
  1: 1.0,
  2: 1.35,
  3: 1.8,
  4: 2.4,
  5: 3.2,
  6: 4.5,
};

/** Returns true if an item belongs to a calibratable gear/weapon slot (`weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`). */
export function isCalibratableItem(item: Pick<Item, 'kind'>): boolean {
  return (ITEM_SLOTS as readonly string[]).includes(item.kind);
}

/** Returns true if `pip` is an integer within `[0, 15]`. */
export function isValidCalibrationPip(pip: number): boolean {
  return Number.isInteger(pip) && pip >= OUTPOST04_MIN_CALIBRATION && pip <= OUTPOST04_MAX_CALIBRATION;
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

/**
 * Deterministically scales an item's base stats by `pip` (`0..15`), multiplying
 * `damage`, `armor`, and `retention` by `calibrationStatMultiplier(pip)`.
 */
export function scaleStatsForCalibration(baseStats: Stats, pip: number, roundToInt = false): Stats {
  const mult = calibrationStatMultiplier(pip);
  const out: Stats = {};
  for (const key of STAT_KEYS) {
    const val = baseStats[key];
    if (val === undefined) continue;
    if (CALIBRATED_STATS.includes(key)) {
      const scaled = val * mult;
      out[key] = roundToInt ? Math.max(1, rounded(scaled)) : Math.round(scaled * 10_000) / 10_000;
    } else {
      out[key] = val;
    }
  }
  return out;
}

/**
 * Outpost-04 scrip cost to calibrate one pip from `currentPip` (`0..14`) to `currentPip + 1`.
 * Returns `0` when `currentPip` is invalid or already at max (`15`).
 */
export function outpostCalibrationPipScripCost(currentPip: number, level: number, tier: Tier = 1): number {
  if (
    !Number.isInteger(currentPip) ||
    currentPip < OUTPOST04_MIN_CALIBRATION ||
    currentPip >= OUTPOST04_MAX_CALIBRATION
  ) {
    return 0;
  }
  const lv = clampLevel(level);
  const levelBase = linear(OUTPOST04_SCRIP_BASE, OUTPOST04_SCRIP_PER_LEVEL, lv - 1);
  const pipMult = polynomial(
    1 + OUTPOST04_SCRIP_PIP_SLOPE * currentPip,
    OUTPOST04_SCRIP_PIP_POLY_COEF,
    OUTPOST04_SCRIP_PIP_POLY_EXP,
    currentPip,
  );
  return Math.max(1, rounded(levelBase * pipMult * OUTPOST04_TIER_COST_MULT[tier]));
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
