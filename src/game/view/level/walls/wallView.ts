/**
 * Wall view: spatially chunked hex wall meshes sharing one regional tileset material.
 */
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { Level } from '../../../../sim/level';
import { DRAW_ORDER } from '../../wallVisibility/behindMaterials';
import type { TilesetSpec } from '../tilesets';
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
  detail: boolean,
  tileset?: TilesetSpec,
  chunkTiles?: number,
): WallPart {
  const chunks = buildWallChunks(level, tileset, chunkTiles);
  const mat = createWallMaterial(maps, detail, tileset);
  const meshes = chunks.map(({ cx, cz, geometry }) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = `walls-${cx}-${cz}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    // First of all solid things: what the walls cover is drawn right after them.
    mesh.renderOrder = DRAW_ORDER.walls;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    return mesh;
  });
  return {
    meshes,
    mesh: meshes[0] ?? null,
    dispose() {
      for (const c of chunks) c.geometry.dispose();
      mat.dispose();
    },
  };
}
