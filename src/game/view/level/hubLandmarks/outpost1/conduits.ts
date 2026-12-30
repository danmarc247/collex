import { castModel } from '../../../actors/foundry';
import { screenPlate } from '../../../atmosphere';
/** Floor conduit strips and stencilled zone markers: one instanced draw call each. */

import * as THREE from 'three/webgpu';
import type { BuildKit } from '../buildKit';
import { cellToWorld } from '../cells';
import { CONDUIT_SEGMENTS_PER_WING, HUB_CONDUIT_EMISSIVE_INTENSITY, HUB_WING_SPECS } from '../outpost1.data';

const { abs, attribute, float, fract, sin, step, uv, vec4 } = THREE.TSL;

export function buildConduits(
  { trackGeo, trackMat, uGlowTime, mat4, quat, pos, scl, up, scratchColor }: BuildKit,
  rotundaWorld: { x: number; z: number },
) {
  // Floor conduit wayfinding strips
  const conduitTotal = HUB_WING_SPECS.length * CONDUIT_SEGMENTS_PER_WING;
  const conduitGeo = trackGeo(castModel('d8_conduit'));
  const conduitColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(conduitTotal * 3), 3);
  const conduitPhaseAttr = new THREE.InstancedBufferAttribute(new Float32Array(conduitTotal), 1);
  conduitGeo.setAttribute('aStripColor', conduitColorAttr);
  conduitGeo.setAttribute('aStripPhase', conduitPhaseAttr);

  const aStripColor = attribute('aStripColor', 'vec3');
  const aStripPhase = attribute('aStripPhase', 'float');
  const conduitPulse = sin(uv().x.mul(6.28318).sub(uGlowTime.mul(3.2)).add(aStripPhase))
    .mul(0.15)
    .add(0.85);
  const conduitMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.66,
      metalness: 0.35,
    }),
  );
  conduitMat.name = 'hub_conduit_strips_mat';
  conduitMat.colorNode = vec4(aStripColor.mul(0.32), 1);
  conduitMat.emissiveNode = aStripColor.mul(conduitPulse).mul(HUB_CONDUIT_EMISSIVE_INTENSITY);

  const conduitsMesh = new THREE.InstancedMesh(conduitGeo, conduitMat, conduitTotal);
  conduitsMesh.name = 'hub_conduit_strips';
  conduitsMesh.receiveShadow = true;
  conduitsMesh.castShadow = false;

  // Stencilled zone markers
  const markerGeo = trackGeo(screenPlate(1.9, 0.78));
  markerGeo.rotateX(-Math.PI / 2);
  const markerColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(HUB_WING_SPECS.length * 3), 3);
  markerGeo.setAttribute('aMarkerColor', markerColorAttr);

  const aMarkerColor = attribute('aMarkerColor', 'vec3');
  const markerUv = uv();
  // Procedural stencil border + directional chevron stripes in TSL
  const borderX = step(float(0.08), abs(markerUv.x.sub(0.5)).mul(2).oneMinus());
  const borderY = step(float(0.16), abs(markerUv.y.sub(0.5)).mul(2).oneMinus());
  const borderFrame = float(1).sub(borderX.mul(borderY));
  const chevron = step(0.45, fract(markerUv.x.mul(5.0).add(abs(markerUv.y.sub(0.5)).mul(2.0))));
  const stencilAlpha = borderFrame.max(chevron.mul(0.65)).mul(0.68);

  const markerMat = trackMat(
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }),
  );
  markerMat.name = 'hub_zone_markers_mat';
  markerMat.colorNode = vec4(aMarkerColor.mul(0.72), stencilAlpha);

  const zoneMarkersMesh = new THREE.InstancedMesh(markerGeo, markerMat, HUB_WING_SPECS.length);
  zoneMarkersMesh.name = 'hub_zone_markers';
  zoneMarkersMesh.renderOrder = 2;

  HUB_WING_SPECS.forEach((wing, wingIdx) => {
    const targetWorld = cellToWorld(wing.cellX, wing.cellZ);
    const dx = targetWorld.x - rotundaWorld.x;
    const dz = targetWorld.z - rotundaWorld.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 1;
    const dirZ = dist > 1e-4 ? dz / dist : 0;
    const yaw = Math.atan2(-dirZ, dirX);
    quat.setFromAxisAngle(up, yaw);

    scratchColor.setHex(wing.color);
    const startDist = 2.15;
    const endDist = Math.max(startDist + 1.2, dist - 1.35);
    const span = endDist - startDist;
    const stepLen = span / CONDUIT_SEGMENTS_PER_WING;
    const stripLen = Math.max(0.45, stepLen * 0.78);

    for (let s = 0; s < CONDUIT_SEGMENTS_PER_WING; s++) {
      const slot = wingIdx * CONDUIT_SEGMENTS_PER_WING + s;
      const d = startDist + (s + 0.5) * stepLen;
      pos.set(rotundaWorld.x + dirX * d, 0.022, rotundaWorld.z + dirZ * d);
      scl.set(stripLen, 1, 1);
      mat4.compose(pos, quat, scl);
      conduitsMesh.setMatrixAt(slot, mat4);
      conduitColorAttr.setXYZ(slot, scratchColor.r, scratchColor.g, scratchColor.b);
      conduitPhaseAttr.setX(slot, s * 0.75 + wingIdx * 0.4);
    }

    // Stenciled threshold marker perpendicular to conduit axis
    const markerDist = Math.max(startDist + 0.8, endDist - 0.35);
    quat.setFromAxisAngle(up, yaw + Math.PI / 2);
    pos.set(rotundaWorld.x + dirX * markerDist, 0.028, rotundaWorld.z + dirZ * markerDist);
    scl.set(1, 1, 1);
    mat4.compose(pos, quat, scl);
    zoneMarkersMesh.setMatrixAt(wingIdx, mat4);
    markerColorAttr.setXYZ(wingIdx, scratchColor.r, scratchColor.g, scratchColor.b);
  });

  conduitsMesh.instanceMatrix.needsUpdate = true;
  conduitsMesh.computeBoundingSphere();
  zoneMarkersMesh.instanceMatrix.needsUpdate = true;
  zoneMarkersMesh.computeBoundingSphere();

  return { conduitsMesh, zoneMarkersMesh };
}
