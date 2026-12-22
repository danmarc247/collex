/**
 * Dr. Maren Solis's Outpost-04 Calibration Bench Chassis Profile respec HUD panel
 * (`src/game/hud/stations/calibrationBench.ts`).
 *
 * Swiss-brutalist accessible modal (`role="dialog"`) displaying all 3 Chassis Profiles
 * (`Vanguard Breacher`, `Arc Technician`, `Optic Marksman`), their current-level bonuses,
 * Lv 16+ endgame keystone preview, reconfiguration cost badge (`FREE (<= LV 10)` up to
 * Unit Level 10, then `40 + (unitLevel - 10) * 15` Scrip above Level 10), disabled state
 * when Scrip is insufficient or the selected profile is already active, and an
 * `APPLY RECONFIGURATION` button that syncs `rosterStorage.ts` and invokes callbacks.
 *
 * The parts are in `calibrationBench/`; this file keeps the import path and the exports.
 */

export {
  CALIBRATION_BASE_SCRIP_FEE,
  CALIBRATION_FREE_MAX_LEVEL,
  CALIBRATION_SCRIP_PER_LEVEL_ABOVE_10,
  type CalibrationRespecCost,
  computeCalibrationRespecCost,
} from './calibrationBench/cost';
export { createCalibrationBenchPanel } from './calibrationBench/panel';
export { CALIBRATION_BENCH_STYLE_TESTID } from './calibrationBench/styles';
export type {
  CalibrationBenchApplyPayload,
  CalibrationBenchCallbacks,
  CalibrationBenchPanel,
  CalibrationBenchPanelOptions,
  CalibrationBenchViewModel,
} from './calibrationBench/types';
