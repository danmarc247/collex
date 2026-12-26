/** Positions, slots and what the rack returns. */

import type * as THREE from 'three/webgpu';
import type { WeaponClass, WeaponRackState } from '../../../../sim/items';

export interface HubRackPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface PlayerPosLike {
  readonly x: number;
  readonly z: number;
  readonly y?: number;
}

export interface WeaponRackSlotRig {
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly group: THREE.Group;
  readonly bodyMaterial: THREE.MeshStandardNodeMaterial;
  readonly accentMaterial: THREE.MeshStandardNodeMaterial;
  isUnlocked(): boolean;
  calibrationLevel(): number;
}

export interface HubWeaponRackRig {
  readonly group: THREE.Group;
  readonly rackGroup: THREE.Group;
  readonly padGroup: THREE.Group;
  readonly padPosition: HubRackPosition;
  readonly slots: Readonly<Record<WeaponClass, WeaponRackSlotRig>>;
  readonly weaponsBodyMesh: THREE.Mesh;
  readonly weaponsAccentMesh: THREE.Mesh;
  readonly slotBayMesh: THREE.InstancedMesh;
  readonly calibrationPipsMesh: THREE.InstancedMesh;
  readonly padBeaconMesh: THREE.InstancedMesh;
  readonly padDiscMesh: THREE.Mesh;
  sync(rackState: WeaponRackState, playerPos: PlayerPosLike | null | undefined, pulsePhase: number): void;
  isPlayerOnPad(x: number, z: number): boolean;
  isPlayerHighlighted(): boolean;
  dispose(): void;
}
