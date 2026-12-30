/**
 * 5-Weapon Attachment Sync & Shared Geometry/Material Cache for Unit K-04.
 *
 * Builds and caches procedural hard sci-fi geometries and `MeshStandardNodeMaterial`s
 * for all 5 Sector 01 weapon classes:
 * - `halberd`  (Sonic Pole-Cannon)
 * - `baton`    (Arc-Baton)
 * - `shotgun`  (Pneumatic Cannon)
 * - `rifle`    (Rail Rifle)
 * - `proptool` (Rigged Floodlight)
 *
 * Imports strictly from `three/webgpu` (never bare `three` or legacy WebGL renderers).
 * Swaps mounted weapon visibility in O(1) with zero per-swap geometry/material allocations
 * and read-only ECS projection.
 */
import * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../engine/forgetDrawn';
import type { WeaponClass } from '../../../sim/items';

import { createHardwareMaterial } from './prop-geo';
import { PLAYER_WEAPONS } from './weapons';

export interface WeaponMountMeta {
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly mountAxis: 'y' | 'x';
  readonly twoHanded: boolean;
  readonly foreGripOffset: readonly [number, number, number] | null;
}

export const WEAPON_MOUNT_META: Readonly<Record<WeaponClass, WeaponMountMeta>> = {
  halberd: {
    weaponClass: 'halberd',
    archetype: 'Sonic Pole-Cannon',
    mountAxis: 'y',
    twoHanded: true,
    foreGripOffset: [0, 0.36, 0],
  },
  baton: {
    weaponClass: 'baton',
    archetype: 'Arc-Baton',
    mountAxis: 'y',
    twoHanded: false,
    foreGripOffset: null,
  },
  shotgun: {
    weaponClass: 'shotgun',
    archetype: 'Pneumatic Cannon',
    mountAxis: 'x',
    twoHanded: true,
    foreGripOffset: [0.25, 0, 0],
  },
  rifle: {
    weaponClass: 'rifle',
    archetype: 'Rail Rifle',
    mountAxis: 'x',
    twoHanded: true,
    foreGripOffset: [0.26, 0, 0],
  },
  proptool: {
    weaponClass: 'proptool',
    archetype: 'Rigged Floodlight',
    mountAxis: 'y',
    twoHanded: false,
    foreGripOffset: null,
  },
};

export interface EquippedWeaponLike {
  readonly weaponClass?: WeaponClass | null;
}

export interface EquipmentSnapshotLike {
  readonly weapon?: EquippedWeaponLike | null;
}

export interface WeaponPartTemplate {
  readonly name: string;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardNodeMaterial;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly scale: readonly [number, number, number];
}

export interface CachedWeaponBlueprint {
  readonly weaponClass: WeaponClass;
  readonly archetype: string;
  readonly parts: readonly WeaponPartTemplate[];
}

export interface SharedWeaponCache {
  readonly materials: Readonly<Record<'hardware', THREE.MeshStandardNodeMaterial>>;
  readonly blueprints: Readonly<Record<WeaponClass, CachedWeaponBlueprint>>;
  readonly uniqueGeometries: ReadonlySet<THREE.BufferGeometry>;
}

export interface WeaponMountRig {
  readonly group: THREE.Group;
  readonly slots: Readonly<Record<WeaponClass, THREE.Group>>;
  syncWeapon(weaponClass: WeaponClass | null): void;
  currentWeapon(): WeaponClass | null;
  dispose(): void;
}

let sharedCache: SharedWeaponCache | null = null;
let sharedCacheRefs = 0;

export function getSharedWeaponCache(): SharedWeaponCache {
  if (sharedCache) return sharedCache;
  const materials = { hardware: createHardwareMaterial() };
  const geos = new Set<THREE.BufferGeometry>();
  function build(weaponClass: WeaponClass): CachedWeaponBlueprint {
    const geometry = PLAYER_WEAPONS[weaponClass]();
    geos.add(geometry);
    return {
      weaponClass,
      archetype: WEAPON_MOUNT_META[weaponClass].archetype,
      parts: [
        {
          name: 'assembly',
          geometry,
          material: materials.hardware,
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
        },
      ],
    };
  }
  sharedCache = {
    materials,
    blueprints: {
      halberd: build('halberd'),
      baton: build('baton'),
      shotgun: build('shotgun'),
      rifle: build('rifle'),
      proptool: build('proptool'),
    },
    uniqueGeometries: geos,
  };
  return sharedCache;
}

function evictSharedWeaponCache(): void {
  if (!sharedCache) return;
  for (const geo of sharedCache.uniqueGeometries) geo.dispose();
  for (const mat of Object.values(sharedCache.materials)) mat.dispose();
  sharedCache = null;
}

/** Acquires a counted reference to the shared weapon cache (pair with `releaseSharedWeaponCache`). */
export function acquireSharedWeaponCache(): SharedWeaponCache {
  const cache = getSharedWeaponCache();
  sharedCacheRefs++;
  return cache;
}

/** Releases one reference and disposes the shared cache once the last live holder releases. */
export function releaseSharedWeaponCache(): void {
  if (sharedCacheRefs > 0) sharedCacheRefs--;
  if (sharedCacheRefs === 0) evictSharedWeaponCache();
}

/** Disposes the shared weapon cache when no live rigs or holders still reference it. */
export function disposeSharedWeaponCache(): void {
  if (sharedCacheRefs > 0) return;
  evictSharedWeaponCache();
}

/** Type guard for the 5 Sector 01 weapon classes. */
export function isSector1WeaponClass(value: unknown): value is WeaponClass {
  return (
    value === 'halberd' ||
    value === 'baton' ||
    value === 'shotgun' ||
    value === 'rifle' ||
    value === 'proptool'
  );
}

/**
 * Pure read-only helper that resolves a `WeaponClass` from a weapon class string, equipped item,
 * or equipment snapshot without mutating the input.
 */
export function readEquippedWeaponClass(
  source: WeaponClass | EquippedWeaponLike | EquipmentSnapshotLike | null | undefined,
): WeaponClass | null {
  if (!source) return null;
  if (typeof source === 'string') {
    return isSector1WeaponClass(source) ? source : null;
  }
  if ('weapon' in source) {
    const wc = source.weapon?.weaponClass;
    return isSector1WeaponClass(wc) ? wc : null;
  }
  if ('weaponClass' in source) {
    return isSector1WeaponClass(source.weaponClass) ? source.weaponClass : null;
  }
  return null;
}

function createSlotGroup(blueprint: CachedWeaponBlueprint): THREE.Group {
  const slot = new THREE.Group();
  slot.name = `weapon_${blueprint.weaponClass}`;
  slot.visible = false;
  slot.userData.weaponClass = blueprint.weaponClass;
  slot.userData.archetype = blueprint.archetype;

  for (const part of blueprint.parts) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    mesh.name = `${blueprint.weaponClass}_${part.name}`;
    mesh.position.set(part.position[0], part.position[1], part.position[2]);
    mesh.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
    mesh.scale.set(part.scale[0], part.scale[1], part.scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    slot.add(mesh);
  }

  return slot;
}

/** Creates a pre-mounted 5-weapon rig backed by the ref-counted shared geometry & material cache. */
export function createWeaponMountRig(parent?: THREE.Object3D): WeaponMountRig {
  const cache = acquireSharedWeaponCache();

  const group = new THREE.Group();
  group.name = 'k04_weapon_mounts';
  if (parent) parent.add(group);

  const slots: Record<WeaponClass, THREE.Group> = {
    halberd: createSlotGroup(cache.blueprints.halberd),
    baton: createSlotGroup(cache.blueprints.baton),
    shotgun: createSlotGroup(cache.blueprints.shotgun),
    rifle: createSlotGroup(cache.blueprints.rifle),
    proptool: createSlotGroup(cache.blueprints.proptool),
  };

  group.add(slots.halberd, slots.baton, slots.shotgun, slots.rifle, slots.proptool);

  let activeWeapon: WeaponClass | null = null;
  let disposed = false;

  return {
    group,
    slots,
    syncWeapon(weaponClass) {
      if (disposed) return;
      const next = isSector1WeaponClass(weaponClass) ? weaponClass : null;
      if (next === activeWeapon) return;
      if (activeWeapon !== null) slots[activeWeapon].visible = false;
      if (next !== null) slots[next].visible = true;
      activeWeapon = next;
    },
    currentWeapon() {
      return activeWeapon;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      activeWeapon = null;
      for (const s of Object.values(slots)) s.visible = false;
      dropDrawn(group);
      group.clear();
      releaseSharedWeaponCache();
    },
  };
}
