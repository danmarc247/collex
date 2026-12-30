import { castModel } from '../../../actors/foundry';
/** Floor conduit strips from the central spine to the seven stations, one instanced draw call. */

import * as THREE from 'three/webgpu';
import type { BuildKit } from '../buildKit';
import { cellToWorld } from '../cells';
import { FOUNDRY_CONDUIT_TARGETS } from '../outpost2.data';

const { attribute, sin, uv, vec4 } = THREE.TSL;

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
  const spineWorld = cellToWorld(24.5, 15.5);

  const conduitGeo = trackGeo(castModel('d9_conduit'));
  const conduitTotal = FOUNDRY_CONDUIT_TARGETS.length * 4;
  const conduitColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(conduitTotal * 3), 3);
  conduitGeo.setAttribute('aStripColor', conduitColorAttr);
  const aStripColor = attribute('aStripColor', 'vec3');
  const conduitPulse = sin(uv().x.mul(6.28318).sub(uGlowTime.mul(2.8)))
    .mul(0.15)
    .add(0.85);
  const conduitMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.62,
      metalness: 0.42,
    }),
  );
  conduitMat.name = 'hub2_conduit_strips_mat';
  conduitMat.colorNode = vec4(aStripColor.mul(0.32), 1);
  conduitMat.emissiveNode = aStripColor.mul(conduitPulse).mul(0.55);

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
    const stripLen = Math.max(0.5, stepLen * 0.72);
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
