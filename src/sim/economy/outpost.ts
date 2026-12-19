/**
 * Outpost-04 Calibration Economy (`0..15` calibration pips), scrip validation,
 * and deterministic stat scaling per calibration pip.
 *
 * Pure TypeScript simulation logic: zero Three.js, zero DOM, zero non-deterministic RNG, zero wall clock.
 */

import { linear, polynomial, rounded } from '../curves';
import { findOwned } from '../items/inventory';
import { recomputeValue } from '../items/stats';
import {
  CALIBRATED_STATS,
  CALIBRATION_BONUS,
  clampLevel,
  MAX_CALIBRATION,
  TIER_SCRAP,
} from '../items/tuning';
import {
  type Currencies,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  STAT_KEYS,
  type StatKey,
  type Stats,
  type Tier,
} from '../items/types';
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

/** Total Outpost-04 scrip cost to calibrate from `fromPip` to `toPip` (both in `0..15`). */
export function outpostCalibrationRangeScripCost(
  fromPip: number,
  toPip: number,
  level: number,
  tier: Tier = 1,
): number {
  if (!isValidCalibrationPip(fromPip) || !isValidCalibrationPip(toPip) || toPip <= fromPip) {
    return 0;
  }
  let total = 0;
  for (let pip = fromPip; pip < toPip; pip++) {
    total += outpostCalibrationPipScripCost(pip, level, tier);
  }
  return total;
}

export interface OutpostCalibrationScheduleEntry {
  readonly fromPip: number;
  readonly toPip: number;
  readonly scripCost: number;
  readonly cumulativeScripCost: number;
  readonly statMultiplier: number;
}

/** Full deterministic Outpost-04 calibration schedule across all 15 upgrade steps (`0..14 -> 1..15`). */
export function outpostCalibrationSchedule(
  level: number,
  tier: Tier = 1,
): readonly OutpostCalibrationScheduleEntry[] {
  const schedule: OutpostCalibrationScheduleEntry[] = [];
  let cumulative = 0;
  for (let pip = 0; pip < OUTPOST04_MAX_CALIBRATION; pip++) {
    const scripCost = outpostCalibrationPipScripCost(pip, level, tier);
    cumulative += scripCost;
    schedule.push({
      fromPip: pip,
      toPip: pip + 1,
      scripCost,
      cumulativeScripCost: cumulative,
      statMultiplier: calibrationStatMultiplier(pip + 1),
    });
  }
  return schedule;
}

export type ScripValidationResult =
  | { readonly ok: true; readonly scrip: number }
  | { readonly ok: false; readonly reason: 'invalid_scrip' | 'negative_scrip' };

/** Validates that a scrip balance is a finite non-negative integer/number. */
export function validateScripBalance(scrip: number): ScripValidationResult {
  if (typeof scrip !== 'number' || !Number.isFinite(scrip)) {
    return { ok: false, reason: 'invalid_scrip' };
  }
  if (scrip < 0) {
    return { ok: false, reason: 'negative_scrip' };
  }
  return { ok: true, scrip };
}

export type CalibrationDenialReason =
  | 'not_found'
  | 'not_calibratable'
  | 'invalid_pip_count'
  | 'invalid_item_calibration'
  | 'max_calibration'
  | 'invalid_scrip'
  | 'negative_scrip'
  | 'insufficient_scrip';

export interface OutpostCalibrationCheck {
  readonly ok: boolean;
  readonly reason?: CalibrationDenialReason;
  readonly currentCalibration: number;
  readonly targetCalibration: number;
  readonly totalScripCost: number;
  readonly shortfall: number;
}

/** Checks whether `currencies.scrip` can validly calibrate `item` by `pips` (default `1`). */
export function canAffordOutpostCalibration(
  currencies: Pick<Currencies, 'scrip'>,
  item: Item,
  pips = 1,
): OutpostCalibrationCheck {
  if (!isCalibratableItem(item)) {
    return {
      ok: false,
      reason: 'not_calibratable',
      currentCalibration: item.calibration,
      targetCalibration: item.calibration,
      totalScripCost: 0,
      shortfall: 0,
    };
  }
  if (!isValidCalibrationPip(item.calibration)) {
    return {
      ok: false,
      reason: 'invalid_item_calibration',
      currentCalibration: item.calibration,
      targetCalibration: item.calibration,
      totalScripCost: 0,
      shortfall: 0,
    };
  }
  if (!Number.isInteger(pips) || pips < 1) {
    return {
      ok: false,
      reason: 'invalid_pip_count',
      currentCalibration: item.calibration,
      targetCalibration: item.calibration,
      totalScripCost: 0,
      shortfall: 0,
    };
  }
  if (item.calibration >= OUTPOST04_MAX_CALIBRATION || item.calibration + pips > OUTPOST04_MAX_CALIBRATION) {
    return {
      ok: false,
      reason: 'max_calibration',
      currentCalibration: item.calibration,
      targetCalibration: Math.min(OUTPOST04_MAX_CALIBRATION, item.calibration + pips),
      totalScripCost: 0,
      shortfall: 0,
    };
  }

  const scripCheck = validateScripBalance(currencies.scrip);
  const targetCalibration = item.calibration + pips;
  const totalScripCost = outpostCalibrationRangeScripCost(
    item.calibration,
    targetCalibration,
    item.level,
    item.tier,
  );
  if (!scripCheck.ok) {
    return {
      ok: false,
      reason: scripCheck.reason,
      currentCalibration: item.calibration,
      targetCalibration,
      totalScripCost,
      shortfall: totalScripCost,
    };
  }
  if (scripCheck.scrip < totalScripCost) {
    return {
      ok: false,
      reason: 'insufficient_scrip',
      currentCalibration: item.calibration,
      targetCalibration,
      totalScripCost,
      shortfall: totalScripCost - scripCheck.scrip,
    };
  }

  return {
    ok: true,
    currentCalibration: item.calibration,
    targetCalibration,
    totalScripCost,
    shortfall: 0,
  };
}

export interface OutpostCalibrationPreview {
  readonly currentCalibration: number;
  readonly targetCalibration: number;
  readonly scripCost: number;
  readonly beforeMultiplier: number;
  readonly afterMultiplier: number;
  readonly beforeStats: Stats;
  readonly afterStats: Stats;
  readonly statDeltas: Stats;
}

/** Previews deterministic stat changes and scrip cost for calibrating `item` by `pips`. */
export function previewOutpostCalibration(item: Item, pips = 1): OutpostCalibrationPreview {
  const fromPip = isValidCalibrationPip(item.calibration) ? item.calibration : 0;
  const validPips = Number.isInteger(pips) && pips >= 1 ? pips : 0;
  const toPip = Math.min(OUTPOST04_MAX_CALIBRATION, fromPip + validPips);
  const beforeStats = scaleStatsForCalibration(item.stats, fromPip);
  const afterStats = scaleStatsForCalibration(item.stats, toPip);
  const statDeltas: Stats = {};
  for (const key of STAT_KEYS) {
    const b = beforeStats[key];
    const a = afterStats[key];
    if (a !== undefined && b !== undefined && a !== b) {
      statDeltas[key] = Math.round((a - b) * 10_000) / 10_000;
    }
  }
  return {
    currentCalibration: fromPip,
    targetCalibration: toPip,
    scripCost: outpostCalibrationRangeScripCost(fromPip, toPip, item.level, item.tier),
    beforeMultiplier: calibrationStatMultiplier(fromPip),
    afterMultiplier: calibrationStatMultiplier(toPip),
    beforeStats,
    afterStats,
    statDeltas,
  };
}

export interface OutpostCalibrateResult {
  readonly ok: boolean;
  readonly reason?: CalibrationDenialReason;
  readonly itemId: number;
  readonly previousCalibration: number;
  readonly newCalibration: number;
  readonly scripSpent: number;
  readonly remainingScrip: number;
  readonly multiplier: number;
  readonly scaledStats: Stats;
}

/**
 * Performs Outpost-04 scrip calibration on an owned item (`equipped` or `items`),
 * validating scrip balance and `0..15` bounds before mutating inventory state.
 */
export function calibrateItemAtOutpost(
  inv: InventoryState,
  itemId: number,
  pips = 1,
): OutpostCalibrateResult {
  const item = findOwned(inv, itemId);
  const safeRemaining = Number.isFinite(inv.currencies.scrip) ? inv.currencies.scrip : 0;
  if (!item) {
    return {
      ok: false,
      reason: 'not_found',
      itemId,
      previousCalibration: 0,
      newCalibration: 0,
      scripSpent: 0,
      remainingScrip: safeRemaining,
      multiplier: 1,
      scaledStats: {},
    };
  }

  const check = canAffordOutpostCalibration(inv.currencies, item, pips);
  if (!check.ok) {
    return {
      ok: false,
      reason: check.reason,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      scripSpent: 0,
      remainingScrip: safeRemaining,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }

  const previousCalibration = item.calibration;
  inv.currencies.scrip -= check.totalScripCost;
  item.calibration = check.targetCalibration;
  recomputeValue(item);

  return {
    ok: true,
    itemId,
    previousCalibration,
    newCalibration: item.calibration,
    scripSpent: check.totalScripCost,
    remainingScrip: inv.currencies.scrip,
    multiplier: calibrationStatMultiplier(item.calibration),
    scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
  };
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
  const sellScrip = Math.max(1, item.value);
  const buyScrip = Math.max(1, Math.ceil(sellScrip * BUY_MARKUP));
  const level = Math.max(1, item.level);
  const scrapTape = Math.max(1, rounded(linear(1, 0.75, level) * TIER_SCRAP[item.tier]) + item.calibration);
  return { sellScrip, buyScrip, scrapTape };
}

/** Returns calibrated stat keys scaled per pip for inspection. */
export function getCalibratedStatKeys(): readonly StatKey[] {
  return CALIBRATED_STATS;
}
