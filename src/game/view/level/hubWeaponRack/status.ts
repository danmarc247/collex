/** Bay headers and calibration pips: what is unlocked and how far, one instanced draw call each. */

import {
  color,
  float,
  instancedBufferAttribute,
  instancedDynamicBufferAttribute,
  mix,
  smoothstep,
  uniform,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { MAX_RACK_CALIBRATION } from '../../../../sim/items/weaponRack';
import type { RackBuildKit } from './buildKit';
import {
  CALIBRATION_PIPS_PER_SLOT,
  HUB_WEAPON_COLORS,
  SLOT_COUNT,
  SLOT_SPACING,
  TOTAL_PIPS,
} from './layout.data';

export function buildStatus({ trackGeo, trackMat }: RackBuildKit, rackGroup: THREE.Group) {
  const uRackPulse = uniform(0.5);

  const bayUnlockArray = new Float32Array(SLOT_COUNT);
  const bayUnlockAttr = new THREE.InstancedBufferAttribute(bayUnlockArray, 1);
  const bayUnlockNode = instancedDynamicBufferAttribute<'float'>(bayUnlockAttr, 'float');

  const bayMat = trackMat('hub_rack_bay_headers', new THREE.MeshStandardNodeMaterial());
  bayMat.colorNode = mix(
    color(HUB_WEAPON_COLORS.darkSteel),
    color(HUB_WEAPON_COLORS.cyan),
    bayUnlockNode.mul(0.65),
  );
  bayMat.roughnessNode = mix(float(0.6), float(0.22), bayUnlockNode);
  bayMat.metalnessNode = mix(float(0.65), float(0.25), bayUnlockNode);
  bayMat.emissiveNode = mix(
    color(HUB_WEAPON_COLORS.dimLocked).mul(0.05),
    mix(
      color(HUB_WEAPON_COLORS.cyan),
      color(HUB_WEAPON_COLORS.sodium),
      bayUnlockNode.sub(0.5).clamp(0, 1),
    ).mul(float(0.75).add(uRackPulse.mul(0.3))),
    bayUnlockNode,
  );

  const bayGeo = trackGeo('rack_bay_header_geo', new THREE.BoxGeometry(0.34, 0.055, 0.14));
  const slotBayMesh = new THREE.InstancedMesh(bayGeo, bayMat, SLOT_COUNT);
  slotBayMesh.name = 'hub_rack_slot_bays';
  slotBayMesh.castShadow = false;
  slotBayMesh.receiveShadow = false;

  const tempMat4 = new THREE.Matrix4();
  for (let i = 0; i < SLOT_COUNT; i++) {
    const slotX = (i - 2) * SLOT_SPACING;
    tempMat4.makeTranslation(slotX, 1.88, 0.06);
    slotBayMesh.setMatrixAt(i, tempMat4);
  }
  slotBayMesh.instanceMatrix.needsUpdate = true;
  slotBayMesh.userData.unlockAttr = bayUnlockAttr;
  rackGroup.add(slotBayMesh);

  // 75 calibration pips (5 weapons × 15 calibration pips)
  const pipStateArray = new Float32Array(TOTAL_PIPS).fill(0.02);
  const pipHeatArray = new Float32Array(TOTAL_PIPS);
  for (let s = 0; s < SLOT_COUNT; s++) {
    for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
      pipHeatArray[s * CALIBRATION_PIPS_PER_SLOT + p] = p / (CALIBRATION_PIPS_PER_SLOT - 1);
    }
  }
  const pipStateAttr = new THREE.InstancedBufferAttribute(pipStateArray, 1);
  const pipHeatAttr = new THREE.InstancedBufferAttribute(pipHeatArray, 1);
  const pipStateNode = instancedDynamicBufferAttribute<'float'>(pipStateAttr, 'float');
  const pipHeatNode = instancedBufferAttribute<'float'>(pipHeatAttr, 'float');

  const pipActiveColor = mix(
    color(HUB_WEAPON_COLORS.cyan),
    color(HUB_WEAPON_COLORS.sodium),
    smoothstep(0.55, 0.95, pipHeatNode),
  );
  const pipMat = trackMat('hub_rack_calibration_pips', new THREE.MeshStandardNodeMaterial());
  pipMat.colorNode = mix(color(HUB_WEAPON_COLORS.darkSteel), pipActiveColor, pipStateNode);
  pipMat.roughnessNode = mix(float(0.75), float(0.18), pipStateNode);
  pipMat.metalnessNode = mix(float(0.4), float(0.1), pipStateNode);
  pipMat.emissiveNode = pipActiveColor.mul(pipStateNode).mul(float(1.15).add(uRackPulse.mul(0.25)));

  const pipGeo = trackGeo('rack_calibration_pip_geo', new THREE.BoxGeometry(0.036, 0.048, 0.022));
  const calibrationPipsMesh = new THREE.InstancedMesh(pipGeo, pipMat, TOTAL_PIPS);
  calibrationPipsMesh.name = 'hub_rack_calibration_pips';
  calibrationPipsMesh.castShadow = false;
  calibrationPipsMesh.receiveShadow = false;

  for (let s = 0; s < SLOT_COUNT; s++) {
    const slotX = (s - 2) * SLOT_SPACING;
    for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
      const idx = s * CALIBRATION_PIPS_PER_SLOT + p;
      const pipY = 0.38 + p * 0.095;
      tempMat4.makeTranslation(slotX + 0.155, pipY, -0.055);
      calibrationPipsMesh.setMatrixAt(idx, tempMat4);
    }
  }
  calibrationPipsMesh.instanceMatrix.needsUpdate = true;
  calibrationPipsMesh.userData.stateAttr = pipStateAttr;
  calibrationPipsMesh.userData.heatAttr = pipHeatAttr;
  rackGroup.add(calibrationPipsMesh);

  let bayDirty = false;
  let pipsDirty = false;

  /** Writes the state of bay `i` into the buffers. */
  const show = (i: number, unlocked: boolean, cal: number): void => {
    const bayVal = unlocked ? 0.55 + 0.45 * (cal / MAX_RACK_CALIBRATION) : 0;
    if (bayUnlockArray[i] !== bayVal) {
      bayUnlockArray[i] = bayVal;
      bayDirty = true;
    }

    const pipBase = i * CALIBRATION_PIPS_PER_SLOT;
    for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
      const pipVal = unlocked ? (p < cal ? 1.0 : 0.14) : 0.02;
      if (pipStateArray[pipBase + p] !== pipVal) {
        pipStateArray[pipBase + p] = pipVal;
        pipsDirty = true;
      }
    }
  };

  /** Uploads the buffers that have changed. */
  const flush = (): void => {
    if (bayDirty) bayUnlockAttr.needsUpdate = true;
    if (pipsDirty) pipStateAttr.needsUpdate = true;
    bayDirty = false;
    pipsDirty = false;
  };

  return { slotBayMesh, calibrationPipsMesh, uRackPulse, show, flush };
}
