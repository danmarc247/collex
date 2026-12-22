/** Distances, speeds and limits of enemy roaming. */

/** Fixed simulation step duration in seconds (60 Hz). */
export const ROAMING_STEP_S = 1 / 60;

export const ROAMING_TUNING = {
  fixedPostMaxLeashM: 6,
  fixedPostToleranceM: 0.25,
  fixedPostScanAmplitudeRad: 0.55,
  fixedPostScanRateRadPerSec: 1.4,
  smallCorridorMinWaypoints: 2,
  smallCorridorMaxWaypoints: 4,
  smallCorridorMinSpanM: 6,
  smallCorridorMaxSpanM: 14,
  smallCorridorDefaultDwellS: 1.0,
  smallCorridorArrivalRadiusM: 0.35,
  smallCorridorTurnRateRadPerSec: 6.5,
  roomPackDefaultSpacingM: 2.6,
  roomPackBoundaryPull: 1.2,
  wholeMapArrivalRadiusM: 0.5,
  entrySafeBufferM: 10,
  entryPerimeterRadiusM: 18,
  entryPerimeterMaxScouts: 2,
} as const;

export const COMMON_SCOUT_KINDS = ['runner', 'drone', 'standin'] as const;
