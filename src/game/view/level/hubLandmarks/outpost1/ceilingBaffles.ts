import { castModel } from '../../../actors/foundry';
/** Watertight black ceiling outside the hex grid, one instanced draw call. */

import * as THREE from 'three/webgpu';
import type { BuildKit } from '../buildKit';
import { cellToWorld } from '../cells';
import { CEILING_BAFFLE_SPECS } from '../outpost1.data';

export function buildCeilingBaffles({
  trackGeo,
  trackMat,
  mat4,
  quat,
  pos,
  scl,
}: BuildKit): THREE.InstancedMesh {
  const baffleGeo = trackGeo(castModel('d7_baffle'));
  const baffleMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      color: 0x05070a,
    }),
  );
  baffleMat.name = 'hub_ceiling_baffles_mat';

  const ceilingBafflesMesh = new THREE.InstancedMesh(baffleGeo, baffleMat, CEILING_BAFFLE_SPECS.length);
  ceilingBafflesMesh.name = 'hub_ceiling_baffles';
  ceilingBafflesMesh.castShadow = false;
  ceilingBafflesMesh.receiveShadow = false;

  quat.identity();
  CEILING_BAFFLE_SPECS.forEach((baffle, idx) => {
    const wPos = cellToWorld(baffle.cellX, baffle.cellZ);
    pos.set(wPos.x, 2.67, wPos.z);
    scl.set(baffle.width, 1, baffle.depth);
    mat4.compose(pos, quat, scl);
    ceilingBafflesMesh.setMatrixAt(idx, mat4);
  });
  ceilingBafflesMesh.instanceMatrix.needsUpdate = true;
  ceilingBafflesMesh.computeBoundingSphere();
  return ceilingBafflesMesh;
}
