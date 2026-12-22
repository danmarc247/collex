/** Armor and shield from the calibration of worn gear. */

import { MAX_CALIBRATION } from '../tuning';
import { RIG_CALIBRATION_ARMOR_PER_LEVEL, RIG_CALIBRATION_SHIELD_PER_LEVEL } from './constants';

export interface RigCalibrationDefenseResult {
  readonly calibration: number;
  readonly bonusArmor: number;
  readonly bonusMaxShield: number;
  readonly totalArmor: number;
  readonly totalMaxShield: number;
}

/**
 * Computes fixed-step integer Rig Calibration defense bonuses for calibration level `0..15`.
 * Level 0 -> +0 armor / +0 shield; Level 15 -> +150 armor / +300 max shield.
 */
export function computeRigCalibrationDefense(
  calibration: number,
  baseArmor = 0,
  baseMaxShield = 0,
): RigCalibrationDefenseResult {
  const clamped = Number.isFinite(calibration)
    ? Math.max(0, Math.min(MAX_CALIBRATION, Math.floor(calibration)))
    : 0;
  const bonusArmor = clamped * RIG_CALIBRATION_ARMOR_PER_LEVEL;
  const bonusMaxShield = clamped * RIG_CALIBRATION_SHIELD_PER_LEVEL;
  return {
    calibration: clamped,
    bonusArmor,
    bonusMaxShield,
    totalArmor: Math.round(baseArmor) + bonusArmor,
    totalMaxShield: Math.round(baseMaxShield) + bonusMaxShield,
  };
}
