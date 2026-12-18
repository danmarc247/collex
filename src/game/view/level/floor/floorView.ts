/**
 * Floor view: builds one mesh per surface kind of the level, each with its floor material,
 * plus the decal map and wall field they share. Floors receive shadows and never cast them.
 */
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { SurfaceId } from '../../../../engine/assets/manifest';
import { type Level, Surface } from '../../../../sim/level/schema';
import type { PaintLayer } from '../paint/paintLayer';
import { FLOOR } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import type { DecalMap } from './decalMap';
import { buildFloorGeometry, floorKinds } from './floorGeometry';
import { createFloorMaterial } from './floorMaterial';

export interface FloorPart {
  readonly meshes: THREE.Mesh[];
  dispose(): void;
}

export interface FloorShared {
  decals: DecalMap;
  field: THREE.DataTexture;
  atlas: THREE.Texture;
}

export function createFloor(
  level: Level,
  maps: ReadonlyMap<SurfaceId, SurfaceMaps>,
  paint: PaintLayer,
  uniforms: LevelUniforms,
  detail: boolean,
  shared: FloorShared,
): FloorPart {
  const meshes: THREE.Mesh[] = [];
  for (const kind of floorKinds(level)) {
    const look = FLOOR[kind] ?? FLOOR[Surface.CONCRETE];
    const set = look ? maps.get(look.set) : undefined;
    const geo = buildFloorGeometry(level, kind);
    if (!look || !set || !geo) {
      geo?.dispose();
      continue;
    }
    const mat = createFloorMaterial({
      maps: set,
      mapsB: look.setB ? (maps.get(look.setB) ?? null) : null,
      look,
      paint,
      uniforms,
      detail,
      flooded: kind === Surface.FLOODED,
      field: shared.field,
      decals: shared.decals.texture,
      atlas: shared.atlas,
      level,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `floor-${kind}`;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    meshes.push(mesh);
  }
  return {
    meshes,
    dispose() {
      for (const m of meshes) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    },
  };
}
