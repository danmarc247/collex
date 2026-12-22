import { freezeReturns } from '../../items/resale';
/** Calibrating an item at an outpost: allowed pips, cost and result. */

import { rounded } from '../../curves';
import {
  findOwned,
  type InventoryState,
  type Item,
  MAX_CALIBRATION,
  recomputeValue,
  type Tier,
} from '../../items';
import { isItemLockedForCrafting } from '../../items/craftingParadox';
import { calibrateCost } from '../calibrateCost';
import {
  calibrationStatMultiplier,
  isCalibratableItem,
  isValidCalibrationPip,
  outpostCalibrationPipScripCost,
  scaleStatsForCalibration,
} from '../outpost';
import { CALIBRATION_TIER_SPECS } from './calibration.data';
import { canAffordServiceCost, spendServiceCost } from './currency';
import {
  type CalibrationTier,
  type CurrencyCost,
  OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP,
  type OutpostServiceHubId,
} from './ids';
import type { OutpostServicesState } from './schemas';
import { OUTPOST_SERVICE_CATALOG } from './services.data';
import { awardOutpostStanding, isOutpostUnlocked } from './standing';

/** Returns the CalibrationTier (`1..4`) required for a given target pip (`1..15`). */
export function calibrationTierForPip(targetPip: number): CalibrationTier {
  if (targetPip <= 5) return 1;
  if (targetPip <= 9) return 2;
  if (targetPip <= 12) return 3;
  return 4;
}

/** Returns the maximum Calibration Tier (`1..4`, or `0` if locked) available at `hubId`. */
export function getUnlockedCalibrationTier(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
): CalibrationTier | 0 {
  if (!isOutpostUnlocked(state, hubId)) return 0;
  return OUTPOST_SERVICE_CATALOG[hubId].calibrationTier;
}

/** Returns the maximum calibration pip (`5`, `9`, `15`, or `0` if locked) allowed at `hubId`. */
export function getOutpostMaxCalibrationPip(state: OutpostServicesState, hubId: OutpostServiceHubId): number {
  const tier = getUnlockedCalibrationTier(state, hubId);
  if (tier === 0) return 0;
  return CALIBRATION_TIER_SPECS[tier].maxPip;
}

export interface OutpostCalibrationCostBreakdown extends CurrencyCost {
  readonly hubId: OutpostServiceHubId;
  readonly calibrationTier: CalibrationTier;
  readonly fromPip: number;
  readonly toPip: number;
}

/**
 * Computes deterministic `scrip`, `tape`, and `redactions` costs to calibrate an item from
 * `currentPip` by `pips` steps at `hubId`.
 */
export function calculateOutpostServiceCalibrationCost(
  hubId: OutpostServiceHubId,
  currentPip: number,
  pips: number,
  level: number,
  itemTier: Tier,
): OutpostCalibrationCostBreakdown {
  const spec = OUTPOST_SERVICE_CATALOG[hubId];
  const tierSpec = CALIBRATION_TIER_SPECS[spec.calibrationTier];
  if (
    !isValidCalibrationPip(currentPip) ||
    !Number.isInteger(pips) ||
    pips < 1 ||
    currentPip + pips > MAX_CALIBRATION
  ) {
    return {
      hubId,
      calibrationTier: spec.calibrationTier,
      fromPip: currentPip,
      toPip: currentPip,
      scrip: 0,
      tape: 0,
      redactions: 0,
    };
  }

  let scrip = 0;
  let tape = 0;
  let redactions = 0;
  const toPip = currentPip + pips;

  for (let pip = currentPip; pip < toPip; pip++) {
    if (hubId === 'hub_bleach') {
      tape += calibrateCost({ level, calibration: pip });
      continue;
    }
    const nextPip = pip + 1;
    const pipTier = calibrationTierForPip(nextPip);
    const baseScrip = outpostCalibrationPipScripCost(pip, level, itemTier);
    scrip += Math.max(1, rounded(baseScrip * tierSpec.scripMultiplier));
    tape += pipTier;
    if (pipTier === 3) redactions += 1;
    else if (pipTier === 4) redactions += 2;
  }

  return {
    hubId,
    calibrationTier: calibrationTierForPip(toPip),
    fromPip: currentPip,
    toPip,
    scrip,
    tape,
    redactions,
  };
}

export type OutpostCalibrationFailureReason =
  | 'outpost_locked'
  | 'not_found'
  | 'item_locked'
  | 'not_calibratable'
  | 'invalid_pip_count'
  | 'exceeds_hub_calibration_tier'
  | 'max_calibration'
  | 'insufficient_currencies';

export interface OutpostServiceCalibrationResult {
  readonly ok: boolean;
  readonly reason?: OutpostCalibrationFailureReason;
  readonly hubId: OutpostServiceHubId;
  readonly calibrationTier: CalibrationTier | 0;
  readonly itemId: number;
  readonly previousCalibration: number;
  readonly newCalibration: number;
  readonly cost: CurrencyCost;
  readonly multiplier: number;
  readonly scaledStats: Item['stats'];
}

/**
 * Calibrates an owned gear/weapon item at an unlocked Outpost II–V service station,
 * enforcing that outpost's Calibration Tier ceiling (`5 / 9 / 15 / 15`), item lock guard,
 * and `scrip / tape / redactions` balances.
 */
export function calibrateAtOutpostService(
  state: OutpostServicesState,
  inv: InventoryState,
  hubId: OutpostServiceHubId,
  itemId: number,
  pips = 1,
): OutpostServiceCalibrationResult {
  const zeroCost: CurrencyCost = { scrip: 0, tape: 0, redactions: 0 };
  const unlockedTier = getUnlockedCalibrationTier(state, hubId);
  if (unlockedTier === 0) {
    return {
      ok: false,
      reason: 'outpost_locked',
      hubId,
      calibrationTier: 0,
      itemId,
      previousCalibration: 0,
      newCalibration: 0,
      cost: zeroCost,
      multiplier: 1,
      scaledStats: {},
    };
  }

  const item = findOwned(inv, itemId);
  if (!item) {
    return {
      ok: false,
      reason: 'not_found',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: 0,
      newCalibration: 0,
      cost: zeroCost,
      multiplier: 1,
      scaledStats: {},
    };
  }
  if (isItemLockedForCrafting(item)) {
    return {
      ok: false,
      reason: 'item_locked',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }
  if (!isCalibratableItem(item)) {
    return {
      ok: false,
      reason: 'not_calibratable',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: 1,
      scaledStats: {},
    };
  }
  if (!Number.isInteger(pips) || pips < 1 || !isValidCalibrationPip(item.calibration)) {
    return {
      ok: false,
      reason: 'invalid_pip_count',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }
  if (item.calibration >= MAX_CALIBRATION || item.calibration + pips > MAX_CALIBRATION) {
    return {
      ok: false,
      reason: 'max_calibration',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }

  const maxPip = CALIBRATION_TIER_SPECS[unlockedTier].maxPip;
  if (item.calibration + pips > maxPip) {
    return {
      ok: false,
      reason: 'exceeds_hub_calibration_tier',
      hubId,
      calibrationTier: unlockedTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost: zeroCost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }

  const breakdown = calculateOutpostServiceCalibrationCost(
    hubId,
    item.calibration,
    pips,
    item.level,
    item.tier,
  );
  const cost: CurrencyCost = {
    scrip: breakdown.scrip,
    tape: breakdown.tape,
    redactions: breakdown.redactions,
  };
  if (!canAffordServiceCost(inv.currencies, cost)) {
    return {
      ok: false,
      reason: 'insufficient_currencies',
      hubId,
      calibrationTier: breakdown.calibrationTier,
      itemId,
      previousCalibration: item.calibration,
      newCalibration: item.calibration,
      cost,
      multiplier: calibrationStatMultiplier(item.calibration),
      scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
    };
  }

  const previousCalibration = item.calibration;
  spendServiceCost(inv.currencies, cost);
  freezeReturns(item);
  item.calibration = breakdown.toPip;
  recomputeValue(item);
  awardOutpostStanding(state, hubId, pips * OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP, 'craft');

  return {
    ok: true,
    hubId,
    calibrationTier: breakdown.calibrationTier,
    itemId,
    previousCalibration,
    newCalibration: item.calibration,
    cost,
    multiplier: calibrationStatMultiplier(item.calibration),
    scaledStats: scaleStatsForCalibration(item.stats, item.calibration),
  };
}
