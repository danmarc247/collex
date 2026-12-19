import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createWeaponMountRig,
  disposeSharedWeaponCache,
  getSharedWeaponCache,
  isSector1WeaponClass,
  readEquippedWeaponClass,
  SECTOR1_WEAPON_CLASSES,
  WEAPON_MOUNT_META,
} from '../../../src/game/view/actors/weaponMounts';
import type { WeaponClass } from '../../../src/sim/items/types';

const ALL_CLASSES: readonly WeaponClass[] = ['halberd', 'baton', 'shotgun', 'rifle', 'proptool'];

afterEach(() => {
  vi.restoreAllMocks();
  disposeSharedWeaponCache();
});

describe('weaponMounts — 5 Sector 01 hard sci-fi weapon classes', () => {
  test('pre-mounts all 5 Sector 01 classes with BufferGeometry + MeshStandardNodeMaterial and O(1) visibility toggle', () => {
    const handSocket = new THREE.Group();
    const rig = createWeaponMountRig(handSocket);

    expect(handSocket.children).toContain(rig.group);
    expect(rig.group.name).toBe('k04_weapon_mounts');
    expect(rig.currentWeapon()).toBeNull();
    expect(rig.group.children).toHaveLength(5);
    expect(SECTOR1_WEAPON_CLASSES).toEqual(ALL_CLASSES);

    // Initially all 5 weapon slots are hidden.
    for (const wc of ALL_CLASSES) {
      const slot = rig.slots[wc];
      expect(slot.name).toBe(`weapon_${wc}`);
      expect(slot.visible).toBe(false);
      expect(slot.userData.weaponClass).toBe(wc);
      expect(slot.userData.archetype).toBe(WEAPON_MOUNT_META[wc].archetype);
      expect(slot.children.length).toBeGreaterThanOrEqual(5);

      for (const child of slot.children) {
        expect(child).toBeInstanceOf(THREE.Mesh);
        const mesh = child as THREE.Mesh;
        expect(mesh.geometry).toBeInstanceOf(THREE.BufferGeometry);
        expect(mesh.geometry.attributes.position?.count).toBeGreaterThan(0);
        expect(mesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      }
    }

    // Swapping through each of the 5 classes activates only that slot.
    for (const active of ALL_CLASSES) {
      rig.syncWeapon(active);
      expect(rig.currentWeapon()).toBe(active);
      for (const candidate of ALL_CLASSES) {
        expect(rig.slots[candidate].visible).toBe(candidate === active);
      }
    }

    // Clearing active weapon hides all slots.
    rig.syncWeapon(null);
    expect(rig.currentWeapon()).toBeNull();
    for (const wc of ALL_CLASSES) {
      expect(rig.slots[wc].visible).toBe(false);
    }

    rig.dispose();
    expect(handSocket.children).not.toContain(rig.group);
    expect(rig.group.children).toHaveLength(0);
    expect(rig.currentWeapon()).toBeNull();
  });

  test('maps Sector 01 archetypes to hard sci-fi tools and firearms (zero medieval swords/axes)', () => {
    expect(WEAPON_MOUNT_META.halberd.archetype).toBe('Sonic Pole-Cannon');
    expect(WEAPON_MOUNT_META.baton.archetype).toBe('Arc-Baton');
    expect(WEAPON_MOUNT_META.shotgun.archetype).toBe('Pneumatic Cannon');
    expect(WEAPON_MOUNT_META.rifle.archetype).toBe('Rail Rifle');
    expect(WEAPON_MOUNT_META.proptool.archetype).toBe('Rigged Floodlight');

    const cache = getSharedWeaponCache();
    for (const wc of ALL_CLASSES) {
      const blueprint = cache.blueprints[wc];
      expect(blueprint.archetype).toBe(WEAPON_MOUNT_META[wc].archetype);
      expect(blueprint.archetype.toLowerCase()).not.toMatch(/sword|axe|spear|blade|mace|dagger|shield/);
      for (const part of blueprint.parts) {
        expect(part.name.toLowerCase()).not.toMatch(/sword|axe|spear|blade|mace|dagger|shield/);
        expect(part.geometry.name.toLowerCase()).not.toMatch(/sword|axe|spear|blade|mace|dagger|shield/);
      }
    }
  });
});

describe('weaponMounts — shared geometry & MeshStandardNodeMaterial cache reuse', () => {
  test('reuses identical BufferGeometry and MeshStandardNodeMaterial instances across multiple rig instances', () => {
    const cacheBefore = getSharedWeaponCache();
    const rigA = createWeaponMountRig();
    const rigB = createWeaponMountRig();
    const cacheAfter = getSharedWeaponCache();

    expect(cacheAfter).toBe(cacheBefore);
    expect(rigA.group).not.toBe(rigB.group);

    for (const wc of ALL_CLASSES) {
      const slotA = rigA.slots[wc];
      const slotB = rigB.slots[wc];
      expect(slotA).not.toBe(slotB);
      expect(slotA.children).toHaveLength(slotB.children.length);

      for (let i = 0; i < slotA.children.length; i++) {
        const meshA = slotA.children[i] as THREE.Mesh;
        const meshB = slotB.children[i] as THREE.Mesh;
        expect(meshA).not.toBe(meshB);
        expect(meshA.geometry).toBe(meshB.geometry);
        expect(meshA.material).toBe(meshB.material);
        expect(cacheAfter.uniqueGeometries.has(meshA.geometry)).toBe(true);
      }
    }

    // Disposing rigA must not dispose shared geometries/materials or affect rigB.
    const spyGeoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const spyMatDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');

    rigA.dispose();
    expect(spyGeoDispose).not.toHaveBeenCalled();
    expect(spyMatDispose).not.toHaveBeenCalled();

    // rigA safely ignores post-dispose syncWeapon calls.
    rigA.syncWeapon('rifle');
    expect(rigA.currentWeapon()).toBeNull();

    // rigB remains fully functional.
    rigB.syncWeapon('proptool');
    expect(rigB.currentWeapon()).toBe('proptool');
    expect(rigB.slots.proptool.visible).toBe(true);

    rigB.dispose();

    // Explicit shared cache teardown disposes all unique cached geometries and materials once.
    const expectedGeos = cacheAfter.uniqueGeometries.size;
    const expectedMats = Object.keys(cacheAfter.materials).length;
    disposeSharedWeaponCache();
    expect(spyGeoDispose).toHaveBeenCalledTimes(expectedGeos);
    expect(spyMatDispose).toHaveBeenCalledTimes(expectedMats);
  });
});

describe('weaponMounts — zero-allocation O(1) swap & read-only ECS sync', () => {
  test('performs zero geometry, material, mesh, or scene-graph child allocations during weapon swaps', () => {
    const rig = createWeaponMountRig();
    rig.syncWeapon('halberd');

    // Snapshot all mesh/geometry/material identities across every slot.
    const meshRefs = new Map<WeaponClass, readonly THREE.Mesh[]>();
    for (const wc of ALL_CLASSES) {
      meshRefs.set(wc, rig.slots[wc].children.slice() as THREE.Mesh[]);
    }

    const addSpy = vi.spyOn(rig.group, 'add');
    const removeSpy = vi.spyOn(rig.group, 'remove');
    const clearSpy = vi.spyOn(rig.group, 'clear');
    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');

    // Spy on geometry & material attribute creation / cloning paths.
    const cacheBefore = getSharedWeaponCache();
    const geoCountBefore = cacheBefore.uniqueGeometries.size;
    const matValuesBefore = Object.values(cacheBefore.materials);

    // 250 rapid swaps across all 5 classes + idempotent repeats + null clears.
    for (let i = 0; i < 50; i++) {
      for (const wc of ALL_CLASSES) {
        rig.syncWeapon(wc);
        rig.syncWeapon(wc); // idempotent repeat
      }
    }
    rig.syncWeapon(null);
    rig.syncWeapon('rifle');

    expect(addSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(geoDisposeSpy).not.toHaveBeenCalled();

    const cacheAfter = getSharedWeaponCache();
    expect(cacheAfter).toBe(cacheBefore);
    expect(cacheAfter.uniqueGeometries.size).toBe(geoCountBefore);
    expect(Object.values(cacheAfter.materials)).toEqual(matValuesBefore);

    // Verify exact mesh instance identity stability across all slots.
    for (const wc of ALL_CLASSES) {
      expect(rig.slots[wc].children).toEqual(meshRefs.get(wc));
      expect(rig.slots[wc].visible).toBe(wc === 'rifle');
    }

    rig.dispose();
  });

  test('readEquippedWeaponClass extracts WeaponClass from frozen ECS snapshots without mutation', () => {
    const frozenItem = Object.freeze({ weaponClass: 'shotgun' as const });
    const frozenEquipped = Object.freeze({ weapon: frozenItem });

    expect(readEquippedWeaponClass('halberd')).toBe('halberd');
    expect(readEquippedWeaponClass(frozenItem)).toBe('shotgun');
    expect(readEquippedWeaponClass(frozenEquipped)).toBe('shotgun');
    expect(readEquippedWeaponClass(Object.freeze({ weapon: null }))).toBeNull();
    expect(readEquippedWeaponClass(null)).toBeNull();
    expect(readEquippedWeaponClass(undefined)).toBeNull();
    expect(readEquippedWeaponClass('invalid_sword' as unknown as WeaponClass)).toBeNull();

    expect(isSector1WeaponClass('rifle')).toBe(true);
    expect(isSector1WeaponClass('proptool')).toBe(true);
    expect(isSector1WeaponClass('longsword')).toBe(false);

    const rig = createWeaponMountRig();
    rig.syncWeapon(readEquippedWeaponClass(frozenEquipped));
    expect(rig.currentWeapon()).toBe('shotgun');
    expect(rig.slots.shotgun.visible).toBe(true);
    rig.dispose();
  });
});

describe('weaponMounts — three/webgpu-only import hygiene', () => {
  test('imports strictly from three/webgpu with zero bare three or WebGLRenderer references', () => {
    const sourcePath = resolve(import.meta.dirname, '../../../src/game/view/actors/weaponMounts.ts');
    const source = readFileSync(sourcePath, 'utf8');

    const codeWithoutComments = source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

    const importLines = codeWithoutComments
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('import ') || (l.startsWith('export ') && l.includes(' from ')));

    const threeImports = importLines.filter((l) => /['"]three/.test(l));
    expect(threeImports).toHaveLength(1);
    expect(threeImports[0]).toMatch(/from ['"]three\/webgpu['"]/);

    expect(codeWithoutComments).not.toMatch(/from ['"]three['"]/);
    expect(codeWithoutComments).not.toMatch(/WebGLRenderer/);
    expect(codeWithoutComments).not.toMatch(
      /ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer/,
    );
  });
});
