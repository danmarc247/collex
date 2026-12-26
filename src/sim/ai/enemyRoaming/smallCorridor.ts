/** small_corridor: patrol between a few waypoints with a rest at the ends. */

import { validateCorridorWaypoints } from './corridorRoute';
import { clamp, distXZ, normalizeAngleRad, rotateHeadingToward } from './motion';
import { ROAMING_STEP_S, ROAMING_TUNING } from './tuning.data';
import type { Mutable, PatrolMode, Vec2XZ } from './types';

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

/** Advances a `small_corridor` patrol unit by one fixed step. */
export function stepSmallCorridor(state: SmallCorridorState, dt = ROAMING_STEP_S): SmallCorridorStepResult {
  const next: Mutable<SmallCorridorState> = {
    ...state,
    position: { x: state.position.x, z: state.position.z },
    velocity: { x: state.velocity.x, z: state.velocity.z },
  };
  advanceCorridorPatrol(next, dt);
  return {
    state: next,
    wishVelocity: { x: next.velocity.x, z: next.velocity.z },
    heading: next.heading,
    activeWaypoint: next.waypoints[next.waypointIndex] as Vec2XZ,
  };
}

/** Live patrols own their state. Avoid copying the route and returning discarded step results per enemy. */
export function advanceCorridorPatrol(state: Mutable<SmallCorridorState>, dt: number): void {
  const activeWaypoint = state.waypoints[state.waypointIndex] as Vec2XZ;
  const pos = state.position as Mutable<Vec2XZ>;
  const vel = state.velocity as Mutable<Vec2XZ>;

  if (state.phase === 'dwell') {
    const nextDwell = state.dwellRemainingS - dt;
    const desiredHeading = Math.atan2(activeWaypoint.z - pos.z, activeWaypoint.x - pos.x);
    const nextHeading = rotateHeadingToward(
      state.heading,
      desiredHeading,
      state.turnRateRadPerSec * 0.65 * dt,
    );
    state.phase = nextDwell <= 0 ? 'patrol' : 'dwell';
    state.dwellRemainingS = Math.max(0, nextDwell);
    vel.x = 0;
    vel.z = 0;
    state.heading = nextHeading;
    return;
  }

  const dist = distXZ(pos, activeWaypoint);
  if (dist <= state.arrivalRadiusM) {
    const lastIdx = state.waypoints.length - 1;
    let nextIdx: number;
    let nextDir: 1 | -1;
    let atEndpoint: boolean;
    if (state.patrolMode === 'loop') {
      nextIdx = (state.waypointIndex + 1) % state.waypoints.length;
      nextDir = 1;
      atEndpoint = state.waypointIndex === 0 || state.waypointIndex === lastIdx;
    } else if (state.waypointIndex >= lastIdx && state.direction === 1) {
      nextIdx = lastIdx - 1;
      nextDir = -1;
      atEndpoint = true;
    } else if (state.waypointIndex <= 0 && state.direction === -1) {
      nextIdx = 1;
      nextDir = 1;
      atEndpoint = true;
    } else {
      nextIdx = state.waypointIndex + state.direction;
      nextDir = state.direction;
      atEndpoint = false;
    }
    state.phase = atEndpoint ? 'dwell' : 'patrol';
    state.waypointIndex = nextIdx;
    state.direction = nextDir;
    state.dwellRemainingS = atEndpoint ? state.endpointDwellS : 0;
    vel.x = 0;
    vel.z = 0;
    if (atEndpoint) state.completedEndpoints++;
    return;
  }

  const desiredHeading = Math.atan2(activeWaypoint.z - pos.z, activeWaypoint.x - pos.x);
  const nextHeading = rotateHeadingToward(state.heading, desiredHeading, state.turnRateRadPerSec * dt);
  const headingDelta = Math.abs(normalizeAngleRad(desiredHeading - nextHeading));
  const turnSpeedScale = clamp(Math.cos(headingDelta * 0.5), 0.35, 1);
  const approachScale = clamp(dist / Math.max(state.arrivalRadiusM * 2.5, 0.5), 0.45, 1);
  const speed = Math.min(state.moveSpeed * turnSpeedScale * approachScale, dist / Math.max(dt, 1e-6));
  const vx = Math.cos(nextHeading) * speed;
  const vz = Math.sin(nextHeading) * speed;
  vel.x = vx;
  vel.z = vz;
  pos.x += vx * dt;
  pos.z += vz * dt;
  state.heading = nextHeading;
}
