/**
 * Pure simulation enemy roaming behaviors.
 *
 * Implements:
 * - `fixed_post`: tactical anchor guarding with scan sweeps, <= 6 m leash, and smooth return-to-post.
 * - `small_corridor`: 2-4 waypoint patrol spanning 6-14 m with fluid heading turns and endpoint dwell.
 * - `room_pack`: loose territorial pack spacing with instant shared squad aggro propagation.
 *
 * Where enemies stand is decided by `level/placement.ts`; nothing here moves a pack out of its room.
 *
 * Zero Three.js, zero DOM, zero wall-clock time, zero ambient RNG.
 *
 * The parts are in `enemyRoaming/`; this file keeps the import path and the exports.
 */

export { type CorridorValidationResult, validateCorridorWaypoints } from './enemyRoaming/corridorRoute';
export {
  createFixedPostState,
  type FixedPostConfig,
  type FixedPostState,
  type FixedPostStepInput,
  type FixedPostStepResult,
  stepFixedPost,
} from './enemyRoaming/fixedPost';
export {
  createRoomPackMemberState,
  propagatePackAggro,
  type RoomPackMemberConfig,
  type RoomPackMemberState,
  type RoomPackStepInput,
  stepRoomPack,
} from './enemyRoaming/roomPack';
export {
  advanceCorridorPatrol,
  createSmallCorridorState,
  type SmallCorridorConfig,
  type SmallCorridorState,
  type SmallCorridorStepResult,
  stepSmallCorridor,
} from './enemyRoaming/smallCorridor';
export { ROAMING_STEP_S, ROAMING_TUNING } from './enemyRoaming/tuning.data';
export type { PatrolMode, Vec2XZ } from './enemyRoaming/types';
