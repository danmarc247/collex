/**
 * Floor view: builds one mesh per surface kind of the level, each with its floor material.
 * Floors receive shadows and never cast them.
 *
 * With a regional tileset every kind lies on the tileset's matched PBR floor scan
 * (`TILESET_FLOOR`, preloaded through `neededSets` -> `loadSurface`), while surface kinds still
 * differ in water treatment (flooded, puddle bias). Without a tileset, each kind falls back to
 * its own entry in `FLOOR`.
 */
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { SurfaceId } from '../../../../engine/assets/manifest';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import { type Level, Surface } from '../../../../sim/level';
import type { PaintLayer } from '../paint/paintLayer';
import type { TilesetSpec } from '../tilesets';
import { FLOOR } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { buildFloorChunks, floorKinds } from './floorGeometry';
import { createFloorMaterial } from './floorMaterial';
import { floorMeanColor, TILESET_FLOOR } from './floorSurfaces';
import { createWearMask } from './wearMask';

export interface FloorPart {
  readonly meshes: THREE.Mesh[];
  dispose(): void;
}

export function createFloor(
  level: Level,
  maps: ReadonlyMap<SurfaceId, SurfaceMaps>,
  paint: PaintLayer,
  uniforms: LevelUniforms,
  detail: boolean,
  tileset?: TilesetSpec,
  chunkTiles?: number,
): FloorPart {
  const meshes: THREE.Mesh[] = [];
  const materials: THREE.Material[] = [];
  const surfaceLook = tileset ? TILESET_FLOOR[tileset.id] : undefined;
  const surfaceMaps = surfaceLook ? maps.get(surfaceLook.set) : undefined;
  const surface =
    surfaceLook && surfaceMaps ? { look: surfaceLook, mean: floorMeanColor(surfaceLook.set) } : undefined;
  const wear = detail && surface ? createWearMask(level) : undefined;
  for (const kind of floorKinds(level)) {
    const look = FLOOR[kind] ?? FLOOR[Surface.CONCRETE];
    const kindMaps = surfaceMaps ?? (look ? maps.get(look.set) : undefined);
    const chunks = buildFloorChunks(level, kind, chunkTiles);
    if (!look || !kindMaps || chunks.length === 0) {
      for (const c of chunks) c.geometry.dispose();
      continue;
    }
    const mat = createFloorMaterial({
      maps: kindMaps,
      look,
      paint,
      uniforms,
      detail,
      flooded: kind === Surface.FLOODED,
      surfaceKind: kind,
      tileset,
      surface,
      wear,
    });
    materials.push(mat);
    for (const { cx, cz, geometry } of chunks) {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.name = `floor-${kind}-${cx}-${cz}`;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.frustumCulled = true;
      freezeStaticSubtree(mesh);
      meshes.push(mesh);
    }
  }
  return {
    meshes,
    dispose() {
      for (const m of meshes) m.geometry.dispose();
      for (const mat of materials) mat.dispose();
      wear?.texture.dispose();
    },
  };
}
