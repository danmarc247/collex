/** The last arena opens onto daylight: slabs with round openings, a view behind them, low walls in front. */

import { positionLocal, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Level } from '../../../../sim/level';
import { volume } from '../../atmosphere';
import type { LevelUniforms } from '../uniforms';
import { createSlabMaterial, createViewMaterial } from './hallMaterials';
import { HALL, isFinaleArena } from './layout';
import { buildHallGeometry } from './slabGeometry';

export interface FinaleHall {
  readonly group: THREE.Group;
  /** Draws the walls as a curb. Their shadows keep the full height, so the light on the floor stays. */
  lowerWalls(material: THREE.MeshStandardNodeMaterial): void;
  dispose(): void;
}

/** Two draw calls. Null in every other level. */
export function createFinaleHall(parent: THREE.Object3D, level: Level, u: LevelUniforms): FinaleHall | null {
  if (!isFinaleArena(level)) return null;
  const group = new THREE.Group();
  group.name = 'finale_daylight';
  const { x, z } = HALL.centre;
  const height = HALL.viewTop - HALL.ground;
  const ring = volume('shore')
    .scale(HALL.view, height, HALL.view)
    .translate(x, HALL.ground + height / 2, z);
  const slabs = new THREE.Mesh(buildHallGeometry(), createSlabMaterial());
  slabs.name = 'finale_slabs';
  const view = new THREE.Mesh(ring, createViewMaterial(u));
  view.name = 'finale_view';
  for (const m of [slabs, view]) {
    // Around the whole arena, and moved by the shader: a check against its box never helps.
    m.frustumCulled = false;
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  parent.add(group);
  return {
    group,
    lowerWalls(material) {
      const away = positionLocal.xz.sub(vec2(x, z)).length();
      const top = away.greaterThan(HALL.curbEnd).select(HALL.ground, HALL.curb);
      material.positionNode = vec3(positionLocal.x, positionLocal.y.min(top), positionLocal.z);
      material.castShadowPositionNode = positionLocal;
      material.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      for (const m of [slabs, view]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
