/**
 * Wall view: the merged wall mesh with its material. Walls cast and receive shadows.
 */
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { Level } from '../../../../sim/level/schema';
import type { LevelUniforms } from '../uniforms';
import { buildWallGeometry } from './wallGeometry';
import { createWallMaterial } from './wallMaterial';

export interface WallPart {
  readonly mesh: THREE.Mesh | null;
  dispose(): void;
}

export function createWalls(
  level: Level,
  maps: SurfaceMaps,
  uniforms: LevelUniforms,
  detail: boolean,
): WallPart {
  const geo = buildWallGeometry(level);
  if (!geo) return { mesh: null, dispose() {} };
  const mat = createWallMaterial(maps, uniforms, detail);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'walls';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
