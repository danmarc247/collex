import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  CALIBRATION_PIPS_PER_SLOT,
  createHubWeaponRackRig,
  HUB_WEAPON_RACK_POSITION,
  RIG_INSPECTION_PAD_POSITION,
  RIG_INSPECTION_PAD_PROXIMITY_RADIUS,
  RIG_INSPECTION_PAD_RADIUS,
  SOLIS_STATION_POSITION,
} from '../../../src/game/view/level/hubWeaponRack';
import { WEAPON_CLASS_NAMES, WEAPON_CLASSES, type WeaponClass } from '../../../src/sim/items/types';
import { createWeaponRackState, type WeaponRackState } from '../../../src/sim/items/weaponRack';
import { readModuleSource } from '../fixtures/moduleSource';

function freezeRackState(state: WeaponRackState): WeaponRackState {
  return Object.freeze({
    unlocked: Object.freeze({ ...state.unlocked }),
    calibration: Object.freeze({ ...state.calibration }),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('hubWeaponRack — 5 Sector 01 silhouettes & industrial rack geometry', () => {
  test('mounts industrial steel rack and 5 hard sci-fi weapon silhouettes onto optional parent', () => {
    const parent = new THREE.Group();
    const rig = createHubWeaponRackRig(parent);

    expect(parent.children).toContain(rig.group);
    expect(rig.group.name).toBe('hub_weapon_rack_and_pad');
    expect(rig.rackGroup.name).toBe('hub_weapon_rack');
    expect(rig.padGroup.name).toBe('hub_rig_inspection_pad');

    // All 5 weapon silhouettes batch into 2 meshes (body + accent) with per-vertex aSlot (0..4).
    expect(rig.weaponsBodyMesh).toBeInstanceOf(THREE.Mesh);
    expect(rig.weaponsAccentMesh).toBeInstanceOf(THREE.Mesh);
    expect(rig.weaponsBodyMesh.castShadow).toBe(false);
    expect(rig.weaponsAccentMesh.castShadow).toBe(false);
    for (const batchMesh of [rig.weaponsBodyMesh, rig.weaponsAccentMesh]) {
      expect(batchMesh.geometry).toBeInstanceOf(THREE.BufferGeometry);
      expect(batchMesh.geometry.attributes.position?.count).toBeGreaterThan(0);
      expect(batchMesh.geometry.attributes.aSlot?.count).toBe(batchMesh.geometry.attributes.position?.count);
      expect(batchMesh.name.toLowerCase()).not.toMatch(/sword|axe|spear|blade|mace|dagger|shield/);
      expect(batchMesh.geometry.name.toLowerCase()).not.toMatch(/sword|axe|spear|blade|mace|dagger|shield/);
    }

    for (const wc of WEAPON_CLASSES) {
      const slot = rig.slots[wc];
      expect(slot.weaponClass).toBe(wc);
      expect(slot.archetype).toBe(WEAPON_CLASS_NAMES[wc]);
      expect(slot.group.name).toBe(`rack_weapon_${wc}`);
      expect(slot.group.userData.weaponClass).toBe(wc);
      expect(slot.bodyMaterial).toBe(rig.weaponsBodyMesh.material);
      expect(slot.accentMaterial).toBe(rig.weaponsAccentMesh.material);
      expect(slot.bodyMaterial).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(slot.accentMaterial).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(slot.bodyMaterial.colorNode).toBeTruthy();
      expect(slot.bodyMaterial.emissiveNode).toBeTruthy();
      expect(slot.accentMaterial.emissiveNode).toBeTruthy();

      const names = slot.group.userData.parts as string[];
      expect(names.length).toBeGreaterThanOrEqual(7);
      for (const name of names)
        expect(name.toLowerCase()).not.toMatch(/sword|axe|spear|blade|mace|dagger|shield/);
    }

    // Pad bezel merged into steel frame batch (-1 draw call), not separate under padGroup.
    expect(rig.padGroup.getObjectByName('pad_bezel')).toBeUndefined();
    const steelFrameMesh = rig.rackGroup.getObjectByName(
      'hub_weapon_rack_hub_rack_steel_frame',
    ) as THREE.Mesh;
    expect(steelFrameMesh.geometry.userData.parts).toContain('pad_bezel');

    // Instanced rack subsystems: 5 bay headers + 75 calibration pips (5 × 15) + 4 pad beacons.
    expect(rig.slotBayMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(rig.slotBayMesh.count).toBe(5);
    expect(rig.slotBayMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);

    expect(rig.calibrationPipsMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(rig.calibrationPipsMesh.count).toBe(5 * CALIBRATION_PIPS_PER_SLOT);
    expect(rig.calibrationPipsMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);

    expect(rig.padBeaconMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(rig.padBeaconMesh.count).toBe(4);
    expect(rig.padBeaconMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);

    expect(rig.padDiscMesh).toBeInstanceOf(THREE.Mesh);
    expect(rig.padDiscMesh.material).toBeInstanceOf(THREE.MeshBasicNodeMaterial);
    const padDiscMat = rig.padDiscMesh.material as THREE.MeshBasicNodeMaterial;
    expect(padDiscMat.transparent).toBe(true);
    expect(padDiscMat.depthWrite).toBe(false);
    expect(padDiscMat.blending).toBe(THREE.AdditiveBlending);

    rig.dispose();
    expect(parent.children).not.toContain(rig.group);
  });
});

describe('hubWeaponRack — unlock state & calibration pip projection', () => {
  test('reflects unlocked weapon glows and 0..15 calibration pips from read-only WeaponRackState', () => {
    const rig = createHubWeaponRackRig();

    const state = freezeRackState(
      createWeaponRackState({
        unlocked: {
          halberd: true,
          baton: false,
          shotgun: true,
          rifle: true,
          proptool: false,
        },
        calibration: {
          halberd: 5,
          baton: 3,
          shotgun: 0,
          rifle: 15,
          proptool: 12,
        },
      }),
    );

    rig.sync(state, null, Math.PI * 0.5);

    expect(rig.slots.halberd.isUnlocked()).toBe(true);
    expect(rig.slots.halberd.calibrationLevel()).toBe(5);
    expect(rig.slots.baton.isUnlocked()).toBe(false);
    expect(rig.slots.baton.calibrationLevel()).toBe(3);
    expect(rig.slots.shotgun.isUnlocked()).toBe(true);
    expect(rig.slots.shotgun.calibrationLevel()).toBe(0);
    expect(rig.slots.rifle.isUnlocked()).toBe(true);
    expect(rig.slots.rifle.calibrationLevel()).toBe(15);
    expect(rig.slots.proptool.isUnlocked()).toBe(false);
    expect(rig.slots.proptool.calibrationLevel()).toBe(12);

    // Inspect batched slot DataTexture RGBA channels (r = unlock, g = calibration * 17)
    const slotStateData = rig.weaponsBodyMesh.userData.slotStateData as Uint8Array;
    expect(slotStateData).toBeInstanceOf(Uint8Array);
    expect([slotStateData[0], slotStateData[1]]).toEqual([255, 85]); // halberd: unlocked, cal 5
    expect([slotStateData[4], slotStateData[5]]).toEqual([0, 0]); // baton: locked
    expect([slotStateData[8], slotStateData[9]]).toEqual([255, 0]); // shotgun: unlocked, cal 0
    expect([slotStateData[12], slotStateData[13]]).toEqual([255, 255]); // rifle: unlocked, cal 15
    expect([slotStateData[16], slotStateData[17]]).toEqual([0, 0]); // proptool: locked

    // Inspect instanced bay header & 15-pip calibration attributes directly.
    const bayUnlockAttr = rig.slotBayMesh.userData.unlockAttr as THREE.InstancedBufferAttribute;
    const pipStateAttr = rig.calibrationPipsMesh.userData.stateAttr as THREE.InstancedBufferAttribute;
    expect(bayUnlockAttr).toBeInstanceOf(THREE.InstancedBufferAttribute);
    expect(pipStateAttr).toBeInstanceOf(THREE.InstancedBufferAttribute);

    // halberd (0): unlocked, cal 5 | baton (1): locked | shotgun (2): unlocked, cal 0 | rifle (3): unlocked, cal 15
    expect(bayUnlockAttr.getX(0)).toBeGreaterThan(0.5);
    expect(bayUnlockAttr.getX(1)).toBe(0);
    expect(bayUnlockAttr.getX(2)).toBeCloseTo(0.55, 5);
    expect(bayUnlockAttr.getX(3)).toBeCloseTo(1.0, 5);
    expect(bayUnlockAttr.getX(4)).toBe(0);

    // Halberd pips 0..4 active (1.0), 5..14 standby (0.14)
    for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
      expect(pipStateAttr.getX(p)).toBeCloseTo(p < 5 ? 1.0 : 0.14, 5);
    }
    // Baton (locked) pips all dim (0.02)
    for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
      expect(pipStateAttr.getX(CALIBRATION_PIPS_PER_SLOT + p)).toBeCloseTo(0.02, 5);
    }
    // Rifle (unlocked, cal 15) pips all active (1.0)
    for (let p = 0; p < CALIBRATION_PIPS_PER_SLOT; p++) {
      expect(pipStateAttr.getX(3 * CALIBRATION_PIPS_PER_SLOT + p)).toBeCloseTo(1.0, 5);
    }

    // Updating state toggles unlock & calibration cleanly without recreating materials.
    const nextState = freezeRackState(
      createWeaponRackState({
        unlocked: {
          halberd: true,
          baton: true,
          shotgun: true,
          rifle: true,
          proptool: true,
        },
        calibration: {
          halberd: 15,
          baton: 8,
          shotgun: 1,
          rifle: 15,
          proptool: 10,
        },
      }),
    );

    rig.sync(nextState, null, 1.25);

    for (const wc of WEAPON_CLASSES) {
      expect(rig.slots[wc].isUnlocked()).toBe(true);
      expect(rig.slots[wc].calibrationLevel()).toBe(nextState.calibration[wc]);
    }

    rig.dispose();
  });

  test('clamps invalid calibration values and sanitizes non-finite pulsePhase', () => {
    const rig = createHubWeaponRackRig();
    const malformed = freezeRackState({
      unlocked: {
        halberd: true,
        baton: true,
        shotgun: false,
        rifle: true,
        proptool: false,
      },
      calibration: {
        halberd: 99,
        baton: -5,
        shotgun: Number.NaN,
        rifle: 7.9,
        proptool: Number.POSITIVE_INFINITY,
      },
    });

    rig.sync(malformed, { x: Number.NaN, z: Number.POSITIVE_INFINITY }, Number.NaN);

    expect(rig.slots.halberd.calibrationLevel()).toBe(15);
    expect(rig.slots.baton.calibrationLevel()).toBe(0);
    expect(rig.slots.shotgun.calibrationLevel()).toBe(0);
    expect(rig.slots.rifle.calibrationLevel()).toBe(7);
    expect(rig.slots.proptool.calibrationLevel()).toBe(0);
    expect(rig.isPlayerHighlighted()).toBe(false);

    rig.dispose();
  });
});

describe('hubWeaponRack — Rig Inspection Pad placement & proximity highlight', () => {
  test('positions rack and inspection pad adjacent to Dr. Maren Solis and detects K-04 on pad', () => {
    const rig = createHubWeaponRackRig();

    expect(rig.padPosition).toEqual(RIG_INSPECTION_PAD_POSITION);

    const dxSolisPad = rig.padPosition.x - SOLIS_STATION_POSITION.x;
    const dzSolisPad = rig.padPosition.z - SOLIS_STATION_POSITION.z;
    const distSolisToPad = Math.hypot(dxSolisPad, dzSolisPad);
    expect(distSolisToPad).toBeGreaterThan(0.8);
    expect(distSolisToPad).toBeLessThan(3.5);

    const dxSolisRack = HUB_WEAPON_RACK_POSITION.x - SOLIS_STATION_POSITION.x;
    const dzSolisRack = HUB_WEAPON_RACK_POSITION.z - SOLIS_STATION_POSITION.z;
    expect(Math.hypot(dxSolisRack, dzSolisRack)).toBeLessThan(3.5);

    // Exact center and edge checks
    expect(rig.isPlayerOnPad(rig.padPosition.x, rig.padPosition.z)).toBe(true);
    expect(rig.isPlayerOnPad(rig.padPosition.x + RIG_INSPECTION_PAD_RADIUS * 0.85, rig.padPosition.z)).toBe(
      true,
    );
    expect(rig.isPlayerOnPad(rig.padPosition.x + RIG_INSPECTION_PAD_RADIUS + 0.05, rig.padPosition.z)).toBe(
      false,
    );
    expect(rig.isPlayerOnPad(Number.NaN, rig.padPosition.z)).toBe(false);
    expect(rig.isPlayerOnPad(rig.padPosition.x, Number.POSITIVE_INFINITY)).toBe(false);

    const state = createWeaponRackState();

    // Far away -> no highlight
    rig.sync(state, { x: 0, z: 0 }, 0);
    expect(rig.isPlayerHighlighted()).toBe(false);

    // Within proximity pre-highlight ring -> highlighted
    rig.sync(
      state,
      {
        x: rig.padPosition.x + (RIG_INSPECTION_PAD_RADIUS + RIG_INSPECTION_PAD_PROXIMITY_RADIUS) * 0.5,
        z: rig.padPosition.z,
      },
      0.5,
    );
    expect(rig.isPlayerHighlighted()).toBe(true);

    // Stepping directly onto pad -> highlighted
    rig.sync(state, { x: rig.padPosition.x, z: rig.padPosition.z }, 1.0);
    expect(rig.isPlayerHighlighted()).toBe(true);

    // Stepping off far away -> highlight clears
    rig.sync(state, { x: 10, z: 10 }, 1.5);
    expect(rig.isPlayerHighlighted()).toBe(false);

    rig.dispose();
  });
});

describe('hubWeaponRack — zero-allocation sync & clean dispose lifecycle', () => {
  test('performs zero scene-graph or geometry/material allocations across 300 sync frames', () => {
    const rig = createHubWeaponRackRig();
    const stateA = freezeRackState(
      createWeaponRackState({
        unlocked: { halberd: true, rifle: true },
        calibration: { halberd: 4, rifle: 11 },
      }),
    );
    const stateB = freezeRackState(
      createWeaponRackState({
        unlocked: { halberd: true, baton: true, shotgun: true, rifle: true, proptool: true },
        calibration: { halberd: 15, baton: 7, shotgun: 9, rifle: 15, proptool: 3 },
      }),
    );

    const slotChildrenSnapshot = new Map<WeaponClass, readonly THREE.Object3D[]>();
    for (const wc of WEAPON_CLASSES) {
      slotChildrenSnapshot.set(wc, rig.slots[wc].group.children.slice());
    }

    const groupAddSpy = vi.spyOn(rig.group, 'add');
    const groupRemoveSpy = vi.spyOn(rig.group, 'remove');
    const rackAddSpy = vi.spyOn(rig.rackGroup, 'add');
    const padAddSpy = vi.spyOn(rig.padGroup, 'add');
    const rendered = new Set<THREE.BufferGeometry>();
    rig.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) rendered.add(obj.geometry);
    });
    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const texDisposeSpy = vi.spyOn(THREE.Texture.prototype, 'dispose');

    const playerPos = { x: rig.padPosition.x, z: rig.padPosition.z };
    for (let frame = 0; frame < 300; frame++) {
      rig.sync(frame % 2 === 0 ? stateA : stateB, playerPos, frame * 0.1);
    }

    expect(groupAddSpy).not.toHaveBeenCalled();
    expect(groupRemoveSpy).not.toHaveBeenCalled();
    expect(rackAddSpy).not.toHaveBeenCalled();
    expect(padAddSpy).not.toHaveBeenCalled();
    expect(geoDisposeSpy).not.toHaveBeenCalled();
    expect(texDisposeSpy).not.toHaveBeenCalled();

    for (const wc of WEAPON_CLASSES) {
      expect(rig.slots[wc].group.children).toEqual(slotChildrenSnapshot.get(wc));
    }

    // dispose() cleans up all geometries/materials/DataTexture once and ignores subsequent sync/dispose calls.
    rig.dispose();
    const disposedCount = geoDisposeSpy.mock.calls.length;
    expect(disposedCount).toBe(rendered.size);
    expect(new Set(geoDisposeSpy.mock.contexts)).toEqual(rendered);
    expect(texDisposeSpy).toHaveBeenCalledTimes(1);
    expect(rig.group.children).toHaveLength(0);

    rig.sync(stateB, playerPos, 2.0);
    rig.dispose();
    expect(geoDisposeSpy).toHaveBeenCalledTimes(disposedCount);
    expect(texDisposeSpy).toHaveBeenCalledTimes(1);
  });
});

describe('hubWeaponRack — WebGPU/TSL import hygiene', () => {
  test('imports strictly from three/webgpu, three/tsl and BufferGeometryUtils with zero bare three or WebGLRenderer references', () => {
    const source = readModuleSource('src/game/view/level/hubWeaponRack.ts');

    const codeWithoutComments = source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

    const importLines = codeWithoutComments
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('import ') || (l.startsWith('export ') && l.includes(' from ')));

    const threeImports = importLines.filter((l) => /['"]three/.test(l));
    expect(threeImports.length).toBeGreaterThanOrEqual(1);
    for (const imp of threeImports) {
      expect(imp).toMatch(/from ['"]three\/(webgpu|tsl|addons\/utils\/BufferGeometryUtils\.js)['"]/);
    }

    expect(codeWithoutComments).not.toMatch(/from ['"]three['"]/);
    expect(codeWithoutComments).not.toMatch(/WebGLRenderer/);
    expect(codeWithoutComments).not.toMatch(
      /ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer/,
    );
  });
});
