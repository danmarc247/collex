/**
 * Wall view: the merged hex wall mesh with its regional tileset material.
 */
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { Level } from '../../../../sim/level/schema';
import type { TilesetSpec } from '../tilesets';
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
  tileset?: TilesetSpec,
): WallPart {
  const geo = buildWallGeometry(level, tileset);
  if (!geo) return { mesh: null, dispose() {} };
  const mat = createWallMaterial(maps, uniforms, detail, tileset);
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
