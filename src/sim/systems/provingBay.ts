/**
 * Pure headless Ballistics & Calibration Proving Bay (`src/sim/systems/provingBay.ts`).
 *
 * Pure headless deterministic simulation (no renderer, DOM, wall clock, or ambient RNG)
 * fixed-step (`1/60 s`) simulation for Outpost-04 (`projection_sanctuary`):
 *  - 3 selectable target configurations: `single_standin`, `three_pack_cluster`, `armored_elite`.
 *  - Auto-reset dummy HP, shield, and ailment stacks after `180` idle steps (`3 s` at 60 Hz)
 *    or instantly via console `resetProvingBay()` / `selectProvingMode()`.
 *  - Live combat telemetry tracker: rolling 5-second (`300`-step) DPS interval, peak crit,
 *    total hits, and active ailment buildup / procs.
 *  - Zero-penalty bay flags: no stimpack consumption, no death or scrip loss inside the
 *    bay (restoring full HP at the bay entrance on fatal load), and rapid energy restoration
 *    upon stepping out of the bay.
 *
 * The parts are in `provingBay/`; this file keeps the import path and the exports.
 */

export {
  createProvingBay,
  isInsideProvingBay,
  resetProvingBay,
  selectProvingMode,
  setProvingMode,
} from './provingBay/bay';
export { damageProvingTarget } from './provingBay/hits';
export { resolveProvingBayCenter } from './provingBay/location';
export {
  PROVING_AILMENTS,
  PROVING_BAY_CONSTANTS,
  PROVING_MODE_SPECS,
  PROVING_MODES,
  type ProvingAilment,
  type ProvingMode,
  type ProvingTargetSpec,
  type ProvingVec2,
} from './provingBay/modes.data';
export { applyPlayerDamageInBay, tryUseStimInBay } from './provingBay/playerSafety';
export { snapshotProvingBay } from './provingBay/snapshot';
export { stepProvingBay } from './provingBay/stepBay';
export { getProvingTelemetry } from './provingBay/telemetry';
export type {
  ProvingBayBounds,
  ProvingBayEvent,
  ProvingBayOptions,
  ProvingBaySafetyFlags,
  ProvingBaySnapshot,
  ProvingBayState,
  ProvingDamageSample,
  ProvingHitInput,
  ProvingHitResult,
  ProvingPlayerDamageResult,
  ProvingPlayerInput,
  ProvingPlayerState,
  ProvingResetReason,
  ProvingSafetyReason,
  ProvingStepInput,
  ProvingStepResult,
  ProvingStimResult,
  ProvingTarget,
  ProvingTargetSnapshot,
  ProvingTelemetry,
} from './provingBay/types';
