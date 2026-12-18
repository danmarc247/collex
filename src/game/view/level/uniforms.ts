/**
 * Per-view uniforms shared by every level material: time, focus, camera azimuth, exit state.
 *
 * All animation reads these, never the wall clock. `time` advances with the simulation
 * (FrameInfo.time); `airTime` is the same but frozen when reduced motion is on, for things that
 * are pure decoration (motes, steam, litter, haze drift). Rain and ripples keep `time`.
 */
import { uniform } from 'three/tsl';
import type { UniformNode } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { FrameInfo } from '../types';
import { LIGHTNING, WALLS } from './tuning';

export interface LevelUniforms {
  time: UniformNode<'float', number>;
  airTime: UniformNode<'float', number>;
  focus: UniformNode<'vec3', THREE.Vector3>;
  azimuth: UniformNode<'float', number>;
  /** 0 closed .. 1 open, eased. */
  exitOpen: UniformNode<'float', number>;
  /** Lightning flash 0..1 (rare, deterministic by tick; always 0 with reduced motion). */
  lightning: UniformNode<'float', number>;
}

export function createLevelUniforms(): LevelUniforms {
  return {
    time: uniform(0),
    airTime: uniform(0),
    focus: uniform(new THREE.Vector3(0, WALLS.focusHeight, 0)),
    azimuth: uniform(0),
    exitOpen: uniform(0),
    lightning: uniform(0),
  };
}

/** Copies the frame into the uniforms. No allocation. */
export function syncUniforms(
  u: LevelUniforms,
  frame: FrameInfo,
  reducedMotion: boolean,
  exitOpen: boolean,
): void {
  u.time.value = frame.time;
  if (!reducedMotion) u.airTime.value = frame.time;
  u.focus.value.set(frame.focus.x, WALLS.focusHeight, frame.focus.z);
  u.azimuth.value = frame.azimuth;
  const target = exitOpen ? 1 : 0;
  u.exitOpen.value += (target - u.exitOpen.value) * Math.min(1, frame.dt * 3);
  u.lightning.value = reducedMotion ? 0 : lightningAt(frame.tick);
}

function mixHash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Lightning flash at a simulation tick: time is cut into windows; some windows (never the
 * first) hold one double-stroke flash at a hashed offset. Pure function of the tick.
 */
export function lightningAt(tick: number): number {
  const win = Math.floor(tick / LIGHTNING.window);
  if (win <= 0 || mixHash(win) > LIGHTNING.chance) return 0;
  const offset = Math.floor(mixHash(win * 7 + 3) * (LIGHTNING.window - LIGHTNING.length));
  const t = tick - win * LIGHTNING.window - offset;
  if (t < 0 || t > LIGHTNING.length) return 0;
  const first = Math.exp(-t / 3);
  const second = t >= LIGHTNING.gap ? 0.75 * Math.exp(-(t - LIGHTNING.gap) / 7) : 0;
  return Math.min(1, first + second);
}
