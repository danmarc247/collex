/** Ceramic crests and broken orbital markings. Both share the support equipment finish. */

import * as THREE from 'three/webgpu';
import type { FigureBatches } from './figureBatches';
import { castModel } from './foundry';
import { createHardwareMaterial } from './prop-geo';

export const BOSS_CROWN = 'boss-rorschach-crown';
export const ELITE_FILIGREE = 'elite-filigree-shards';

export interface OrnamentLibrary {
  readonly crownGeometry: THREE.BufferGeometry;
  readonly filigreeGeometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  /** Empty nodes that place an ornament on a figure; it is drawn instanced under the node's name. */
  bossCrown(): THREE.Object3D;
  eliteFiligree(): THREE.Object3D;
  dispose(): void;
}

export function addOrnamentBatches(batches: FigureBatches, ornaments: OrnamentLibrary, capacity: number) {
  batches.add({
    key: BOSS_CROWN,
    geometry: ornaments.crownGeometry,
    material: ornaments.material,
    capacity: 8,
  });
  batches.add({
    key: ELITE_FILIGREE,
    geometry: ornaments.filigreeGeometry,
    material: ornaments.material,
    capacity: capacity,
  });
}
export function createOrnamentLibrary(compact = false): OrnamentLibrary {
  const crownGeo = castModel('crown');
  const filigreeGeo = castModel(compact ? 'small_elite' : 'elite');
  const mat = createHardwareMaterial();
  mat.name = 'enemy-ornaments';

  const node = (name: string, y: number) => {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.y = y;
    return o;
  };
  return {
    crownGeometry: crownGeo,
    filigreeGeometry: filigreeGeo,
    material: mat,
    bossCrown: () => node(BOSS_CROWN, 1.55),
    eliteFiligree: () => node(ELITE_FILIGREE, 0),
    dispose() {
      crownGeo.dispose();
      filigreeGeo.dispose();
      mat.dispose();
    },
  };
}
