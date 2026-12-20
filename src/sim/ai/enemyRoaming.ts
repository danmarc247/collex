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
 */
import type { EnemyKind } from '../level/schema';
import type { Rng } from '../rng';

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

export interface Vec2XZ {
  readonly x: number;
  readonly z: number;
}

export type RoamingBehavior = 'fixed_post' | 'small_corridor' | 'room_pack' | 'whole_map';

export type RoamingPhase = 'idle_scan' | 'patrol' | 'dwell' | 'chase' | 'return_to_post' | 'aggro';

export type EnemyRarity = 'common' | 'rare' | 'elite' | 'boss';

export type RareSpawnPolicy = 'never' | 'standard' | 'elevated';

export type PatrolMode = 'ping_pong' | 'loop';

function distXZ(a: Vec2XZ, b: Vec2XZ): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function normalizeAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function rotateHeadingToward(current: number, target: number, maxDeltaRad: number): number {
  const diff = normalizeAngleRad(target - current);
  if (Math.abs(diff) <= maxDeltaRad) {
    return normalizeAngleRad(target);
  }
  return normalizeAngleRad(current + Math.sign(diff) * maxDeltaRad);
}

function moveToward(
  pos: Vec2XZ,
  target: Vec2XZ,
  speed: number,
  dt: number,
  slowdownRadiusM = 0,
): { position: Vec2XZ; velocity: Vec2XZ; desiredHeading: number | null; distance: number } {
  const dx = target.x - pos.x;
  const dz = target.z - pos.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= 1e-6) {
    return {
      position: pos,
      velocity: { x: 0, z: 0 },
      desiredHeading: null,
      distance: 0,
    };
  }
  const ux = dx / distance;
  const uz = dz / distance;
  const desiredHeading = Math.atan2(uz, ux);
  const rampScale = slowdownRadiusM > 0 ? clamp(distance / slowdownRadiusM, 0.25, 1) : 1;
  const stepSpeed = Math.min(speed * rampScale, distance / Math.max(dt, 1e-6));
  const vx = ux * stepSpeed;
  const vz = uz * stepSpeed;
  return {
    position: { x: pos.x + vx * dt, z: pos.z + vz * dt },
    velocity: { x: vx, z: vz },
    desiredHeading,
    distance,
  };
}

function integrateVelocity(pos: Vec2XZ, vel: Vec2XZ, dt: number): Vec2XZ {
  return { x: pos.x + vel.x * dt, z: pos.z + vel.z * dt };
}

function clampVectorLength(vx: number, vz: number, maxLen: number): Vec2XZ {
  const len = Math.hypot(vx, vz);
  if (len <= maxLen || len <= 1e-6) {
    return { x: vx, z: vz };
  }
  const scale = maxLen / len;
  return { x: vx * scale, z: vz * scale };
}

// ============================================================================
// 1. fixed_post Roaming Behavior
// ============================================================================

export interface FixedPostConfig {
  readonly anchor: Vec2XZ;
  readonly position?: Vec2XZ;
  readonly baseHeading?: number;
  readonly leashRadiusM?: number;
  readonly aggroRadiusM?: number;
  readonly moveSpeed?: number;
  readonly returnSpeed?: number;
  readonly turnRateRadPerSec?: number;
  readonly postToleranceM?: number;
  readonly scanAmplitudeRad?: number;
  readonly scanRateRadPerSec?: number;
}

export interface FixedPostState {
  readonly behavior: 'fixed_post';
  readonly phase: 'idle_scan' | 'chase' | 'return_to_post';
  readonly anchor: Vec2XZ;
  readonly position: Vec2XZ;
  readonly velocity: Vec2XZ;
  readonly baseHeading: number;
  readonly heading: number;
  readonly scanPhase: number;
  readonly leashRadiusM: number;
  readonly aggroRadiusM: number;
  readonly moveSpeed: number;
  readonly returnSpeed: number;
  readonly turnRateRadPerSec: number;
  readonly postToleranceM: number;
  readonly scanAmplitudeRad: number;
  readonly scanRateRadPerSec: number;
  readonly disengaged: boolean;
}

export interface FixedPostStepInput {
  readonly target: Vec2XZ | null;
  readonly targetDetected?: boolean;
}

export interface FixedPostStepResult {
  readonly state: FixedPostState;
  readonly wishVelocity: Vec2XZ;
  readonly heading: number;
  readonly distanceFromAnchor: number;
  readonly disengagedThisStep: boolean;
}

/** Creates an initialized `fixed_post` roaming state with leash clamped to <= 6 meters. */
export function createFixedPostState(config: FixedPostConfig): FixedPostState {
  const baseHeading = normalizeAngleRad(config.baseHeading ?? 0);
  return {
    behavior: 'fixed_post',
    phase: 'idle_scan',
    anchor: { x: config.anchor.x, z: config.anchor.z },
    position: config.position
      ? { x: config.position.x, z: config.position.z }
      : { x: config.anchor.x, z: config.anchor.z },
    velocity: { x: 0, z: 0 },
    baseHeading,
    heading: baseHeading,
    scanPhase: 0,
    leashRadiusM: clamp(
      config.leashRadiusM ?? ROAMING_TUNING.fixedPostMaxLeashM,
      0.5,
      ROAMING_TUNING.fixedPostMaxLeashM,
    ),
    aggroRadiusM: Math.max(0.5, config.aggroRadiusM ?? 8),
    moveSpeed: Math.max(0.5, config.moveSpeed ?? 3.2),
    returnSpeed: Math.max(0.5, config.returnSpeed ?? 2.6),
    turnRateRadPerSec: Math.max(0.5, config.turnRateRadPerSec ?? 6.0),
    postToleranceM: Math.max(0.05, config.postToleranceM ?? ROAMING_TUNING.fixedPostToleranceM),
    scanAmplitudeRad: clamp(
      config.scanAmplitudeRad ?? ROAMING_TUNING.fixedPostScanAmplitudeRad,
      0.05,
      Math.PI * 0.75,
    ),
    scanRateRadPerSec: Math.max(0.1, config.scanRateRadPerSec ?? ROAMING_TUNING.fixedPostScanRateRadPerSec),
    disengaged: false,
  };
}

/** Advances a `fixed_post` enemy for one fixed simulation step. */
export function stepFixedPost(
  state: FixedPostState,
  input: FixedPostStepInput,
  dt = ROAMING_STEP_S,
): FixedPostStepResult {
  const anchorDistBefore = distXZ(state.position, state.anchor);
  const target = input.target;
  const targetVisible =
    target !== null && (input.targetDetected ?? distXZ(state.position, target) <= state.aggroRadiusM);

  let phase = state.phase;
  let disengaged = state.disengaged;
  let disengagedThisStep = false;

  if (phase === 'chase') {
    if (anchorDistBefore > state.leashRadiusM || !targetVisible) {
      phase = 'return_to_post';
      disengaged = true;
      disengagedThisStep = anchorDistBefore > state.leashRadiusM;
    }
  } else if (phase === 'idle_scan') {
    if (targetVisible && !disengaged && anchorDistBefore <= state.leashRadiusM) {
      phase = 'chase';
    }
  } else if (phase === 'return_to_post') {
    if (anchorDistBefore <= state.postToleranceM) {
      phase = 'idle_scan';
      disengaged = false;
    }
  }

  let nextPos = state.position;
  let nextVel: Vec2XZ = { x: 0, z: 0 };
  let nextHeading = state.heading;
  let nextScanPhase = state.scanPhase;

  if (phase === 'chase' && target !== null) {
    const moved = moveToward(state.position, target, state.moveSpeed, dt);
    nextPos = moved.position;
    nextVel = moved.velocity;
    if (moved.desiredHeading !== null) {
      nextHeading = rotateHeadingToward(state.heading, moved.desiredHeading, state.turnRateRadPerSec * dt);
    }
    const postMoveAnchorDist = distXZ(nextPos, state.anchor);
    if (postMoveAnchorDist > state.leashRadiusM) {
      phase = 'return_to_post';
      disengaged = true;
      disengagedThisStep = true;
    }
  } else if (phase === 'return_to_post') {
    const moved = moveToward(state.position, state.anchor, state.returnSpeed, dt, 0.9);
    nextPos = moved.position;
    nextVel = moved.velocity;
    if (moved.desiredHeading !== null) {
      nextHeading = rotateHeadingToward(state.heading, moved.desiredHeading, state.turnRateRadPerSec * dt);
    }
    if (distXZ(nextPos, state.anchor) <= state.postToleranceM) {
      nextPos = { x: state.anchor.x, z: state.anchor.z };
      nextVel = { x: 0, z: 0 };
      phase = 'idle_scan';
      disengaged = false;
    }
  } else {
    if (anchorDistBefore > state.postToleranceM) {
      const moved = moveToward(state.position, state.anchor, state.returnSpeed, dt, 0.7);
      nextPos = moved.position;
      nextVel = moved.velocity;
      if (moved.desiredHeading !== null) {
        nextHeading = rotateHeadingToward(state.heading, moved.desiredHeading, state.turnRateRadPerSec * dt);
      }
    } else {
      nextScanPhase = state.scanPhase + state.scanRateRadPerSec * dt;
      const scanTarget = normalizeAngleRad(
        state.baseHeading + Math.sin(nextScanPhase) * state.scanAmplitudeRad,
      );
      nextHeading = rotateHeadingToward(state.heading, scanTarget, state.turnRateRadPerSec * dt);
    }
  }

  const nextState: FixedPostState = {
    ...state,
    phase,
    position: nextPos,
    velocity: nextVel,
    heading: nextHeading,
    scanPhase: nextScanPhase,
    disengaged,
  };

  return {
    state: nextState,
    wishVelocity: nextVel,
    heading: nextHeading,
    distanceFromAnchor: distXZ(nextPos, state.anchor),
    disengagedThisStep,
  };
}

// ============================================================================
// 2. small_corridor Roaming Behavior
// ============================================================================

export interface CorridorValidationResult {
  readonly valid: boolean;
  readonly waypointCount: number;
  readonly pathLengthM: number;
  readonly maxSpanM: number;
  readonly reason: string | null;
}

export interface SmallCorridorConfig {
  readonly waypoints: readonly Vec2XZ[];
  readonly patrolMode?: PatrolMode;
  readonly position?: Vec2XZ;
  readonly heading?: number;
  readonly moveSpeed?: number;
  readonly endpointDwellS?: number;
  readonly arrivalRadiusM?: number;
  readonly turnRateRadPerSec?: number;
  readonly validateSpan?: boolean;
}

export interface SmallCorridorState {
  readonly behavior: 'small_corridor';
  readonly phase: 'patrol' | 'dwell';
  readonly waypoints: readonly Vec2XZ[];
  readonly patrolMode: PatrolMode;
  readonly waypointIndex: number;
  readonly direction: 1 | -1;
  readonly dwellRemainingS: number;
  readonly endpointDwellS: number;
  readonly arrivalRadiusM: number;
  readonly moveSpeed: number;
  readonly turnRateRadPerSec: number;
  readonly position: Vec2XZ;
  readonly velocity: Vec2XZ;
  readonly heading: number;
  readonly completedEndpoints: number;
}

export interface SmallCorridorStepResult {
  readonly state: SmallCorridorState;
  readonly wishVelocity: Vec2XZ;
  readonly heading: number;
  readonly activeWaypoint: Vec2XZ;
}

/** Measures waypoint count, path length, and maximum span for a `small_corridor` route. */
export function validateCorridorWaypoints(waypoints: readonly Vec2XZ[]): CorridorValidationResult {
  const count = waypoints.length;
  if (count < ROAMING_TUNING.smallCorridorMinWaypoints || count > ROAMING_TUNING.smallCorridorMaxWaypoints) {
    return {
      valid: false,
      waypointCount: count,
      pathLengthM: 0,
      maxSpanM: 0,
      reason: `small_corridor requires ${ROAMING_TUNING.smallCorridorMinWaypoints} to ${ROAMING_TUNING.smallCorridorMaxWaypoints} waypoints`,
    };
  }

  let pathLengthM = 0;
  for (let i = 1; i < count; i++) {
    const prev = waypoints[i - 1] as Vec2XZ;
    const curr = waypoints[i] as Vec2XZ;
    pathLengthM += distXZ(prev, curr);
  }

  let maxSpanM = 0;
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const d = distXZ(waypoints[i] as Vec2XZ, waypoints[j] as Vec2XZ);
      if (d > maxSpanM) maxSpanM = d;
    }
  }

  const minSpan = ROAMING_TUNING.smallCorridorMinSpanM;
  const maxSpan = ROAMING_TUNING.smallCorridorMaxSpanM;
  const inRange =
    (pathLengthM >= minSpan && pathLengthM <= maxSpan) || (maxSpanM >= minSpan && maxSpanM <= maxSpan);
  if (!inRange) {
    return {
      valid: false,
      waypointCount: count,
      pathLengthM,
      maxSpanM,
      reason: `small_corridor route must span ${minSpan} to ${maxSpan} meters`,
    };
  }

  return {
    valid: true,
    waypointCount: count,
    pathLengthM,
    maxSpanM,
    reason: null,
  };
}

/** Creates an initialized `small_corridor` patrol state with 2 to 4 waypoints. */
export function createSmallCorridorState(config: SmallCorridorConfig): SmallCorridorState {
  const count = config.waypoints.length;
  if (count < ROAMING_TUNING.smallCorridorMinWaypoints || count > ROAMING_TUNING.smallCorridorMaxWaypoints) {
    throw new RangeError(`small_corridor requires 2 to 4 waypoints, received ${count}`);
  }
  if (config.validateSpan) {
    const check = validateCorridorWaypoints(config.waypoints);
    if (!check.valid) {
      throw new RangeError(check.reason ?? 'Invalid small_corridor waypoint span');
    }
  }

  const waypoints = config.waypoints.map((wp) => ({ x: wp.x, z: wp.z }));
  const first = waypoints[0] as Vec2XZ;
  const second = waypoints[1] as Vec2XZ;
  const startPos = config.position
    ? { x: config.position.x, z: config.position.z }
    : { x: first.x, z: first.z };
  const initialHeading =
    config.heading !== undefined
      ? normalizeAngleRad(config.heading)
      : Math.atan2(second.z - first.z, second.x - first.x);

  return {
    behavior: 'small_corridor',
    phase: 'patrol',
    waypoints,
    patrolMode: config.patrolMode ?? 'ping_pong',
    waypointIndex: 1,
    direction: 1,
    dwellRemainingS: 0,
    endpointDwellS: Math.max(0.05, config.endpointDwellS ?? ROAMING_TUNING.smallCorridorDefaultDwellS),
    arrivalRadiusM: Math.max(0.05, config.arrivalRadiusM ?? ROAMING_TUNING.smallCorridorArrivalRadiusM),
    moveSpeed: Math.max(0.5, config.moveSpeed ?? 2.6),
    turnRateRadPerSec: Math.max(
      0.5,
      config.turnRateRadPerSec ?? ROAMING_TUNING.smallCorridorTurnRateRadPerSec,
    ),
    position: startPos,
    velocity: { x: 0, z: 0 },
    heading: initialHeading,
    completedEndpoints: 0,
  };
}

function advanceCorridorWaypoint(state: SmallCorridorState): {
  waypointIndex: number;
  direction: 1 | -1;
  atEndpoint: boolean;
} {
  const lastIdx = state.waypoints.length - 1;
  if (state.patrolMode === 'loop') {
    const nextIdx = (state.waypointIndex + 1) % state.waypoints.length;
    const atEndpoint = state.waypointIndex === 0 || state.waypointIndex === lastIdx;
    return { waypointIndex: nextIdx, direction: 1, atEndpoint };
  }

  if (state.waypointIndex >= lastIdx && state.direction === 1) {
    return { waypointIndex: lastIdx - 1, direction: -1, atEndpoint: true };
  }
  if (state.waypointIndex <= 0 && state.direction === -1) {
    return { waypointIndex: 1, direction: 1, atEndpoint: true };
  }
  return {
    waypointIndex: state.waypointIndex + state.direction,
    direction: state.direction,
    atEndpoint: false,
  };
}

/** Advances a `small_corridor` patrol unit by one fixed step. */
export function stepSmallCorridor(state: SmallCorridorState, dt = ROAMING_STEP_S): SmallCorridorStepResult {
  const activeWaypoint = state.waypoints[state.waypointIndex] as Vec2XZ;

  if (state.phase === 'dwell') {
    const nextDwell = state.dwellRemainingS - dt;
    const desiredHeading = Math.atan2(
      activeWaypoint.z - state.position.z,
      activeWaypoint.x - state.position.x,
    );
    const nextHeading = rotateHeadingToward(
      state.heading,
      desiredHeading,
      state.turnRateRadPerSec * 0.65 * dt,
    );
    const nextPhase = nextDwell <= 0 ? 'patrol' : 'dwell';
    const nextState: SmallCorridorState = {
      ...state,
      phase: nextPhase,
      dwellRemainingS: Math.max(0, nextDwell),
      velocity: { x: 0, z: 0 },
      heading: nextHeading,
    };
    return {
      state: nextState,
      wishVelocity: { x: 0, z: 0 },
      heading: nextHeading,
      activeWaypoint,
    };
  }

  const dist = distXZ(state.position, activeWaypoint);
  if (dist <= state.arrivalRadiusM) {
    const advanced = advanceCorridorWaypoint(state);
    const nextTarget = state.waypoints[advanced.waypointIndex] as Vec2XZ;
    const nextState: SmallCorridorState = {
      ...state,
      phase: advanced.atEndpoint ? 'dwell' : 'patrol',
      waypointIndex: advanced.waypointIndex,
      direction: advanced.direction,
      dwellRemainingS: advanced.atEndpoint ? state.endpointDwellS : 0,
      velocity: { x: 0, z: 0 },
      completedEndpoints: advanced.atEndpoint ? state.completedEndpoints + 1 : state.completedEndpoints,
    };
    return {
      state: nextState,
      wishVelocity: { x: 0, z: 0 },
      heading: state.heading,
      activeWaypoint: nextTarget,
    };
  }

  const desiredHeading = Math.atan2(activeWaypoint.z - state.position.z, activeWaypoint.x - state.position.x);
  const nextHeading = rotateHeadingToward(state.heading, desiredHeading, state.turnRateRadPerSec * dt);
  const headingDelta = Math.abs(normalizeAngleRad(desiredHeading - nextHeading));
  const turnSpeedScale = clamp(Math.cos(headingDelta * 0.5), 0.35, 1);
  const approachScale = clamp(dist / Math.max(state.arrivalRadiusM * 2.5, 0.5), 0.45, 1);
  const speed = Math.min(state.moveSpeed * turnSpeedScale * approachScale, dist / Math.max(dt, 1e-6));
  const vx = Math.cos(nextHeading) * speed;
  const vz = Math.sin(nextHeading) * speed;
  const nextPos = integrateVelocity(state.position, { x: vx, z: vz }, dt);

  const nextState: SmallCorridorState = {
    ...state,
    position: nextPos,
    velocity: { x: vx, z: vz },
    heading: nextHeading,
  };

  return {
    state: nextState,
    wishVelocity: { x: vx, z: vz },
    heading: nextHeading,
    activeWaypoint,
  };
}

// ============================================================================
// 3. room_pack Roaming Behavior
// ============================================================================

export interface RoomPackMemberConfig {
  readonly id: string;
  readonly packId: number;
  readonly roomCenter: Vec2XZ;
  readonly roomRadiusM: number;
  readonly position: Vec2XZ;
  readonly homeOffset?: Vec2XZ;
  readonly territorialSpacingM?: number;
  readonly detectionRadiusM?: number;
  readonly moveSpeed?: number;
  readonly aggroSpeed?: number;
  readonly turnRateRadPerSec?: number;
  readonly heading?: number;
}

export interface RoomPackMemberState {
  readonly id: string;
  readonly behavior: 'room_pack';
  readonly packId: number;
  readonly phase: 'patrol' | 'aggro';
  readonly roomCenter: Vec2XZ;
  readonly roomRadiusM: number;
  readonly position: Vec2XZ;
  readonly velocity: Vec2XZ;
  readonly homeOffset: Vec2XZ;
  readonly territorialSpacingM: number;
  readonly detectionRadiusM: number;
  readonly moveSpeed: number;
  readonly aggroSpeed: number;
  readonly turnRateRadPerSec: number;
  readonly heading: number;
  readonly alerted: boolean;
  readonly aggroTarget: Vec2XZ | null;
  readonly aggroSourceId: string | null;
}

export interface RoomPackStepInput {
  readonly playerPos: Vec2XZ | null;
  readonly detectedMemberIds?: readonly string[];
  readonly hasLineOfSight?: (member: RoomPackMemberState, target: Vec2XZ) => boolean;
}

/** Creates an initialized `room_pack` member state. */
export function createRoomPackMemberState(config: RoomPackMemberConfig): RoomPackMemberState {
  return {
    id: config.id,
    behavior: 'room_pack',
    packId: config.packId,
    phase: 'patrol',
    roomCenter: { x: config.roomCenter.x, z: config.roomCenter.z },
    roomRadiusM: Math.max(2, config.roomRadiusM),
    position: { x: config.position.x, z: config.position.z },
    velocity: { x: 0, z: 0 },
    homeOffset: config.homeOffset
      ? { x: config.homeOffset.x, z: config.homeOffset.z }
      : {
          x: config.position.x - config.roomCenter.x,
          z: config.position.z - config.roomCenter.z,
        },
    territorialSpacingM: Math.max(0.8, config.territorialSpacingM ?? ROAMING_TUNING.roomPackDefaultSpacingM),
    detectionRadiusM: Math.max(1, config.detectionRadiusM ?? 8.5),
    moveSpeed: Math.max(0.5, config.moveSpeed ?? 2.8),
    aggroSpeed: Math.max(0.5, config.aggroSpeed ?? 3.8),
    turnRateRadPerSec: Math.max(0.5, config.turnRateRadPerSec ?? 7.0),
    heading: normalizeAngleRad(config.heading ?? 0),
    alerted: false,
    aggroTarget: null,
    aggroSourceId: null,
  };
}

/**
 * Propagates squad aggro across all members of any `room_pack` cluster where at least
 * one member detects the player.
 */
export function propagatePackAggro(
  members: readonly RoomPackMemberState[],
  input: RoomPackStepInput,
): RoomPackMemberState[] {
  const detectedOverride = new Set(input.detectedMemberIds ?? []);
  const aggroByPack = new Map<number, { sourceId: string; target: Vec2XZ | null }>();

  for (const m of members) {
    let detects = m.alerted || detectedOverride.has(m.id);
    if (!detects && input.playerPos !== null) {
      const dist = distXZ(m.position, input.playerPos);
      if (dist <= m.detectionRadiusM) {
        detects = input.hasLineOfSight ? input.hasLineOfSight(m, input.playerPos) : true;
      }
    }
    if (detects && !aggroByPack.has(m.packId)) {
      aggroByPack.set(m.packId, {
        sourceId: m.aggroSourceId ?? m.id,
        target: input.playerPos ?? m.aggroTarget,
      });
    }
  }

  return members.map((m) => {
    const squadAggro = aggroByPack.get(m.packId);
    if (!squadAggro) {
      return m;
    }
    return {
      ...m,
      phase: 'aggro',
      alerted: true,
      aggroTarget: input.playerPos ?? squadAggro.target,
      aggroSourceId: squadAggro.sourceId,
    };
  });
}

/** Steps all `room_pack` members, enforcing territorial spacing and shared squad aggro. */
export function stepRoomPack(
  members: readonly RoomPackMemberState[],
  input: RoomPackStepInput,
  dt = ROAMING_STEP_S,
): RoomPackMemberState[] {
  const propagated = propagatePackAggro(members, input);

  return propagated.map((m) => {
    let sepX = 0;
    let sepZ = 0;

    for (const other of propagated) {
      if (other.id === m.id || other.packId !== m.packId) continue;
      const dx = m.position.x - other.position.x;
      const dz = m.position.z - other.position.z;
      const d = Math.hypot(dx, dz);
      if (d < m.territorialSpacingM) {
        if (d > 1e-5) {
          const push = ((m.territorialSpacingM - d) / m.territorialSpacingM) * 2.2;
          sepX += (dx / d) * push;
          sepZ += (dz / d) * push;
        } else {
          // Deterministic tie-breaker when two packmates occupy identical coordinates.
          const sign = m.id < other.id ? 1 : -1;
          sepX += sign * 1.5;
        }
      }
    }

    let goalX = 0;
    let goalZ = 0;
    const maxSpeed = m.phase === 'aggro' ? m.aggroSpeed : m.moveSpeed;

    if (m.phase === 'aggro' && m.aggroTarget !== null) {
      const dx = m.aggroTarget.x - m.position.x;
      const dz = m.aggroTarget.z - m.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6) {
        goalX = (dx / d) * m.aggroSpeed;
        goalZ = (dz / d) * m.aggroSpeed;
      }
    } else {
      const homeTarget = {
        x: m.roomCenter.x + m.homeOffset.x,
        z: m.roomCenter.z + m.homeOffset.z,
      };
      const hdx = homeTarget.x - m.position.x;
      const hdz = homeTarget.z - m.position.z;
      const hDist = Math.hypot(hdx, hdz);
      if (hDist > 0.35) {
        const pull = clamp(hDist, 0, 1) * m.moveSpeed * 0.65;
        goalX += (hdx / hDist) * pull;
        goalZ += (hdz / hDist) * pull;
      }

      const centerDx = m.position.x - m.roomCenter.x;
      const centerDz = m.position.z - m.roomCenter.z;
      const centerDist = Math.hypot(centerDx, centerDz);
      if (centerDist > m.roomRadiusM * 0.85 && centerDist > 1e-5) {
        const pull =
          ((centerDist - m.roomRadiusM * 0.85) / m.roomRadiusM) *
          m.moveSpeed *
          ROAMING_TUNING.roomPackBoundaryPull;
        goalX -= (centerDx / centerDist) * pull;
        goalZ -= (centerDz / centerDist) * pull;
      }
    }

    const combined = clampVectorLength(goalX + sepX * maxSpeed, goalZ + sepZ * maxSpeed, maxSpeed);
    const speed = Math.hypot(combined.x, combined.z);
    const nextHeading =
      speed > 0.05
        ? rotateHeadingToward(m.heading, Math.atan2(combined.z, combined.x), m.turnRateRadPerSec * dt)
        : m.heading;
    const nextPos = integrateVelocity(m.position, combined, dt);

    return {
      ...m,
      position: nextPos,
      velocity: combined,
      heading: nextHeading,
    };
  });
}

// ============================================================================
// 4. whole_map Roaming Behavior
// ============================================================================

export interface WholeMapWaypoint {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly roomId: number | string;
  readonly neighbors: readonly string[];
}

export interface WholeMapRoamerConfig {
  readonly id: string;
  readonly position: Vec2XZ;
  readonly currentWaypointId: string;
  readonly targetWaypointId?: string;
  readonly moveSpeed?: number;
  readonly turnRateRadPerSec?: number;
  readonly arrivalRadiusM?: number;
  readonly heading?: number;
}

export interface WholeMapRoamerState {
  readonly id: string;
  readonly behavior: 'whole_map';
  readonly position: Vec2XZ;
  readonly velocity: Vec2XZ;
  readonly heading: number;
  readonly currentWaypointId: string;
  readonly targetWaypointId: string;
  readonly visitedWaypointIds: readonly string[];
  readonly moveSpeed: number;
  readonly turnRateRadPerSec: number;
  readonly arrivalRadiusM: number;
}

export interface WholeMapOptions {
  readonly entrySafeBufferM?: number;
  readonly entryPerimeterRadiusM?: number;
  readonly entryPerimeterMaxCount?: number;
  readonly separationRadiusM?: number;
}

/** Creates an initialized `whole_map` roamer state. */
export function createWholeMapRoamerState(config: WholeMapRoamerConfig): WholeMapRoamerState {
  return {
    id: config.id,
    behavior: 'whole_map',
    position: { x: config.position.x, z: config.position.z },
    velocity: { x: 0, z: 0 },
    heading: normalizeAngleRad(config.heading ?? 0),
    currentWaypointId: config.currentWaypointId,
    targetWaypointId: config.targetWaypointId ?? config.currentWaypointId,
    visitedWaypointIds: [config.currentWaypointId],
    moveSpeed: Math.max(0.5, config.moveSpeed ?? 3.4),
    turnRateRadPerSec: Math.max(0.5, config.turnRateRadPerSec ?? 6.0),
    arrivalRadiusM: Math.max(0.1, config.arrivalRadiusM ?? ROAMING_TUNING.wholeMapArrivalRadiusM),
  };
}

/** Returns only sector waypoints outside the entry safe buffer. */
export function filterSafeGlobalWaypoints(
  waypoints: readonly WholeMapWaypoint[],
  entryPoint: Vec2XZ,
  safeBufferM = ROAMING_TUNING.entrySafeBufferM,
): WholeMapWaypoint[] {
  const safeDist = Math.max(ROAMING_TUNING.entrySafeBufferM, safeBufferM);
  return waypoints.filter((wp) => distXZ(wp, entryPoint) >= safeDist);
}

/**
 * Selects the next sector-wide waypoint for a `whole_map` roamer while avoiding the entry safe
 * buffer, entry perimeter congestion, and waypoints already claimed by other roamers.
 */
export function pickNextWholeMapWaypoint(
  roamer: WholeMapRoamerState,
  allRoamers: readonly WholeMapRoamerState[],
  waypoints: readonly WholeMapWaypoint[],
  entryPoint: Vec2XZ,
  rng?: Rng,
  options?: WholeMapOptions,
): WholeMapWaypoint | null {
  const safeBufferM = Math.max(
    ROAMING_TUNING.entrySafeBufferM,
    options?.entrySafeBufferM ?? ROAMING_TUNING.entrySafeBufferM,
  );
  const perimeterRadiusM = Math.max(
    safeBufferM,
    options?.entryPerimeterRadiusM ?? ROAMING_TUNING.entryPerimeterRadiusM,
  );
  const perimeterMax = Math.min(
    ROAMING_TUNING.entryPerimeterMaxScouts,
    options?.entryPerimeterMaxCount ?? ROAMING_TUNING.entryPerimeterMaxScouts,
  );

  const byId = new Map<string, WholeMapWaypoint>();
  for (const wp of waypoints) {
    byId.set(wp.id, wp);
  }

  let entryPerimeterOccupants = 0;
  const claimedTargets = new Map<string, number>();
  for (const other of allRoamers) {
    if (other.id === roamer.id) continue;
    claimedTargets.set(other.targetWaypointId, (claimedTargets.get(other.targetWaypointId) ?? 0) + 1);
    const dPos = distXZ(other.position, entryPoint);
    const targetWp = byId.get(other.targetWaypointId);
    const dTarget = targetWp ? distXZ(targetWp, entryPoint) : Infinity;
    if (dPos <= perimeterRadiusM || dTarget <= perimeterRadiusM) {
      entryPerimeterOccupants++;
    }
  }

  const current = byId.get(roamer.currentWaypointId);
  const neighborCandidates = current
    ? current.neighbors.map((id) => byId.get(id)).filter((wp): wp is WholeMapWaypoint => wp !== undefined)
    : [];
  const rawPool = neighborCandidates.length > 0 ? neighborCandidates : waypoints;

  const eligible = rawPool.filter((wp) => {
    if (wp.id === roamer.currentWaypointId && rawPool.length > 1) return false;
    const entryDist = distXZ(wp, entryPoint);
    if (entryDist < safeBufferM) return false;
    if (entryDist <= perimeterRadiusM && entryPerimeterOccupants >= perimeterMax) return false;
    return true;
  });

  const pool =
    eligible.length > 0
      ? eligible
      : waypoints.filter((wp) => {
          const d = distXZ(wp, entryPoint);
          return d >= safeBufferM && (d > perimeterRadiusM || entryPerimeterOccupants < perimeterMax);
        });

  if (pool.length === 0) {
    return null;
  }

  const recentSet = new Set(roamer.visitedWaypointIds.slice(-4));
  let bestScore = Infinity;
  let bestList: WholeMapWaypoint[] = [];

  for (const wp of pool) {
    const claimedPenalty = (claimedTargets.get(wp.id) ?? 0) * 100;
    const recentPenalty = recentSet.has(wp.id) ? 25 : 0;
    const entryProximityPenalty = distXZ(wp, entryPoint) <= perimeterRadiusM ? 15 : 0;
    const score = claimedPenalty + recentPenalty + entryProximityPenalty;

    if (score < bestScore) {
      bestScore = score;
      bestList = [wp];
    } else if (score === bestScore) {
      bestList.push(wp);
    }
  }

  if (bestList.length === 1) {
    return bestList[0] ?? null;
  }
  return rng ? rng.pick(bestList) : (bestList[0] ?? null);
}

/**
 * Advances all `whole_map` roamers across sector waypoints while preventing entry-buffer
 * intrusion, entry-perimeter congestion, and multi-roamer clustering.
 */
export function stepWholeMapRoamers(
  roamers: readonly WholeMapRoamerState[],
  waypoints: readonly WholeMapWaypoint[],
  entryPoint: Vec2XZ,
  dt = ROAMING_STEP_S,
  rng?: Rng,
  options?: WholeMapOptions,
): WholeMapRoamerState[] {
  const safeBufferM = Math.max(
    ROAMING_TUNING.entrySafeBufferM,
    options?.entrySafeBufferM ?? ROAMING_TUNING.entrySafeBufferM,
  );
  const sepRadius = Math.max(0.5, options?.separationRadiusM ?? 2.0);
  const byId = new Map<string, WholeMapWaypoint>();
  for (const wp of waypoints) {
    byId.set(wp.id, wp);
  }

  const nextList: WholeMapRoamerState[] = [];
  for (let i = 0; i < roamers.length; i++) {
    const r = roamers[i] as WholeMapRoamerState;
    const workingAll = [...nextList, ...roamers.slice(i)];

    let currentWaypointId = r.currentWaypointId;
    let targetWaypointId = r.targetWaypointId;
    let visited = r.visitedWaypointIds;

    let targetWp = byId.get(targetWaypointId);
    if (!targetWp || distXZ(targetWp, entryPoint) < safeBufferM || targetWaypointId === currentWaypointId) {
      const picked = pickNextWholeMapWaypoint(r, workingAll, waypoints, entryPoint, rng, options);
      if (picked) {
        targetWaypointId = picked.id;
        targetWp = picked;
      }
    }

    if (targetWp && distXZ(r.position, targetWp) <= r.arrivalRadiusM) {
      currentWaypointId = targetWp.id;
      visited = [...visited.slice(-7), currentWaypointId];
      const updatedForPick: WholeMapRoamerState = {
        ...r,
        currentWaypointId,
        targetWaypointId,
        visitedWaypointIds: visited,
      };
      const picked = pickNextWholeMapWaypoint(
        updatedForPick,
        workingAll,
        waypoints,
        entryPoint,
        rng,
        options,
      );
      if (picked) {
        targetWaypointId = picked.id;
        targetWp = picked;
      }
    }

    let vx = 0;
    let vz = 0;
    if (targetWp) {
      const dx = targetWp.x - r.position.x;
      const dz = targetWp.z - r.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-5) {
        vx = (dx / dist) * r.moveSpeed;
        vz = (dz / dist) * r.moveSpeed;
      }
    }

    // Entry safe buffer repulsion so trajectories steer around the >= 10 m entry zone.
    const entryDx = r.position.x - entryPoint.x;
    const entryDz = r.position.z - entryPoint.z;
    const entryDist = Math.hypot(entryDx, entryDz);
    if (entryDist < safeBufferM + 1.5 && entryDist > 1e-5) {
      const nx = entryDx / entryDist;
      const nz = entryDz / entryDist;
      const radialInward = vx * -nx + vz * -nz;
      if (radialInward > 0) {
        // Project velocity tangentially around the safe buffer.
        vx += nx * radialInward;
        vz += nz * radialInward;
      }
      if (entryDist < safeBufferM) {
        const push = (safeBufferM - entryDist + 0.5) * r.moveSpeed;
        vx += nx * push;
        vz += nz * push;
      }
    }

    // Separation from other whole-map roamers to avoid waypoint congestion.
    for (const other of workingAll) {
      if (other.id === r.id) continue;
      const sdx = r.position.x - other.position.x;
      const sdz = r.position.z - other.position.z;
      const sd = Math.hypot(sdx, sdz);
      if (sd < sepRadius && sd > 1e-5) {
        const push = ((sepRadius - sd) / sepRadius) * r.moveSpeed * 0.85;
        vx += (sdx / sd) * push;
        vz += (sdz / sd) * push;
      }
    }

    const clampedVel = clampVectorLength(vx, vz, r.moveSpeed);
    let nextPos = integrateVelocity(r.position, clampedVel, dt);
    const nextEntryDx = nextPos.x - entryPoint.x;
    const nextEntryDz = nextPos.z - entryPoint.z;
    const nextEntryDist = Math.hypot(nextEntryDx, nextEntryDz);
    if (nextEntryDist < safeBufferM && nextEntryDist > 1e-6) {
      nextPos = {
        x: entryPoint.x + (nextEntryDx / nextEntryDist) * safeBufferM,
        z: entryPoint.z + (nextEntryDz / nextEntryDist) * safeBufferM,
      };
    }

    const speed = Math.hypot(clampedVel.x, clampedVel.z);
    const nextHeading =
      speed > 0.05
        ? rotateHeadingToward(r.heading, Math.atan2(clampedVel.z, clampedVel.x), r.turnRateRadPerSec * dt)
        : r.heading;

    nextList.push({
      ...r,
      position: nextPos,
      velocity: clampedVel,
      heading: nextHeading,
      currentWaypointId,
      targetWaypointId,
      visitedWaypointIds: visited,
    });
  }

  return nextList;
}

// ============================================================================
// 5. Entry-Zone Density Caps & Rare-Spawn Restrictions
// ============================================================================

export type ZoneKind = 'entry' | 'hub' | 'combat' | 'corridor' | 'elite' | 'boss' | 'safe';

export interface ZoneSpawnMetadata {
  readonly zoneId?: string;
  readonly mapId?: string;
  readonly zoneKind?: ZoneKind;
  readonly isEntryZone?: boolean;
  readonly isHub?: boolean;
  readonly allowRareSpawns?: boolean;
  readonly rareSpawnPolicy?: RareSpawnPolicy;
  readonly entryPoint: Vec2XZ;
  readonly entrySafeBufferM?: number;
  readonly entryPerimeterRadiusM?: number;
  readonly entryPerimeterMaxScouts?: number;
}

export interface SpawnCandidate {
  readonly id: string;
  readonly kind: EnemyKind | string;
  readonly x: number;
  readonly z: number;
  readonly rarity?: EnemyRarity;
  readonly elite?: boolean;
  readonly rare?: boolean;
  readonly isScout?: boolean;
  readonly zoneId?: string;
  readonly isEntryZone?: boolean;
  readonly allowRareSpawns?: boolean;
  readonly roamingBehavior?: RoamingBehavior;
}

export type SpawnViolationReason =
  'entry_safe_buffer' | 'entry_perimeter_scout_cap' | 'entry_perimeter_non_scout' | 'rare_spawn_forbidden';

export interface RejectedSpawnRecord {
  readonly candidate: SpawnCandidate;
  readonly reason: SpawnViolationReason;
  readonly action: 'dropped' | 'substituted';
}

export interface SubstitutedSpawnRecord {
  readonly original: SpawnCandidate;
  readonly replacement: SpawnCandidate;
  readonly reason: SpawnViolationReason;
}

export interface SpawnValidationStats {
  readonly totalInput: number;
  readonly acceptedCount: number;
  readonly droppedCount: number;
  readonly substitutedCount: number;
  readonly safeBufferCount: number;
  readonly perimeterScoutCount: number;
  readonly rareOrEliteCount: number;
}

export interface SpawnEvaluationResult {
  readonly valid: boolean;
  readonly rareSpawnPolicy: RareSpawnPolicy;
  readonly accepted: readonly SpawnCandidate[];
  readonly rejected: readonly RejectedSpawnRecord[];
  readonly substitutions: readonly SubstitutedSpawnRecord[];
  readonly stats: SpawnValidationStats;
}

export interface SpawnEnforcementOptions {
  readonly substituteRareWithCommon?: boolean;
  readonly fallbackCommonKind?: EnemyKind | string;
}

/** Returns true when a spawn candidate represents a Rare or Elite enemy. */
export function isRareOrEliteCandidate(
  candidate: Pick<SpawnCandidate, 'rarity' | 'elite' | 'rare'>,
): boolean {
  return (
    candidate.rarity === 'rare' ||
    candidate.rarity === 'elite' ||
    candidate.elite === true ||
    candidate.rare === true
  );
}

/** Returns true when a spawn candidate is a common scout eligible for the entry perimeter. */
export function isCommonScoutCandidate(
  candidate: Pick<SpawnCandidate, 'kind' | 'rarity' | 'elite' | 'rare' | 'isScout'>,
): boolean {
  if (isRareOrEliteCandidate(candidate) || candidate.rarity === 'boss') {
    return false;
  }
  if (candidate.isScout !== undefined) {
    return candidate.isScout;
  }
  return (COMMON_SCOUT_KINDS as readonly string[]).includes(candidate.kind);
}

/**
 * Resolves the deterministic `rareSpawnPolicy` for a zone/map and optional candidate location.
 * Returns `'never'` for entry zones, hubs, safe zones, or any map/zone with `allowRareSpawns: false`.
 */
export function resolveRareSpawnPolicy(
  metadata: Partial<ZoneSpawnMetadata>,
  candidate?: Pick<SpawnCandidate, 'x' | 'z' | 'isEntryZone' | 'allowRareSpawns'>,
): RareSpawnPolicy {
  if (
    metadata.allowRareSpawns === false ||
    candidate?.allowRareSpawns === false ||
    metadata.rareSpawnPolicy === 'never' ||
    metadata.isHub === true ||
    metadata.zoneKind === 'hub' ||
    metadata.isEntryZone === true ||
    metadata.zoneKind === 'entry' ||
    metadata.zoneKind === 'safe' ||
    candidate?.isEntryZone === true
  ) {
    return 'never';
  }

  if (candidate !== undefined && metadata.entryPoint !== undefined) {
    const safeBufferM = Math.max(
      ROAMING_TUNING.entrySafeBufferM,
      metadata.entrySafeBufferM ?? ROAMING_TUNING.entrySafeBufferM,
    );
    const perimeterRadiusM = Math.max(
      safeBufferM,
      metadata.entryPerimeterRadiusM ?? ROAMING_TUNING.entryPerimeterRadiusM,
    );
    if (distXZ(candidate, metadata.entryPoint) <= perimeterRadiusM) {
      return 'never';
    }
  }

  return metadata.rareSpawnPolicy ?? 'standard';
}

/**
 * Validates and enforces entry-zone density caps (>= 10 m zero-enemy safe buffer, <= 2 common
 * scouts in the entry perimeter) and `rareSpawnPolicy` restrictions on a sector spawn list.
 */
export function validateAndEnforceSpawns(
  candidates: readonly SpawnCandidate[],
  metadata: ZoneSpawnMetadata,
  options?: SpawnEnforcementOptions,
): SpawnEvaluationResult {
  const safeBufferM = Math.max(
    ROAMING_TUNING.entrySafeBufferM,
    metadata.entrySafeBufferM ?? ROAMING_TUNING.entrySafeBufferM,
  );
  const perimeterRadiusM = Math.max(
    safeBufferM,
    metadata.entryPerimeterRadiusM ?? ROAMING_TUNING.entryPerimeterRadiusM,
  );
  const maxScouts = Math.min(
    ROAMING_TUNING.entryPerimeterMaxScouts,
    Math.max(0, metadata.entryPerimeterMaxScouts ?? ROAMING_TUNING.entryPerimeterMaxScouts),
  );
  const substituteRare = options?.substituteRareWithCommon ?? false;
  const fallbackKind = options?.fallbackCommonKind ?? 'standin';

  const accepted: SpawnCandidate[] = [];
  const rejected: RejectedSpawnRecord[] = [];
  const substitutions: SubstitutedSpawnRecord[] = [];

  let perimeterScouts = 0;

  for (const rawCandidate of candidates) {
    const distFromEntry = distXZ(rawCandidate, metadata.entryPoint);

    // 1. Strict >= 10 m safe buffer around player entry coordinates: 0 enemies allowed.
    if (distFromEntry < safeBufferM) {
      rejected.push({
        candidate: rawCandidate,
        reason: 'entry_safe_buffer',
        action: 'dropped',
      });
      continue;
    }

    const candidate = rawCandidate;
    const policy = resolveRareSpawnPolicy(metadata, candidate);

    // 2. Strict rare/elite restriction check for entry zones, hubs, and allowRareSpawns: false.
    if (isRareOrEliteCandidate(candidate) && policy === 'never') {
      if (substituteRare) {
        const replacement: SpawnCandidate = {
          ...candidate,
          kind: fallbackKind,
          rarity: 'common',
          elite: false,
          rare: false,
          isScout: (COMMON_SCOUT_KINDS as readonly string[]).includes(fallbackKind),
        };
        if (distFromEntry <= perimeterRadiusM) {
          if (!isCommonScoutCandidate(replacement)) {
            rejected.push({
              candidate,
              reason: 'rare_spawn_forbidden',
              action: 'dropped',
            });
            continue;
          }
          if (perimeterScouts >= maxScouts) {
            rejected.push({
              candidate,
              reason: 'entry_perimeter_scout_cap',
              action: 'dropped',
            });
            continue;
          }
          perimeterScouts++;
        }
        substitutions.push({
          original: candidate,
          replacement,
          reason: 'rare_spawn_forbidden',
        });
        rejected.push({
          candidate,
          reason: 'rare_spawn_forbidden',
          action: 'substituted',
        });
        accepted.push(replacement);
        continue;
      }

      rejected.push({
        candidate,
        reason: 'rare_spawn_forbidden',
        action: 'dropped',
      });
      continue;
    }

    // 3. Soft entry perimeter cap: at most 2 common scouts near entry.
    if (distFromEntry <= perimeterRadiusM) {
      if (!isCommonScoutCandidate(candidate)) {
        rejected.push({
          candidate,
          reason: 'entry_perimeter_non_scout',
          action: 'dropped',
        });
        continue;
      }
      if (perimeterScouts >= maxScouts) {
        rejected.push({
          candidate,
          reason: 'entry_perimeter_scout_cap',
          action: 'dropped',
        });
        continue;
      }
      perimeterScouts++;
    }

    accepted.push(candidate);
  }

  const droppedCount = rejected.filter((r) => r.action === 'dropped').length;
  const substitutedCount = substitutions.length;
  const rareOrEliteCount = accepted.filter((c) => isRareOrEliteCandidate(c)).length;
  const safeBufferCount = accepted.filter((c) => distXZ(c, metadata.entryPoint) < safeBufferM).length;

  return {
    valid: rejected.length === 0 && substitutions.length === 0,
    rareSpawnPolicy: resolveRareSpawnPolicy(metadata),
    accepted,
    rejected,
    substitutions,
    stats: {
      totalInput: candidates.length,
      acceptedCount: accepted.length,
      droppedCount,
      substitutedCount,
      safeBufferCount,
      perimeterScoutCount: perimeterScouts,
      rareOrEliteCount,
    },
  };
}
