/** Which arm of a body is the heavy one: its pose keeps that arm for the blow (../stance). */
import * as THREE from 'three/webgpu';
import type { KitPart } from './motion';

const _size = new THREE.Vector3();

/** 1 left, -1 right. By the room its arms take up, hands and tools included; the right one if they are alike. */
export function heavySide(parts: readonly KitPart[], geometries: readonly THREE.BufferGeometry[]): 1 | -1 {
  let left = 0;
  let right = 0;
  for (const part of parts) {
    if (!/^(upper|lower)arm[lr]$/.test(part.bone)) continue;
    const geometry = geometries[Number(part.key.split(':')[2])];
    if (!geometry) continue;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const { x, y, z } = (geometry.boundingBox as THREE.Box3).getSize(_size);
    const room = x * y * z * Math.abs(part.local.determinant());
    if (part.bone.endsWith('l')) left += room;
    else right += room;
  }
  return left > right * 1.15 ? 1 : -1;
}
