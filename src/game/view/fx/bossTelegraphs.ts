/**
 * WebGPU-native End Boss Telegraph & Choreography FX Renderer (`ref-66`).
 *
 * Renders reusable, toggleable 3D telegraph primitives for all 4 End Boss choreography patterns
 * (`cleave_sweep`, `halo_charge`, `piercing_lance`, `ground_fissure`) using `createAnimatedMeshLine`
 * (`Line2NodeMaterial`, zero GLSL, zero per-frame allocations in `update(time)`).
 *
 * The parts are in `bossTelegraphs/`; this file keeps the import path and the exports.
 */

export { createBossTelegraphPool } from './bossTelegraphs/floor/pool';
export {
  type BossTelegraphPool,
  FLOOR_TELEGRAPH_MIN_WINDUP_STEPS,
  FLOOR_TELEGRAPH_PALETTE,
  FLOOR_TELEGRAPH_SEGMENTS,
  type FloorHazardInput,
  type FloorTelegraphInput,
  type FloorTelegraphKind,
  POOL_SIZE,
} from './bossTelegraphs/floor/types';
export { createBossTelegraphRenderer } from './bossTelegraphs/patterns/renderer';
export { BOSS_TELEGRAPH_PATTERNS, BOSS_TELEGRAPH_STYLE } from './bossTelegraphs/patterns/style.data';
export type {
  BossTelegraphActivateOptions,
  BossTelegraphRenderer,
  BossTelegraphRendererOptions,
} from './bossTelegraphs/patterns/types';
export { createPhaseShiftShockwaveRenderer } from './bossTelegraphs/phaseShift/renderer';
export {
  PHASE_SHIFT_DEFAULT_TICKS,
  PHASE_SHIFT_RING_POOL_SIZE,
  PHASE_SHIFT_RING_SEGMENTS,
  SECTOR1_PHASE_SHIFT_RING_STYLES,
  SECTOR2_PHASE_SHIFT_RING_STYLES,
  type Sector1PhaseShiftRingStyle,
} from './bossTelegraphs/phaseShift/styles.data';
export type {
  PhaseShiftRingInput,
  PhaseShiftShockwaveRenderer,
  PhaseShiftShockwaveRendererOptions,
} from './bossTelegraphs/phaseShift/types';
export {
  resolveSector2CapstonePattern,
  SECTOR2_CAPSTONE_TELEGRAPH_PATTERNS,
  type Sector2CapstoneTelegraphPatternId,
} from './bossTelegraphs/sector2/patterns';
export { createSector2BossTelegraphRenderer } from './bossTelegraphs/sector2/renderer';
export type {
  Sector2BossTelegraphRenderer,
  Sector2BossTelegraphRendererOptions,
  Sector2CapstoneTelegraphActivateOptions,
} from './bossTelegraphs/sector2/types';
