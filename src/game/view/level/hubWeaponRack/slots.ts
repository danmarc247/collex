/** The five weapons on the rack, merged into 2 draw calls (body + accent) with per-vertex `aSlot`. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import {
  MAX_RACK_CALIBRATION,
  WEAPON_CLASS_NAMES,
  WEAPON_CLASSES,
  type WeaponClass,
} from '../../../../sim/items';
import { castArsenal } from '../../actors/arsenal/arsenal';
import type { RackBuildKit } from './buildKit';
import { SLOT_COUNT, SLOT_SPACING } from './layout.data';
import { createBatchedSlotMaterials } from './slotMaterials';
import type { WeaponRackSlotRig } from './types';

interface InternalSlotState {
  readonly index: number;
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly group: THREE.Group;
  unlocked: boolean;
  calibration: number;
}

function stampSlotAttribute(geo: THREE.BufferGeometry, slotIndex: number): void {
  const count = geo.attributes.position?.count ?? 0;
  const arr = new Float32Array(count).fill(slotIndex);
  geo.setAttribute('aSlot', new THREE.BufferAttribute(arr, 1));
}

function mergeSlotBatch(
  parts: readonly THREE.BufferGeometry[],
  name: string,
  material: THREE.MeshStandardNodeMaterial,
  geometries: THREE.BufferGeometry[],
): THREE.Mesh {
  const merged = mergeGeometries(parts as THREE.BufferGeometry[], false);
  if (!merged) throw new Error(`hubWeaponRack: mergeGeometries failed for ${name}`);
  merged.name = `${name}_geo`;
  merged.userData.parts = parts.map((p) => p.name);
  for (const source of parts) source.dispose();
  geometries.push(merged);
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = name;
  // Tiny weapon silhouettes sit inside the steel frame; keep shadow casting on the frame only.
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/** Builds all 5 silhouettes in 2 batched meshes. `setSlot` updates state, `flush` uploads when dirty. */
export function buildSlots({ geometries, materials, trackTexture }: RackBuildKit, rackGroup: THREE.Group) {
  const internalSlots: Record<WeaponClass, InternalSlotState> = {} as Record<WeaponClass, InternalSlotState>;
  const publicSlots: Record<WeaponClass, WeaponRackSlotRig> = {} as Record<WeaponClass, WeaponRackSlotRig>;

  const { bodyMaterial, accentMaterial, slotStateTex, slotStateData, uPulse } =
    createBatchedSlotMaterials(SLOT_COUNT);
  materials.push(bodyMaterial, accentMaterial);
  trackTexture(slotStateTex);

  const bodyParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];
  const scratchRoot = new THREE.Group();

  for (let i = 0; i < SLOT_COUNT; i++) {
    const wc = WEAPON_CLASSES[i] as WeaponClass;
    const archetype = WEAPON_CLASS_NAMES[wc];
    const slotX = (i - 2) * SLOT_SPACING;

    const slotGroup = new THREE.Group();
    slotGroup.name = `rack_weapon_${wc}`;
    slotGroup.position.set(slotX - 0.025, 0.18, 0.04);
    slotGroup.rotation.set(-0.07, 0, 0);
    slotGroup.userData.weaponClass = wc;
    slotGroup.userData.archetype = archetype;
    scratchRoot.add(slotGroup);

    // Model axes are for the hand socket. Present long guns muzzle-up in a 44 cm bay.
    const shell = castArsenal(wc, false),
      light = castArsenal(wc, true);
    if (wc === 'shotgun' || wc === 'rifle') {
      shell.rotateZ(Math.PI / 2);
      light.rotateZ(Math.PI / 2);
    }
    shell.computeBoundingBox();
    const box = shell.boundingBox;
    if (!box) throw new Error(wc);
    const size = box.getSize(new THREE.Vector3()),
      center = box.getCenter(new THREE.Vector3());
    const scale = Math.min(1.49 / size.y, 0.357 / size.x);
    for (const g of [shell, light]) {
      g.translate(-center.x, -box.min.y, -center.z).scale(scale, scale, scale).translate(0.025, 0.16, 0.042);
      slotGroup.add(new THREE.Mesh(g, g === light ? accentMaterial : bodyMaterial));
    }
    scratchRoot.updateMatrixWorld(true);

    const slotPartNames: string[] = [];
    slotGroup.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const geo = part.geometry;
      geo.applyMatrix4(part.matrixWorld);
      stampSlotAttribute(geo, i);
      slotPartNames.push(...geo.userData.parts);
      if (part.material === accentMaterial) accentParts.push(geo);
      else bodyParts.push(geo);
    });

    slotGroup.clear();
    slotGroup.userData.parts = slotPartNames;
    rackGroup.add(slotGroup);

    const state: InternalSlotState = {
      index: i,
      weaponClass: wc,
      archetype,
      group: slotGroup,
      unlocked: false,
      calibration: 0,
    };
    internalSlots[wc] = state;
    publicSlots[wc] = {
      weaponClass: wc,
      archetype,
      group: slotGroup,
      bodyMaterial,
      accentMaterial,
      isUnlocked: () => state.unlocked,
      calibrationLevel: () => state.calibration,
    };
  }

  const weaponsBodyMesh = mergeSlotBatch(bodyParts, 'hub_rack_weapons_body', bodyMaterial, geometries);
  weaponsBodyMesh.userData.slotStateTex = slotStateTex;
  weaponsBodyMesh.userData.slotStateData = slotStateData;
  const weaponsAccentMesh = mergeSlotBatch(
    accentParts,
    'hub_rack_weapons_accent',
    accentMaterial,
    geometries,
  );
  rackGroup.add(weaponsBodyMesh, weaponsAccentMesh);

  let stateDirty = false;

  const setSlot = (wc: WeaponClass, unlocked: boolean, cal: number, pulse: number): void => {
    const slot = internalSlots[wc];
    slot.unlocked = unlocked;
    slot.calibration = cal;
    uPulse.value = pulse;

    const unlockByte = unlocked ? 255 : 0;
    const calibByte = unlocked ? Math.round((cal / MAX_RACK_CALIBRATION) * 255) : 0;
    const off = slot.index * 4;
    if (slotStateData[off] !== unlockByte || slotStateData[off + 1] !== calibByte) {
      slotStateData[off] = unlockByte;
      slotStateData[off + 1] = calibByte;
      slotStateData[off + 2] = 0;
      slotStateData[off + 3] = 255;
      stateDirty = true;
    }
  };

  const flush = (): void => {
    if (!stateDirty) return;
    slotStateTex.needsUpdate = true;
    stateDirty = false;
  };

  return { publicSlots, setSlot, flush, weaponsBodyMesh, weaponsAccentMesh };
}
