/**
 * Interactive Orbital 3D K-04 Rig Viewport Controller for the Character Sheet.
 *
 * Owns:
 * 1. Pure zero-allocation orbital camera state (`createRigOrbitState`) supporting pointer/touch
 *    drag, keyboard (`Arrow*` / `Q` / `E`), and gamepad right-stick input with `reducedMotion`.
 * 2. Dedicated lightweight preview `THREE.Scene` + `THREE.PerspectiveCamera` + K-04 couture
 *    silhouette mesh + 5-weapon mount (`weaponMounts.ts`) + live read-only ailment/calibration glow
 *    (`playerGlow.ts`), with strict pause-on-close (`setActive(false)` = zero frame ticks).
 *
 * Imports strictly from `three/webgpu` (never bare `three` or legacy renderers), supports
 * `?forceWebGL=1` parity in browsers, and runs safely headless in Node unit tests.
 *
 * The parts are in `rigViewport/`; this file keeps the import path and the exports.
 */

export { layOutGear } from './rigViewport/model';
export {
  createRigOrbitState,
  DEFAULT_ORBIT_DISTANCE,
  DEFAULT_ORBIT_PITCH,
  DEFAULT_ORBIT_YAW,
  type KeyOrbitInput,
  type KeyOrbitInputObj,
  MAX_ORBIT_PITCH,
  MIN_ORBIT_PITCH,
  ORBIT_CAMERA_TARGET_Y,
  type RigOrbitOptions,
  type RigOrbitState,
} from './rigViewport/orbit';
export { K04_COUTURE_PALETTE, RIG_PREVIEW_MAX_EMISSIVE } from './rigViewport/palette.data';
export type {
  RigViewport,
  RigViewportOptions,
  RigViewportRenderer,
  RigViewportSyncState,
  RigViewportTelemetry,
} from './rigViewport/types';
export { createRigViewport } from './rigViewport/viewport';
