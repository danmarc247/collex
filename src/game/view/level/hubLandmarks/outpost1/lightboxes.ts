/** Overhead lightboxes of the stations: housings and flickering tubes, one instanced draw call each. */

import * as THREE from 'three/webgpu';
import { calmFlickerLevel, type Flicker, flickerLevel } from '../../../../../engine/flicker';
import { glowsLikeALamp } from '../../../../../engine/glow';
import type { BuildKit } from '../buildKit';
import { cellToWorld } from '../cells';
import { AUXILIARY_LIGHTBOX_SPECS, HUB_WING_SPECS } from '../outpost1.data';

const { attribute, vec4 } = THREE.TSL;

export function buildLightboxes(
  { trackGeo, trackMat, mat4, quat, pos, scl, up, scratchColor }: BuildKit,
  rotundaWorld: { x: number; z: number },
) {
  const allLightboxes: ReadonlyArray<{
    id: string;
    cellX: number;
    cellZ: number;
    color: number;
    flicker: Flicker;
  }> = [...HUB_WING_SPECS, ...AUXILIARY_LIGHTBOX_SPECS];

  const lightboxCount = allLightboxes.length;
  const housingGeo = trackGeo(new THREE.BoxGeometry(2.05, 0.22, 0.58));
  const housingMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: 0x16191e,
      roughness: 0.64,
      metalness: 0.48,
    }),
  );
  housingMat.name = 'hub_lightbox_housing_mat';

  const lightboxHousingMesh = new THREE.InstancedMesh(housingGeo, housingMat, lightboxCount);
  lightboxHousingMesh.name = 'hub_lightbox_housings';
  lightboxHousingMesh.castShadow = false;
  lightboxHousingMesh.receiveShadow = false;

  const tubeGeo = trackGeo(new THREE.BoxGeometry(1.78, 0.07, 0.34));
  const tubeColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(lightboxCount * 3), 3);
  const tubeFlickerAttr = new THREE.InstancedBufferAttribute(new Float32Array(lightboxCount).fill(1), 1);
  tubeFlickerAttr.setUsage(THREE.DynamicDrawUsage);
  tubeGeo.setAttribute('aTubeColor', tubeColorAttr);
  tubeGeo.setAttribute('aFlicker', tubeFlickerAttr);

  const aTubeColor = attribute('aTubeColor', 'vec3');
  const aFlicker = attribute('aFlicker', 'float');
  const tubeMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      roughness: 0.58,
      metalness: 0.05,
    }),
  );
  tubeMat.name = 'hub_lightbox_tubes_mat';
  tubeMat.colorNode = vec4(aTubeColor.mul(0.35), 1);
  tubeMat.emissiveNode = aTubeColor.mul(aFlicker).mul(1.65);
  glowsLikeALamp(tubeMat);

  const lightboxTubeMesh = new THREE.InstancedMesh(tubeGeo, tubeMat, lightboxCount);
  lightboxTubeMesh.name = 'hub_lightbox_tubes';

  const lightboxFlickers: Flicker[] = [];
  allLightboxes.forEach((lb, idx) => {
    const wPos = cellToWorld(lb.cellX, lb.cellZ);
    const dx = wPos.x - rotundaWorld.x;
    const dz = wPos.z - rotundaWorld.z;
    const yaw = Math.atan2(-dz, dx) + Math.PI / 2;
    quat.setFromAxisAngle(up, yaw);

    pos.set(wPos.x, 3.24, wPos.z);
    scl.set(1, 1, 1);
    mat4.compose(pos, quat, scl);
    lightboxHousingMesh.setMatrixAt(idx, mat4);

    pos.set(wPos.x, 3.11, wPos.z);
    mat4.compose(pos, quat, scl);
    lightboxTubeMesh.setMatrixAt(idx, mat4);

    scratchColor.setHex(lb.color);
    tubeColorAttr.setXYZ(idx, scratchColor.r, scratchColor.g, scratchColor.b);
    tubeFlickerAttr.setX(idx, flickerLevel(lb.flicker, idx, 0));
    lightboxFlickers.push(lb.flicker);
  });

  lightboxHousingMesh.instanceMatrix.needsUpdate = true;
  lightboxHousingMesh.computeBoundingSphere();
  lightboxTubeMesh.instanceMatrix.needsUpdate = true;
  lightboxTubeMesh.computeBoundingSphere();

  const tubeFlickerArr = tubeFlickerAttr.array as Float32Array;
  let flickerUploaded = false;

  /** Flicker of every tube at `elapsedS`; calm with *Reduce flashing*. */
  const syncFlicker = (elapsedS: number, reduceFlashing: boolean): void => {
    const tick = Math.floor(elapsedS * 60);
    const levelOf = reduceFlashing ? calmFlickerLevel : flickerLevel;
    let dirty = !flickerUploaded;
    for (let i = 0; i < lightboxCount; i++) {
      const kind = lightboxFlickers[i] ?? 'steady';
      const next = Math.fround(levelOf(kind, i, tick));
      if (tubeFlickerArr[i] !== next) {
        tubeFlickerArr[i] = next;
        dirty = true;
      }
    }
    if (dirty) {
      flickerUploaded = true;
      tubeFlickerAttr.needsUpdate = true;
    }
  };

  return { lightboxHousingMesh, lightboxTubeMesh, syncFlicker };
}
