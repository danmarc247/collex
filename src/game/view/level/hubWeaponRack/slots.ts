/** The five weapons on the rack. */

import * as THREE from 'three/webgpu';
import {
  MAX_RACK_CALIBRATION,
  WEAPON_CLASS_NAMES,
  WEAPON_CLASSES,
  type WeaponClass,
} from '../../../../sim/items';
import { mergeRackParts, type RackBuildKit } from './buildKit';
import { SLOT_COUNT, SLOT_SPACING } from './layout.data';
import { SILHOUETTE_BUILDERS } from './silhouettes/index';
import { createSlotMaterials } from './slotMaterials';
import type { WeaponRackSlotRig } from './types';

interface InternalSlotState {
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshStandardNodeMaterial;
  readonly accentMaterial: THREE.MeshStandardNodeMaterial;
  readonly uUnlock: THREE.UniformNode<'float', number>;
  readonly uCalib: THREE.UniformNode<'float', number>;
  readonly uPulse: THREE.UniformNode<'float', number>;
  unlocked: boolean;
  calibration: number;
}

/** Builds the silhouettes. `setSlot` changes one of them, `publicSlots` is what the rig hands out. */
export function buildSlots({ geometries, materials }: RackBuildKit, rackGroup: THREE.Group) {
  const internalSlots: Record<WeaponClass, InternalSlotState> = {} as Record<WeaponClass, InternalSlotState>;
  const publicSlots: Record<WeaponClass, WeaponRackSlotRig> = {} as Record<WeaponClass, WeaponRackSlotRig>;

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
    rackGroup.add(slotGroup);

    const slotMats = createSlotMaterials(wc);
    materials.push(slotMats.bodyMaterial, slotMats.accentMaterial);
    SILHOUETTE_BUILDERS[wc](slotGroup, slotMats.bodyMaterial, slotMats.accentMaterial, []);
    mergeRackParts(slotGroup, geometries);
    // Tiny weapon silhouettes sit inside the steel frame; keep shadow casting on the frame only.
    for (const child of slotGroup.children) {
      if (child instanceof THREE.Mesh) child.castShadow = false;
    }

    const state: InternalSlotState = {
      weaponClass: wc,
      archetype,
      group: slotGroup,
      bodyMaterial: slotMats.bodyMaterial,
      accentMaterial: slotMats.accentMaterial,
      uUnlock: slotMats.uUnlock,
      uCalib: slotMats.uCalib,
      uPulse: slotMats.uPulse,
      unlocked: false,
      calibration: 0,
    };
    internalSlots[wc] = state;
    publicSlots[wc] = {
      weaponClass: wc,
      archetype,
      group: slotGroup,
      bodyMaterial: slotMats.bodyMaterial,
      accentMaterial: slotMats.accentMaterial,
      isUnlocked: () => state.unlocked,
      calibrationLevel: () => state.calibration,
    };
  }

  const setSlot = (wc: WeaponClass, unlocked: boolean, cal: number, pulse: number): void => {
    const slot = internalSlots[wc];
    slot.unlocked = unlocked;
    slot.calibration = cal;
    slot.uUnlock.value = unlocked ? 1 : 0;
    slot.uCalib.value = unlocked ? cal / MAX_RACK_CALIBRATION : 0;
    slot.uPulse.value = pulse;
  };

  return { publicSlots, setSlot };
}
