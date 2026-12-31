import { castModel } from '../../../actors/foundry';
/** Floor conduit strips from the central spine to the seven stations, one instanced draw call. */

import * as THREE from 'three/webgpu';
import type { BuildKit } from '../buildKit';
import { cellToWorld } from '../cells';
import { FOUNDRY_CONDUIT_TARGETS } from '../outpost2.data';

import { spine as spineWorld } from './distributor';

const { attribute, sin, positionGeometry, vec4, smoothstep } = THREE.TSL;

export function buildFoundryConduits({
  trackGeo,
  trackMat,
  uGlowTime,
  mat4,
  quat,
  pos,
  scl,
  up,
  scratchColor,
}: BuildKit): THREE.InstancedMesh {
  const conduitGeo = trackGeo(castModel('d9_conduit'));
  const conduitTotal = FOUNDRY_CONDUIT_TARGETS.length * 4;
  const conduitColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(conduitTotal * 3), 3);
  conduitGeo.setAttribute('aStripColor', conduitColorAttr);
  const aStripColor = attribute('aStripColor', 'vec3');
  const conduitPulse = sin(positionGeometry.x.mul(6.28318).sub(uGlowTime.mul(2.8)))
    .mul(0.15)
    .add(0.85);
  const conduitMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.62,
      metalness: 0.42,
    }),
  );
  conduitMat.name = 'hub2_conduit_strips_mat';
  // Expose the guide light through the centre slot and two copper contacts at each end.
  const along = positionGeometry.x.abs();
  const slot = smoothstep(0.042, 0.05, positionGeometry.z.abs()).oneMinus();
  const shoe = smoothstep(0.395, 0.407, along).mul(smoothstep(0.454, 0.462, along).oneMinus());
  const lamp = slot.mul(shoe.oneMinus().mul(0.68).add(0.32));
  conduitMat.colorNode = vec4(
    aStripColor
      .mul(lamp)
      .mul(0.32)
      .add(THREE.TSL.vec3(0.38, 0.21, 0.08).mul(shoe))
      .add(0.036),
    1,
  );
  conduitMat.emissiveNode = aStripColor.mul(conduitPulse).mul(lamp).mul(0.67);

  const conduitsMesh = new THREE.InstancedMesh(conduitGeo, conduitMat, conduitTotal);
  conduitsMesh.name = 'hub2_conduit_strips';
  conduitsMesh.receiveShadow = true;

  FOUNDRY_CONDUIT_TARGETS.forEach((target, idx) => {
    const w = cellToWorld(target.cellX, target.cellZ);
    const dx = w.x - spineWorld.x;
    const dz = w.z - spineWorld.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 1;
    const dirZ = dist > 1e-4 ? dz / dist : 0;
    const yaw = Math.atan2(-dirZ, dirX);
    quat.setFromAxisAngle(up, yaw);
    scratchColor.setHex(target.color);
    const startDist = 2.0;
    const endDist = Math.max(startDist + 1.0, dist - 1.5);
    const stepLen = (endDist - startDist) / 4;
    const stripLen = Math.max(0.5, stepLen * 0.86);
    for (let s = 0; s < 4; s++) {
      const slot = idx * 4 + s;
      const d = startDist + (s + 0.5) * stepLen;
      pos.set(spineWorld.x + dirX * d, 0.022, spineWorld.z + dirZ * d);
      scl.set(stripLen, 1, 1);
      mat4.compose(pos, quat, scl);
      conduitsMesh.setMatrixAt(slot, mat4);
      conduitColorAttr.setXYZ(slot, scratchColor.r, scratchColor.g, scratchColor.b);
    }
  });
  conduitsMesh.instanceMatrix.needsUpdate = true;
  conduitsMesh.computeBoundingSphere();
  return conduitsMesh;
}
