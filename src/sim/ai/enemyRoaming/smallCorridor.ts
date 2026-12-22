/** small_corridor: patrol between a few waypoints with a rest at the ends. */

import { validateCorridorWaypoints } from './corridorRoute';
import { clamp, distXZ, integrateVelocity, normalizeAngleRad, rotateHeadingToward } from './motion';
import { ROAMING_STEP_S, ROAMING_TUNING } from './tuning.data';
import type { PatrolMode, Vec2XZ } from './types';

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
