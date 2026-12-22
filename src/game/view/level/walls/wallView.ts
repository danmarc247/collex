/**
 * Wall view: spatially chunked hex wall meshes sharing one regional tileset material.
 */
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import { buildMeshBvh } from '../../../../engine/physics/bvh';
import type { Level } from '../../../../sim/level';
import type { FrameInfo } from '../../types';
import { DRAW_ORDER } from '../../wallVisibility/behindMaterials';
import { cutStrength } from '../../wallVisibility/cutStrength';
import { cutsWalls, wallVisibility } from '../../wallVisibility/mode';
import type { TilesetSpec } from '../tilesets';
import type { LevelUniforms } from '../uniforms';
import { buildWallChunks, type WallChunkGeometry, wallHeight } from './wallGeometry';
import { createWallMaterial } from './wallMaterial';

export interface WallPart {
  readonly meshes: THREE.Mesh[];
  /** First chunk mesh for backward compatibility; prefer `meshes`. */
  readonly mesh: THREE.Mesh | null;
  /** Follows the wall trial (`wallVisibility`): swaps geometry and material when the mode changes. */
  update(eye: THREE.Vector3, frame: FrameInfo): void;
  dispose(): void;
}

export function createWalls(
  level: Level,
  maps: SurfaceMaps,
  uniforms: LevelUniforms,
  detail: boolean,
  tileset?: TilesetSpec,
  chunkTiles?: number,
): WallPart {
  const top = wallHeight(level, 0, 0, tileset);
  const strength = uniform(1);
  const build = (cut: boolean) => ({
    chunks: buildWallChunks(level, tileset, chunkTiles, cut),
    mat: createWallMaterial(maps, uniforms, detail, tileset, cut ? { top, strength } : null),
  });
  const built = new Map<boolean, ReturnType<typeof build>>();
  const variant = (cut: boolean) => {
    const v = built.get(cut) ?? build(cut);
    built.set(cut, v);
    return v;
  };
  let mode = wallVisibility();
  const first = variant(cutsWalls(mode));
  const meshes = first.chunks.map(({ cx, cz, geometry }) => {
    const mesh = new THREE.Mesh(geometry, first.mat);
    mesh.name = `walls-${cx}-${cz}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    return mesh;
  });
  const apply = () => {
    const v = variant(cutsWalls(mode));
    meshes.forEach((mesh, i) => {
      mesh.geometry = (v.chunks[i] as WallChunkGeometry).geometry;
      mesh.material = v.mat;
      mesh.renderOrder = mode === 'outline' ? DRAW_ORDER.walls : 0;
    });
  };
  apply();
  return {
    meshes,
    mesh: meshes[0] ?? null,
    update(eye, frame) {
      const next = wallVisibility();
      if (next !== mode) {
        mode = next;
        apply();
        for (const m of meshes) buildMeshBvh(m.geometry);
      }
      if (cutsWalls(mode))
        strength.value = cutStrength(strength.value, mode, level, top, eye, frame.focus, frame.dt);
    },
    dispose() {
      for (const v of built.values()) {
        for (const c of v.chunks) c.geometry.dispose();
        v.mat.dispose();
      }
    },
  };
}
