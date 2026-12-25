/**
 * Per-view uniforms shared by every level material: time, focus, camera azimuth, exit state.
 *
 * All animation reads these, never the wall clock. `lightTime` is `time` for lights that swing or blink,
 * held at 0 with reduced motion or *Reduce flashing*. `time` advances with the simulation
 * (FrameInfo.time); `airTime` is the same but frozen when reduced motion is on, for things that
 * are pure decoration (motes, steam, litter, haze drift). Rain and ripples keep `time`.
 */
import { uniform } from 'three/tsl';
import type { UniformNode } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { FrameInfo } from '../types';
import { WALLS } from './tuning';

export interface LevelUniforms {
  time: UniformNode<'float', number>;
  airTime: UniformNode<'float', number>;
  lightTime: UniformNode<'float', number>;
  focus: UniformNode<'vec3', THREE.Vector3>;
  azimuth: UniformNode<'float', number>;
  /** 0 closed .. 1 open, eased. */
  exitOpen: UniformNode<'float', number>;
  /** 0 normal ripples/rain .. 1 glass-flat still water during Finale Silence beat 480. */
  waterStill: UniformNode<'float', number>;
  /** 0 paint baked on floor .. 1 paint decals hovering above the water during Finale Silence beat 480. */
  paintHover: UniformNode<'float', number>;
}

export function createLevelUniforms(): LevelUniforms {
  return {
    time: uniform(0),
    airTime: uniform(0),
    lightTime: uniform(0),
    focus: uniform(new THREE.Vector3(0, WALLS.focusHeight, 0)),
    azimuth: uniform(0),
    exitOpen: uniform(0),
    waterStill: uniform(0),
    paintHover: uniform(0),
  };
}

/** Copies the frame into the uniforms. No allocation. */
export function syncUniforms(
  u: LevelUniforms,
  frame: FrameInfo,
  reducedMotion: boolean,
  exitOpen: boolean,
  calm = reducedMotion,
): void {
  u.time.value = frame.time;
  u.lightTime.value = calm ? 0 : frame.time;
  if (!reducedMotion) u.airTime.value = frame.time;
  u.focus.value.set(frame.focus.x, WALLS.focusHeight, frame.focus.z);
  u.azimuth.value = frame.azimuth;
  const target = exitOpen ? 1 : 0;
  u.exitOpen.value += (target - u.exitOpen.value) * Math.min(1, frame.dt * 3);
}
