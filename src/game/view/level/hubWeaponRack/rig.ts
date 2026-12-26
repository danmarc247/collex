/** Rig of the weapon rack and the pad: builds the parts, syncs and disposes them. */

import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import {
  MAX_RACK_CALIBRATION,
  WEAPON_CLASSES,
  type WeaponClass,
  type WeaponRackState,
} from '../../../../sim/items';
import { createRackBuildKit } from './buildKit';
import { buildFrame } from './frame';
import { RIG_INSPECTION_PAD_POSITION, SLOT_COUNT } from './layout.data';
import { buildPad, isPlayerOnPad } from './pad';
import { buildSlots } from './slots';
import { buildStatus } from './status';
import type { HubWeaponRackRig, PlayerPosLike } from './types';

function clampCalibration(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const intVal = Math.trunc(value);
  if (intVal <= 0) return 0;
  return Math.min(intVal, MAX_RACK_CALIBRATION);
}

/**
 * Creates the Outpost-04 physical Weapon Rack & Rig Inspection Pad rig (`projection_sanctuary`).
 * Renders 5 Sector 01 hard sci-fi weapon silhouettes, instanced bay headers, a 75-pip calibration
 * matrix, and the glowing floor Rig Inspection Pad next to Dr. Maren Solis's station.
 */
export function createHubWeaponRackRig(parent?: THREE.Object3D): HubWeaponRackRig {
  const group = new THREE.Group();
  group.name = 'hub_weapon_rack_and_pad';
  if (parent) parent.add(group);

  const kit = createRackBuildKit();
  // The order below is the draw order of see-through parts at equal depth.
  const { rackGroup } = buildFrame(kit, group);
  const status = buildStatus(kit, rackGroup);
  const {
    publicSlots,
    setSlot,
    flush: flushSlots,
    weaponsBodyMesh,
    weaponsAccentMesh,
  } = buildSlots(kit, rackGroup);
  const pad = buildPad(kit, group);
  const { padGroup, padBeaconMesh, padDiscMesh } = pad;
  const { slotBayMesh, calibrationPipsMesh } = status;

  kit.instancesUnder(group);
  freezeStaticSubtree(group);
  kit.bag.onDispose(() => {
    pad.forgetPlayer();
    group.clear();
    group.removeFromParent();
  });

  let disposed = false;

  return {
    group,
    rackGroup,
    padGroup,
    padPosition: RIG_INSPECTION_PAD_POSITION,
    slots: publicSlots,
    weaponsBodyMesh,
    weaponsAccentMesh,
    slotBayMesh,
    calibrationPipsMesh,
    padBeaconMesh,
    padDiscMesh,
    isPlayerOnPad,
    isPlayerHighlighted: pad.isPlayerHighlighted,
    sync(rackState: WeaponRackState, playerPos: PlayerPosLike | null | undefined, pulsePhase: number): void {
      if (disposed) return;
      const safePhase = Number.isFinite(pulsePhase) ? pulsePhase : 0;
      const pulse = 0.5 + 0.5 * Math.sin(safePhase);
      status.uRackPulse.value = pulse;
      pad.uPadPulse.value = pulse;

      for (let i = 0; i < SLOT_COUNT; i++) {
        const wc = WEAPON_CLASSES[i] as WeaponClass;
        const unlocked = Boolean(rackState.unlocked[wc]);
        const cal = clampCalibration(rackState.calibration[wc]);
        setSlot(wc, unlocked, cal, pulse);
        status.show(i, unlocked, cal);
      }
      flushSlots();
      status.flush();
      pad.track(playerPos);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      kit.disposeTracked();
    },
  };
}
