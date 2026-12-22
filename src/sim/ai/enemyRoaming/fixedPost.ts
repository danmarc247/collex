/** fixed_post: guards an anchor, sweeps its view and returns to the post. */

import { clamp, distXZ, moveToward, normalizeAngleRad, rotateHeadingToward } from './motion';
import { ROAMING_STEP_S, ROAMING_TUNING } from './tuning.data';
import type { Vec2XZ } from './types';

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
