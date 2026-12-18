/**
 * Wall view: the merged wall mesh with its material. Walls cast and receive shadows.
 * The face runs are kept for wall detail placement (pipes, vents, braces).
 */
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { Level } from '../../../../sim/level/schema';
import type { LevelUniforms } from '../uniforms';
import { buildWallGeometry, type FaceRun } from './wallGeometry';
import { createWallMaterial } from './wallMaterial';

export interface WallPart {
  readonly mesh: THREE.Mesh | null;
  readonly runs: readonly FaceRun[];
  dispose(): void;
}

export function createWalls(
  level: Level,
  maps: SurfaceMaps,
  plywood: SurfaceMaps,
  atlas: THREE.Texture,
  uniforms: LevelUniforms,
  detail: boolean,
): WallPart {
  const { geometry, runs } = buildWallGeometry(level);
  if (!geometry) return { mesh: null, runs, dispose() {} };
  const mat = createWallMaterial(maps, plywood, atlas, uniforms, detail);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = 'walls';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    runs,
    dispose() {
      geometry.dispose();
      mat.dispose();
    },
  };
}
