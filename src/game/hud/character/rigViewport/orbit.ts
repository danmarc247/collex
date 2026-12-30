/** Orbit of the preview camera: yaw and pitch from drag, keys and gamepad, damped or at once. */

import type * as THREE from 'three/webgpu';
import { clamp, finiteOr } from './numbers';

export const DEFAULT_ORBIT_YAW = 0.36;
export const DEFAULT_ORBIT_PITCH = 0.12;
export const MIN_ORBIT_PITCH = -0.45;
export const MAX_ORBIT_PITCH = 0.6;
export const DEFAULT_ORBIT_DISTANCE = 3.85;
export const ORBIT_CAMERA_TARGET_Y = 1.055;

export interface RigOrbitOptions {
  initialYaw?: number;
  initialPitch?: number;
  minPitch?: number;
  maxPitch?: number;
  distance?: number;
  reducedMotion?: boolean;
  dragSensitivity?: number;
  keySpeed?: number;
  gamepadSpeed?: number;
  gamepadDeadzone?: number;
  damping?: number;
}

export interface KeyOrbitInputObj {
  left?: boolean;
  right?: boolean;
  up?: boolean;
  down?: boolean;
  q?: boolean;
  e?: boolean;
  ArrowLeft?: boolean;
  ArrowRight?: boolean;
  ArrowUp?: boolean;
  ArrowDown?: boolean;
  KeyQ?: boolean;
  KeyE?: boolean;
  yawDir?: number;
  pitchDir?: number;
}

export type KeyOrbitInput = KeyOrbitInputObj | ReadonlySet<string>;

export interface RigOrbitState {
  readonly yaw: number;
  readonly pitch: number;
  readonly targetYaw: number;
  readonly targetPitch: number;
  readonly distance: number;
  readonly reducedMotion: boolean;
  readonly isSettled: boolean;
  setReducedMotion(enabled: boolean): void;
  dragDelta(dx: number, dy: number, reducedMotionOverride?: boolean): void;
  stepKeyOrbit(input: KeyOrbitInput, dt: number, reducedMotionOverride?: boolean): void;
  stepGamepadOrbit(stickX: number, stickY: number, dt: number, reducedMotionOverride?: boolean): void;
  resetOrbit(reducedMotionOverride?: boolean): void;
  stepDampedOrbit(dt: number, reducedMotionOverride?: boolean): void;
  /** `turn`: radians added to the yaw for this picture only. */
  applyToCamera(
    camera: THREE.PerspectiveCamera,
    targetX?: number,
    targetY?: number,
    targetZ?: number,
    turn?: number,
  ): void;
}

/**
 * Pure orbital yaw/pitch camera state controller for K-04.
 * Zero per-call allocations; supports pointer drag, Arrow/Q/E keyboard, gamepad right-stick,
 * exponential damping, and instant `reducedMotion` snapping.
 */
export function createRigOrbitState(options: RigOrbitOptions = {}): RigOrbitState {
  const minPitch = finiteOr(options.minPitch, MIN_ORBIT_PITCH);
  const maxPitch = Math.max(minPitch, finiteOr(options.maxPitch, MAX_ORBIT_PITCH));
  const initYaw = finiteOr(options.initialYaw, DEFAULT_ORBIT_YAW);
  const initPitch = clamp(finiteOr(options.initialPitch, DEFAULT_ORBIT_PITCH), minPitch, maxPitch);
  const distance = Math.max(0.8, finiteOr(options.distance, DEFAULT_ORBIT_DISTANCE));
  const dragSensitivity = finiteOr(options.dragSensitivity, 0.0085);
  const keySpeed = finiteOr(options.keySpeed, 2.2);
  const gamepadSpeed = finiteOr(options.gamepadSpeed, 2.6);
  const gamepadDeadzone = clamp(finiteOr(options.gamepadDeadzone, 0.16), 0, 0.9);
  const damping = Math.max(0.1, finiteOr(options.damping, 14));

  let yaw = initYaw;
  let pitch = initPitch;
  let targetYaw = initYaw;
  let targetPitch = initPitch;
  let reducedMotion = Boolean(options.reducedMotion);

  const snapIfReduced = (override?: boolean): void => {
    if (override ?? reducedMotion) {
      yaw = targetYaw;
      pitch = targetPitch;
    }
  };

  return {
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    get targetYaw() {
      return targetYaw;
    },
    get targetPitch() {
      return targetPitch;
    },
    get distance() {
      return distance;
    },
    get reducedMotion() {
      return reducedMotion;
    },
    get isSettled() {
      return Math.abs(targetYaw - yaw) < 1e-4 && Math.abs(targetPitch - pitch) < 1e-4;
    },
    setReducedMotion(enabled) {
      reducedMotion = Boolean(enabled);
      if (reducedMotion) {
        yaw = targetYaw;
        pitch = targetPitch;
      }
    },
    dragDelta(dx, dy, reducedMotionOverride) {
      const sdx = Number.isFinite(dx) ? dx : 0;
      const sdy = Number.isFinite(dy) ? dy : 0;
      if (sdx === 0 && sdy === 0) return;
      targetYaw += sdx * dragSensitivity;
      targetPitch = clamp(targetPitch + sdy * dragSensitivity, minPitch, maxPitch);
      snapIfReduced(reducedMotionOverride);
    },
    stepKeyOrbit(input, dt, reducedMotionOverride) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      let yawDir = 0;
      let pitchDir = 0;

      if (input instanceof Set) {
        const negYaw = input.has('ArrowLeft') || input.has('KeyQ') || input.has('q') || input.has('Q');
        const posYaw = input.has('ArrowRight') || input.has('KeyE') || input.has('e') || input.has('E');
        const negPitch = input.has('ArrowUp');
        const posPitch = input.has('ArrowDown');
        yawDir = (posYaw ? 1 : 0) - (negYaw ? 1 : 0);
        pitchDir = (posPitch ? 1 : 0) - (negPitch ? 1 : 0);
      } else {
        const obj = input as KeyOrbitInputObj;
        if (typeof obj.yawDir === 'number' && Number.isFinite(obj.yawDir)) {
          yawDir = clamp(obj.yawDir, -1, 1);
        } else {
          const negYaw = Boolean(obj.left || obj.q || obj.ArrowLeft || obj.KeyQ);
          const posYaw = Boolean(obj.right || obj.e || obj.ArrowRight || obj.KeyE);
          yawDir = (posYaw ? 1 : 0) - (negYaw ? 1 : 0);
        }
        if (typeof obj.pitchDir === 'number' && Number.isFinite(obj.pitchDir)) {
          pitchDir = clamp(obj.pitchDir, -1, 1);
        } else {
          const negPitch = Boolean(obj.up || obj.ArrowUp);
          const posPitch = Boolean(obj.down || obj.ArrowDown);
          pitchDir = (posPitch ? 1 : 0) - (negPitch ? 1 : 0);
        }
      }

      if (yawDir === 0 && pitchDir === 0) return;
      const safeDt = Math.min(dt, 0.1);
      targetYaw += yawDir * keySpeed * safeDt;
      targetPitch = clamp(targetPitch + pitchDir * keySpeed * safeDt, minPitch, maxPitch);
      snapIfReduced(reducedMotionOverride);
    },
    stepGamepadOrbit(stickX, stickY, dt, reducedMotionOverride) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      const sx = Number.isFinite(stickX) ? clamp(stickX, -1, 1) : 0;
      const sy = Number.isFinite(stickY) ? clamp(stickY, -1, 1) : 0;
      const mag = Math.hypot(sx, sy);
      if (mag <= gamepadDeadzone) return;

      const scale = Math.min(1, (mag - gamepadDeadzone) / (1 - gamepadDeadzone)) / mag;
      const safeDt = Math.min(dt, 0.1);
      targetYaw += sx * scale * gamepadSpeed * safeDt;
      targetPitch = clamp(targetPitch + sy * scale * gamepadSpeed * safeDt, minPitch, maxPitch);
      snapIfReduced(reducedMotionOverride);
    },
    resetOrbit(reducedMotionOverride) {
      targetYaw = initYaw;
      targetPitch = initPitch;
      snapIfReduced(reducedMotionOverride);
    },
    stepDampedOrbit(dt, reducedMotionOverride) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      if (reducedMotionOverride ?? reducedMotion) {
        yaw = targetYaw;
        pitch = targetPitch;
        return;
      }
      const safeDt = Math.min(dt, 0.1);
      const alpha = 1 - Math.exp(-damping * safeDt);
      const dyaw = targetYaw - yaw;
      const dpitch = targetPitch - pitch;
      yaw = Math.abs(dyaw) < 1e-6 ? targetYaw : yaw + dyaw * alpha;
      pitch = clamp(Math.abs(dpitch) < 1e-6 ? targetPitch : pitch + dpitch * alpha, minPitch, maxPitch);
    },
    applyToCamera(camera, targetX = 0, targetY = ORBIT_CAMERA_TARGET_Y, targetZ = 0, turn = 0) {
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const sinY = Math.sin(yaw + turn);
      const cosY = Math.cos(yaw + turn);
      camera.position.set(
        targetX + distance * cosP * sinY,
        targetY + distance * sinP,
        targetZ + distance * cosP * cosY,
      );
      camera.lookAt(targetX, targetY, targetZ);
    },
  };
}
