/**
 * Accelerated BVH collision & raycast module (`three-mesh-bvh@0.10.1`).
 *
 * Patches Three.js BufferGeometry & Mesh prototypes once at startup so every floor and wall
 * mesh gets an O(log N) bounding-volume hierarchy for ground picking, line-of-sight, and
 * mesh collision queries across 6–12x macro hex maps.
 */
import * as THREE from 'three/webgpu';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import { markUsed } from '../libraryRegistry';

let installed = false;

export function installBvh(): void {
  if (installed) return;
  installed = true;
  const proto = THREE.BufferGeometry.prototype as THREE.BufferGeometry & {
    computeBoundsTree?: typeof computeBoundsTree;
    disposeBoundsTree?: typeof disposeBoundsTree;
  };
  proto.computeBoundsTree = computeBoundsTree;
  proto.disposeBoundsTree = disposeBoundsTree;
  THREE.Mesh.prototype.raycast = acceleratedRaycast;
}

/** Builds a BVH acceleration tree on a static mesh geometry (floor, walls, landmarks). */
export function buildMeshBvh(geo: THREE.BufferGeometry): void {
  markUsed('three-mesh-bvh');
  installBvh();
  const g = geo as THREE.BufferGeometry & { computeBoundsTree?: () => void };
  if (typeof g.computeBoundsTree === 'function' && geo.attributes.position) {
    g.computeBoundsTree();
  }
}

/** Disposes a geometry's BVH tree cleanly before geometry.dispose(). */
export function disposeMeshBvh(geo: THREE.BufferGeometry): void {
  const g = geo as THREE.BufferGeometry & { disposeBoundsTree?: () => void };
  if (typeof g.disposeBoundsTree === 'function') {
    g.disposeBoundsTree();
  }
}
