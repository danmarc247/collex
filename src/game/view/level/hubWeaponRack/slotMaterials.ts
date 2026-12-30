/** Shared batched body and accent materials for all 5 rack weapons, driven by a 5x1 DataTexture. */

import { attribute, color, float, mix, texture, uniform, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { arsenalSurface } from '../../actors/arsenal/material';
import { HUB_WEAPON_COLORS } from './layout.data';
import { edgeLight } from './rails';

export interface BatchedSlotMaterials {
  readonly bodyMaterial: THREE.MeshStandardNodeMaterial;
  readonly accentMaterial: THREE.MeshStandardNodeMaterial;
  readonly slotStateTex: THREE.DataTexture;
  readonly slotStateData: Uint8Array;
  readonly uPulse: THREE.UniformNode<'float', number>;
}

/**
 * Creates 1 body material + 1 accent material shared across all `slotCount` weapon silhouettes.
 * Each vertex carries an `aSlot` float index (`0..slotCount-1`) that samples texel `(aSlot + 0.5) / slotCount`
 * from an RGBA `UnsignedByteType` `DataTexture` storing `(unlock, calib)` in channels `(r, g)`.
 * `MAX_RACK_CALIBRATION = 15` divides `255` evenly (`255 / 15 = 17`), giving exact calibration levels
 * with zero quantization error on both WebGPU and WebGL 2.
 */
export function createBatchedSlotMaterials(slotCount: number): BatchedSlotMaterials {
  const uPulse = uniform(0.5);
  const slotStateData = new Uint8Array(slotCount * 4);
  const slotStateTex = new THREE.DataTexture(
    slotStateData,
    slotCount,
    1,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  slotStateTex.name = 'hub_rack_slot_state_tex';
  slotStateTex.magFilter = THREE.NearestFilter;
  slotStateTex.minFilter = THREE.NearestFilter;
  slotStateTex.generateMipmaps = false;
  slotStateTex.wrapS = THREE.ClampToEdgeWrapping;
  slotStateTex.wrapT = THREE.ClampToEdgeWrapping;
  slotStateTex.colorSpace = THREE.NoColorSpace;
  slotStateTex.needsUpdate = true;

  const slotIdx = attribute('aSlot', 'float');
  const slotSample = texture(slotStateTex, vec2(slotIdx.add(0.5).div(slotCount), float(0.5)));
  const slotUnlock = slotSample.r;
  const slotCalib = slotSample.g;

  const cyanC = color(HUB_WEAPON_COLORS.cyan);
  const sodiumC = color(HUB_WEAPON_COLORS.sodium);
  const lockedC = color(HUB_WEAPON_COLORS.lockedSilhouette);
  const unlockedBodyC = color(HUB_WEAPON_COLORS.unlockedTitanium);
  const dimGlowC = color(HUB_WEAPON_COLORS.dimLocked);

  const glowTint = mix(cyanC, sodiumC, slotCalib.mul(0.55));

  const bodyMaterial = new THREE.MeshStandardNodeMaterial();
  bodyMaterial.name = 'hub_rack_weapons_body_mat';
  const { color: paint, rough, metal, lamp } = arsenalSurface(bodyMaterial);
  bodyMaterial.colorNode = mix(lockedC, paint.mul(0.97).add(unlockedBodyC.mul(0.03)), slotUnlock);
  bodyMaterial.roughnessNode = mix(float(0.84), rough, slotUnlock);
  bodyMaterial.metalnessNode = mix(float(0.42), metal, slotUnlock);
  bodyMaterial.emissiveNode = mix(
    dimGlowC.mul(0.05),
    paint.mul(lamp.mul(1.6).add(0.4)).add(glowTint.mul(float(0.008).add(slotCalib.mul(0.016)))),
    slotUnlock,
  ).add(edgeLight());

  const accentMaterial = new THREE.MeshStandardNodeMaterial();
  accentMaterial.name = 'hub_rack_weapons_accent_mat';
  accentMaterial.colorNode = mix(lockedC, glowTint, slotUnlock);
  accentMaterial.roughnessNode = mix(float(0.75), float(0.2), slotUnlock);
  accentMaterial.metalnessNode = mix(float(0.25), float(0.12), slotUnlock);
  accentMaterial.emissiveNode = mix(
    dimGlowC.mul(0.04),
    glowTint.mul(float(0.81).add(slotCalib.mul(0.52)).add(uPulse.mul(0.19))),
    slotUnlock,
  );

  return { bodyMaterial, accentMaterial, slotStateTex, slotStateData, uPulse };
}
