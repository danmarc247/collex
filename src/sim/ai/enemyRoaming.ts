/**
 * Pure simulation enemy roaming behaviors, entry-zone density caps, and rare-spawn restrictions.
 *
 * Implements:
 * - `fixed_post`: tactical anchor guarding with scan sweeps, <= 6 m leash, and smooth return-to-post.
 * - `small_corridor`: 2-4 waypoint patrol spanning 6-14 m with fluid heading turns and endpoint dwell.
 * - `room_pack`: loose territorial pack spacing with instant shared squad aggro propagation.
 * - `whole_map`: sector-wide waypoint navigation avoiding entry congestion and roamer clustering.
 * - Entry-zone safety caps: >= 10 m safe buffer (0 enemies) and <= 2 common scouts in perimeter.
 * - Deterministic `rareSpawnPolicy` enforcement across entry zones, hubs, and forbidden maps/zones.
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
  createSmallCorridorState,
  type SmallCorridorConfig,
  type SmallCorridorState,
  type SmallCorridorStepResult,
  stepSmallCorridor,
} from './enemyRoaming/smallCorridor';
export {
  isCommonScoutCandidate,
  isRareOrEliteCandidate,
  resolveRareSpawnPolicy,
  validateAndEnforceSpawns,
} from './enemyRoaming/spawnRules';
export type {
  RejectedSpawnRecord,
  SpawnCandidate,
  SpawnEnforcementOptions,
  SpawnEvaluationResult,
  SpawnValidationStats,
  SpawnViolationReason,
  SubstitutedSpawnRecord,
  ZoneKind,
  ZoneSpawnMetadata,
} from './enemyRoaming/spawnTypes';
export { COMMON_SCOUT_KINDS, ROAMING_STEP_S, ROAMING_TUNING } from './enemyRoaming/tuning.data';
export type {
  EnemyRarity,
  PatrolMode,
  RareSpawnPolicy,
  RoamingBehavior,
  RoamingPhase,
  Vec2XZ,
} from './enemyRoaming/types';
export {
  createWholeMapRoamerState,
  filterSafeGlobalWaypoints,
  pickNextWholeMapWaypoint,
  stepWholeMapRoamers,
  type WholeMapOptions,
  type WholeMapRoamerConfig,
  type WholeMapRoamerState,
  type WholeMapWaypoint,
} from './enemyRoaming/wholeMap';
