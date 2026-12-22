/**
 * Model files store positions and normals as small integers that stand for -1 to 1. Moving or scaling
 * such a geometry writes back into the same integers, and everything beyond 1 m wraps around. Convert it
 * with this function before `applyMatrix4`, `translate` or `scale`.
 */

import * as THREE from 'three/webgpu';

/** Turns the position and normal of `geometry` into plain floats, in place. */
export function floatGeometry(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const name of ['position', 'normal'] as const) {
    const from = geometry.getAttribute(name);
    if (!from || (from.array instanceof Float32Array && !('isInterleavedBufferAttribute' in from))) continue;
    const to = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++) {
      to[i * 3] = from.getX(i);
      to[i * 3 + 1] = from.getY(i);
      to[i * 3 + 2] = from.getZ(i);
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  return geometry;
}
