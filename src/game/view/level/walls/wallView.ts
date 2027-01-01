/**
 * Wall view: spatially chunked hex wall meshes with vertical sides and unlit ceiling caps split
 * into separate meshes so ceiling void pixels never execute PBR wall shaders.
 */
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Level } from '../../../../sim/level';
import { DRAW_ORDER } from '../../wallVisibility/behindMaterials';
import { createLowWalls, lowHeight, lowShareNode, placeLowWalls } from '../../wallVisibility/lowWalls';
import { isFinaleArena } from '../finaleHall/layout';
import type { TilesetSpec } from '../tilesets';
import type { LevelUniforms } from '../uniforms';
import { buildSplitWallChunks, wallHeight } from './wallGeometry';
import { createWallCapMaterial, createWallMaterial } from './wallMaterial';

export interface WallPart {
  readonly meshes: THREE.Mesh[];
  /** First vertical wall chunk mesh for backward compatibility; prefer `meshes`. */
  readonly mesh: THREE.Mesh | null;
  /** Both shared materials (vertical sides and ceiling caps) for scene overrides like `lowerWalls`. */
  readonly materials: readonly THREE.NodeMaterial[];
  heightAt(x: number, z: number): number;
  /** Lowers the walls between the camera and the player. */
  update(eye: THREE.Vector3, player: { readonly x: number; readonly z: number }, calm: boolean): void;
  dispose(): void;
}

export function createWalls(
  level: Level,
  maps: SurfaceMaps,
  detail: boolean,
  tileset?: TilesetSpec,
  chunkTiles?: number,
  /** World map of the floor (`createFloorMask`). With it, faces whose foot is hidden take the colour of the wall tops. */
  floorMask?: THREE.DataTexture,
  uniforms?: LevelUniforms,
): WallPart {
  const low = createLowWalls();
  const top = wallHeight(level, 0, 0, tileset);
  // The last arena has a curb instead of walls.
  const foot = floorMask && {
    mask: floorMask,
    level,
    low: isFinaleArena(level) ? undefined : lowShareNode(low),
  };
  const chunks = buildSplitWallChunks(level, tileset, chunkTiles);
  const sideMat = createWallMaterial(maps, detail, tileset, undefined, foot, uniforms);
  const capMat = createWallCapMaterial(tileset, foot);
  const meshes: THREE.Mesh[] = [];
  let firstSide: THREE.Mesh | null = null;
  for (const { cx, cz, sideGeometry, capGeometry } of chunks) {
    if (sideGeometry) {
      const side = new THREE.Mesh(sideGeometry, sideMat);
      side.name = `walls-side-${cx}-${cz}`;
      side.castShadow = true;
      side.receiveShadow = true;
      side.frustumCulled = true;
      // First of all solid things: what the walls cover is drawn right after them.
      side.renderOrder = DRAW_ORDER.walls;
      freezeStaticSubtree(side);
      firstSide ??= side;
      meshes.push(side);
    }
    if (capGeometry) {
      const cap = new THREE.Mesh(capGeometry, capMat);
      cap.name = `walls-cap-${cx}-${cz}`;
      cap.castShadow = true;
      cap.receiveShadow = false;
      cap.frustumCulled = true;
      cap.renderOrder = DRAW_ORDER.walls;
      freezeStaticSubtree(cap);
      meshes.push(cap);
    }
  }
  return {
    meshes,
    mesh: firstSide ?? meshes[0] ?? null,
    materials: [sideMat, capMat],
    heightAt: (x, z) => lowHeight(low, x, z, top),
    update: (eye, player, calm) => placeLowWalls(low, eye, player, top, calm, level),
    dispose() {
      for (const c of chunks) {
        c.sideGeometry?.dispose();
        c.capGeometry?.dispose();
      }
      sideMat.dispose();
      capMat.dispose();
    },
  };
}
