/** Calibration tier and highest pip an outpost stands for. */

import { CALIBRATION_TIER_SPECS } from './calibration.data';
import type { CalibrationTier, OutpostServiceHubId } from './ids';
import type { OutpostServicesState } from './schemas';
import { OUTPOST_SERVICE_CATALOG } from './services.data';
import { isOutpostUnlocked } from './standing';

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
