/** What it costs to change the chassis profile. */

import { normalizeCharacterLevel } from '../../../../sim/systems/chassisProfiles';

export const CALIBRATION_FREE_MAX_LEVEL = 10;
export const CALIBRATION_BASE_SCRIP_FEE = 40;
export const CALIBRATION_SCRIP_PER_LEVEL_ABOVE_10 = 15;

export interface CalibrationRespecCost {
  readonly unitLevel: number;
  readonly scrip: number;
  readonly free: boolean;
  readonly badgeText: string;
}

/**
 * Computes the Dr. Maren Solis Calibration Bench reconfiguration cost.
 * Locked rule: FREE up to Unit Level 10, then `40 + (unitLevel - 10) * 15` Scrip above Level 10.
 */
export function computeCalibrationRespecCost(unitLevel: number): CalibrationRespecCost {
  const normalizedLevel = normalizeCharacterLevel(unitLevel);
  if (normalizedLevel <= CALIBRATION_FREE_MAX_LEVEL) {
    return {
      unitLevel: normalizedLevel,
      scrip: 0,
      free: true,
      badgeText: `FREE (<= LV ${CALIBRATION_FREE_MAX_LEVEL})`,
    };
  }
  const scrip =
    CALIBRATION_BASE_SCRIP_FEE +
    (normalizedLevel - CALIBRATION_FREE_MAX_LEVEL) * CALIBRATION_SCRIP_PER_LEVEL_ABOVE_10;
  return {
    unitLevel: normalizedLevel,
    scrip,
    free: false,
    badgeText: `${scrip} SCRIP`,
  };
}
