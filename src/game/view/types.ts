import type * as THREE from 'three/webgpu';
import type { Quality } from '../../engine/quality';
import type { SimEvent } from '../../sim/events';
import type { Sim } from '../../sim/sim';

/** Shared by all view modules. Views read the simulation and never write to it. */
export interface ViewContext {
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  quality: Quality;
  /** True with ?test=1: no wall clock, no unseeded randomness, alpha is always 1. */
  testMode: boolean;
  reducedMotion: boolean;
  /** Toggle for 3D floating combat numbers and special event text (Settings). */
  combatText?: boolean;
}

export interface FrameInfo {
  /** Simulation tick of the newest step. */
  tick: number;
  /** 0..1 between the last two steps (1 in test mode). */
  alpha: number;
  /** Deterministic time in seconds: (tick - 1 + alpha) / 60. Use it for all animation. */
  time: number;
  /** Seconds since the previous rendered frame (1/60 in test mode). */
  dt: number;
  /** Interpolated player position: the camera focus. */
  focus: { x: number; z: number };
  /** Camera azimuth in radians. */
  azimuth: number;
}

/** A view module: built for one level, updated once per rendered frame, disposed on level change. */
export interface View {
  /**
   * @param sim read-only
   * @param events simulation events since the previous rendered frame, in order
   */
  update(sim: Sim, events: readonly SimEvent[], frame: FrameInfo): void;
  dispose(): void;
}
