/**
 * Wall view: spatially chunked hex wall meshes sharing one regional tileset material.
 */
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { Level } from '../../../../sim/level/schema';
import type { TilesetSpec } from '../tilesets';
import type { LevelUniforms } from '../uniforms';
import { buildWallChunks } from './wallGeometry';
import { createWallMaterial } from './wallMaterial';

export interface WallPart {
  readonly meshes: THREE.Mesh[];
  /** First chunk mesh for backward compatibility; prefer `meshes`. */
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
  const chunks = buildWallChunks(level, tileset);
  if (chunks.length === 0) return { meshes: [], mesh: null, dispose() {} };
  const mat = createWallMaterial(maps, uniforms, detail, tileset);
  const meshes = chunks.map(({ cx, cz, geometry }) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = `walls-${cx}-${cz}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    return mesh;
  });
  return {
    meshes,
    mesh: meshes[0] ?? null,
    dispose() {
      for (const m of meshes) m.geometry.dispose();
      mat.dispose();
    },
  };
}
