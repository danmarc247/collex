import type * as THREE from 'three/webgpu';
import type { CameraRig } from '../camera';
import type { Viewport } from './types';

/** A point on the canvas in CSS pixels. `ok` is false behind the far plane or the camera. */
export interface ScreenPoint {
  x: number;
  y: number;
  ok: boolean;
}

/** Projects a point of the world onto the canvas. The result is reused: read it before the next call. */
export type Project = (rig: CameraRig, x: number, y: number, z: number, vp: Viewport) => ScreenPoint;

/** `v3` is the scratch vector of the caller, so this file needs three only for its type. */
export function createProjector(v3: THREE.Vector3): Project {
  const point: ScreenPoint = { x: 0, y: 0, ok: false };
  return (rig, x, y, z, vp) => {
    v3.set(x, y, z).project(rig.camera);
    point.x = (v3.x * 0.5 + 0.5) * vp.w;
    point.y = (-v3.y * 0.5 + 0.5) * vp.h;
    point.ok = v3.z < 1;
    return point;
  };
}
