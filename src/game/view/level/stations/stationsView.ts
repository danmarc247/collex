/**
 * Stations view: all station landmarks of the level merged into ONE static mesh (kit material).
 * Their animated parts (exit ring, beacon, on-air light) animate in the shader.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import type { Level } from '../../../../sim/level/schema';
import { PartKit } from '../kit/partKit';
import { STATION_BUILDERS } from './stationBuilders';

export interface StationsPart {
  readonly mesh: THREE.Mesh | null;
  dispose(): void;
}

export function createStations(level: Level, material: THREE.Material): StationsPart {
  if (level.stations.length === 0) return { mesh: null, dispose() {} };
  const geos: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  for (const s of level.stations) {
    const k = new PartKit();
    STATION_BUILDERS[s.kind](k);
    const g = k.build();
    m.makeRotationY((s.rot * Math.PI) / 2).setPosition(s.x, 0, s.z);
    g.applyMatrix4(m);
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!merged) return { mesh: null, dispose() {} };
  merged.computeBoundingSphere();
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'stations';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    dispose() {
      merged.dispose();
    },
  };
}
