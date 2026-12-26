/** fixed_post: guards an anchor, sweeps its view and returns to the post. */

import { clamp, distXZ, normalizeAngleRad, rotateHeadingToward } from './motion';
import { ROAMING_STEP_S, ROAMING_TUNING } from './tuning.data';
import type { Mutable, Vec2XZ } from './types';

export interface FixedPostConfig {
  readonly anchor: Vec2XZ;
  readonly position?: Vec2XZ;
  readonly baseHeading?: number;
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

/** Creates an initialized `fixed_post` roaming state. */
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

const _intoResult: Mutable<FixedPostStepResult> = {
  state: null as unknown as FixedPostState,
  wishVelocity: { x: 0, z: 0 },
  heading: 0,
  distanceFromAnchor: 0,
  disengagedThisStep: false,
};

/**
 * Advances a `fixed_post` enemy for one fixed simulation step. `into` receives the next state; a caller
 * that owns `state` passes it again and saves the copy.
 */
export function stepFixedPost(
  state: FixedPostState,
  input: FixedPostStepInput,
  dt = ROAMING_STEP_S,
  into?: FixedPostState,
): FixedPostStepResult {
  const posX = state.position.x;
  const posZ = state.position.z;
  const anchorX = state.anchor.x;
  const anchorZ = state.anchor.z;
  const anchorDistBefore = Math.hypot(anchorX - posX, anchorZ - posZ);
  const target = input.target;
  const targetVisible =
    target !== null && (input.targetDetected ?? distXZ(state.position, target) <= state.aggroRadiusM);

  let phase = state.phase;
  let disengaged = state.disengaged;
  let disengagedThisStep = false;

  if (phase === 'chase') {
    if (!targetVisible) {
      phase = 'return_to_post';
      disengaged = true;
      disengagedThisStep = true;
    }
  } else if (phase === 'idle_scan') {
    if (targetVisible && !disengaged) {
      phase = 'chase';
    }
  } else if (phase === 'return_to_post') {
    if (anchorDistBefore <= state.postToleranceM) {
      phase = 'idle_scan';
      disengaged = false;
    }
  }

  let nextPosX = posX;
  let nextPosZ = posZ;
  let nextVelX = 0;
  let nextVelZ = 0;
  let nextHeading = state.heading;
  let nextScanPhase = state.scanPhase;
  let movedPos = false;

  if (phase === 'chase' && target !== null) {
    const dx = target.x - posX;
    const dz = target.z - posZ;
    const distance = Math.hypot(dx, dz);
    if (distance > 1e-6) {
      const ux = dx / distance;
      const uz = dz / distance;
      const desiredHeading = Math.atan2(uz, ux);
      const stepSpeed = Math.min(state.moveSpeed, distance / Math.max(dt, 1e-6));
      nextVelX = ux * stepSpeed;
      nextVelZ = uz * stepSpeed;
      nextPosX = posX + nextVelX * dt;
      nextPosZ = posZ + nextVelZ * dt;
      movedPos = true;
      nextHeading = rotateHeadingToward(state.heading, desiredHeading, state.turnRateRadPerSec * dt);
    }
  } else if (phase === 'return_to_post') {
    const dx = anchorX - posX;
    const dz = anchorZ - posZ;
    const distance = Math.hypot(dx, dz);
    if (distance > 1e-6) {
      const ux = dx / distance;
      const uz = dz / distance;
      const desiredHeading = Math.atan2(uz, ux);
      const rampScale = clamp(distance / 0.9, 0.25, 1);
      const stepSpeed = Math.min(state.returnSpeed * rampScale, distance / Math.max(dt, 1e-6));
      nextVelX = ux * stepSpeed;
      nextVelZ = uz * stepSpeed;
      nextPosX = posX + nextVelX * dt;
      nextPosZ = posZ + nextVelZ * dt;
      movedPos = true;
      nextHeading = rotateHeadingToward(state.heading, desiredHeading, state.turnRateRadPerSec * dt);
    }
    if (Math.hypot(anchorX - nextPosX, anchorZ - nextPosZ) <= state.postToleranceM) {
      nextPosX = anchorX;
      nextPosZ = anchorZ;
      nextVelX = 0;
      nextVelZ = 0;
      movedPos = true;
      phase = 'idle_scan';
      disengaged = false;
    }
  } else {
    if (anchorDistBefore > state.postToleranceM) {
      const dx = anchorX - posX;
      const dz = anchorZ - posZ;
      const distance = Math.hypot(dx, dz);
      if (distance > 1e-6) {
        const ux = dx / distance;
        const uz = dz / distance;
        const desiredHeading = Math.atan2(uz, ux);
        const rampScale = clamp(distance / 0.7, 0.25, 1);
        const stepSpeed = Math.min(state.returnSpeed * rampScale, distance / Math.max(dt, 1e-6));
        nextVelX = ux * stepSpeed;
        nextVelZ = uz * stepSpeed;
        nextPosX = posX + nextVelX * dt;
        nextPosZ = posZ + nextVelZ * dt;
        movedPos = true;
        nextHeading = rotateHeadingToward(state.heading, desiredHeading, state.turnRateRadPerSec * dt);
      }
    } else {
      nextScanPhase = state.scanPhase + state.scanRateRadPerSec * dt;
      const scanTarget = normalizeAngleRad(
        state.baseHeading + Math.sin(nextScanPhase) * state.scanAmplitudeRad,
      );
      nextHeading = rotateHeadingToward(state.heading, scanTarget, state.turnRateRadPerSec * dt);
    }
  }

  const distanceFromAnchor = movedPos ? Math.hypot(anchorX - nextPosX, anchorZ - nextPosZ) : anchorDistBefore;

  if (into !== undefined) {
    const nextState = into as Mutable<FixedPostState>;
    nextState.phase = phase;
    const mutPos = nextState.position as Mutable<Vec2XZ>;
    mutPos.x = nextPosX;
    mutPos.z = nextPosZ;
    const mutVel = nextState.velocity as Mutable<Vec2XZ>;
    mutVel.x = nextVelX;
    mutVel.z = nextVelZ;
    nextState.heading = nextHeading;
    nextState.scanPhase = nextScanPhase;
    nextState.disengaged = disengaged;

    _intoResult.state = nextState;
    _intoResult.wishVelocity = mutVel;
    _intoResult.heading = nextHeading;
    _intoResult.distanceFromAnchor = distanceFromAnchor;
    _intoResult.disengagedThisStep = disengagedThisStep;
    return _intoResult;
  }

  const nextPos: Vec2XZ = movedPos ? { x: nextPosX, z: nextPosZ } : state.position;
  const nextVel: Vec2XZ = { x: nextVelX, z: nextVelZ };
  const nextState: Mutable<FixedPostState> = { ...state };
  nextState.phase = phase;
  nextState.position = nextPos;
  nextState.velocity = nextVel;
  nextState.heading = nextHeading;
  nextState.scanPhase = nextScanPhase;
  nextState.disengaged = disengaged;

  return {
    state: nextState,
    wishVelocity: nextVel,
    heading: nextHeading,
    distanceFromAnchor,
    disengagedThisStep,
  };
}
