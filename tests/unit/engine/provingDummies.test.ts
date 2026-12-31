import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createProvingDummiesRig,
  disposeSharedProvingDummyCache,
  getSharedProvingDummyCache,
  MAX_PROVING_DUMMIES,
  PROVING_DUMMY_HIT_FLASH_COLOR,
  PROVING_DUMMY_PRESETS,
} from '../../../src/game/view/actors/provingDummies';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { createFurniture } from '../../../src/game/view/level/props/furniture';
import { buildHub } from '../../../src/sim/level/hub';
import {
  createProvingBay,
  damageProvingTarget,
  PROVING_BAY_CONSTANTS,
  resolveProvingBayCenter,
  selectProvingMode,
  snapshotProvingBay,
  stepProvingBay,
} from '../../../src/sim/systems/provingBay';

afterEach(() => {
  vi.restoreAllMocks();
  disposeSharedProvingDummyCache();
});

describe('provingDummies — presets, visibility & distinct silhouettes', () => {
  test('the tipped pedestal stays on the floor in all three modes', () => {
    const rig = createProvingDummiesRig(new THREE.Group());
    const bay = createProvingBay({ seed: 7 });
    for (const mode of ['single_standin', 'three_pack_cluster', 'armored_elite'] as const) {
      selectProvingMode(bay, mode);
      const snap = snapshotProvingBay(bay);
      for (const defeated of [false, true, false]) {
        rig.sync({ ...snap, targets: snap.targets.map((t) => ({ ...t, defeated })) });
        for (const slot of rig.slots) {
          if (!slot.root.visible) continue;
          const plates = [slot.standardPlates, slot.clusterPlates, slot.elitePlates].find((g) => g.visible);
          if (!plates) throw new Error('Missing target');
          expect(new THREE.Box3().setFromObject(plates, true).min.y, mode).toBeCloseTo(0, 4);
        }
      }
    }
    rig.dispose();
  });

  test.each([false, true])('the Outpost-04 screen clears the elite shoulder (compact %s)', (compact) => {
    const level = buildHub(7, 0);
    const center = resolveProvingBayCenter(level);
    const screen = level.props.find(
      (p) => p.kind === 'telescreen' && Math.hypot(p.x - center.x, p.z - center.z) < 1.2,
    );
    if (!screen) throw new Error('Missing bay monitor');
    const material = new THREE.MeshBasicMaterial();
    const props = createFurniture(
      { ...level, props: [Object.freeze(screen)] },
      material,
      [],
      compact,
      ZONE_PALETTES.projection_sanctuary,
      'projection_sanctuary',
    );
    const mesh = props.meshes[0];
    if (!mesh) throw new Error('Missing monitor mesh');
    const monitor = new THREE.Box3().setFromObject(mesh);
    const rig = createProvingDummiesRig(new THREE.Group());
    rig.sync(snapshotProvingBay(createProvingBay({ seed: 7, center, initialMode: 'armored_elite' })));
    const slot = rig.slots[0];
    if (!slot) throw new Error('Missing elite target');
    const elite = new THREE.Box3().setFromObject(slot.elitePlates, true);
    expect(monitor.min.y).toBeCloseTo(0, 4);
    expect(monitor.min.x - elite.max.x).toBeGreaterThan(0.04);
    rig.dispose();
    props.dispose();
    material.dispose();
  });

  test('visor centre and both tips sit just proud of each helmet socket', () => {
    const rig = createProvingDummiesRig(new THREE.Group());
    const slot = rig.slots[0];
    if (!slot) throw new Error('Missing first dummy');
    slot.bodyGroup.updateMatrixWorld(true);
    for (const plates of [slot.standardPlates, slot.clusterPlates, slot.elitePlates]) {
      for (const x of [-0.102, 0, 0.102]) {
        const ray = new THREE.Raycaster(
          new THREE.Vector3(x, x === 0 ? 1.59 : 1.581, 1),
          new THREE.Vector3(0, 0, -1),
        );
        const lens = ray.intersectObject(slot.visor)[0];
        const socket = ray.intersectObject(plates)[0];
        if (!lens || !socket) throw new Error(`Missing visor or socket on ${plates.name} at ${x}`);
        const depth = socket.distance - lens.distance;
        expect(depth, plates.name).toBeGreaterThan(0.005);
        expect(depth, plates.name).toBeLessThan(0.025);
      }
    }
    rig.dispose();
  });

  test('renders 1, 3, and 1 active dummies across single_standin, three_pack_cluster, and armored_elite', () => {
    const parent = new THREE.Group();
    const rig = createProvingDummiesRig(parent);

    expect(parent.children).toContain(rig.group);
    expect(rig.group.name).toBe('proving_bay_dummies');
    expect(rig.slots).toHaveLength(MAX_PROVING_DUMMIES);
    expect(rig.visibleCount()).toBe(0);

    const bay = createProvingBay({ seed: 7, initialMode: 'single_standin' });

    // 1) single_standin -> 1 visible dummy with standard silhouette & floor telegraph ring
    const standinSnap = snapshotProvingBay(bay);
    rig.sync(standinSnap);
    expect(rig.visibleCount()).toBe(1);
    expect(rig.slots[0]?.root.visible).toBe(true);
    expect(rig.slots[1]?.root.visible).toBe(false);
    expect(rig.slots[2]?.root.visible).toBe(false);

    const standinTarget = standinSnap.targets[0];
    expect(standinTarget).toBeDefined();
    expect(rig.slots[0]?.root.position.x).toBeCloseTo(standinTarget?.x ?? 0);
    expect(rig.slots[0]?.root.position.z).toBeCloseTo(standinTarget?.z ?? 0);
    expect(rig.slots[0]?.standardPlates.visible).toBe(true);
    expect(rig.slots[0]?.clusterPlates.visible).toBe(false);
    expect(rig.slots[0]?.elitePlates.visible).toBe(false);
    expect(rig.slots[0]?.bodyGroup.scale.x).toBeCloseTo(PROVING_DUMMY_PRESETS.single_standin.bodyScale[0]);
    expect(rig.slots[0]?.telegraphGroup.visible).toBe(true);
    expect(rig.slots[0]?.telegraphRing.visible).toBe(true);
    const standinRingScale = rig.slots[0]?.telegraphGroup.scale.x ?? 0;

    // 2) three_pack_cluster -> 3 visible dummies in triangle formation with cluster plates & rings
    selectProvingMode(bay, 'three_pack_cluster');
    const clusterSnap = snapshotProvingBay(bay);
    rig.sync(clusterSnap);
    expect(rig.visibleCount()).toBe(3);

    for (let i = 0; i < 3; i++) {
      const slot = rig.slots[i];
      const target = clusterSnap.targets[i];
      expect(slot?.root.visible).toBe(true);
      expect(slot?.root.position.x).toBeCloseTo(target?.x ?? 0);
      expect(slot?.root.position.z).toBeCloseTo(target?.z ?? 0);
      expect(slot?.standardPlates.visible).toBe(false);
      expect(slot?.clusterPlates.visible).toBe(true);
      expect(slot?.elitePlates.visible).toBe(false);
      expect(slot?.bodyGroup.scale.x).toBeCloseTo(PROVING_DUMMY_PRESETS.three_pack_cluster.bodyScale[0]);
      expect(slot?.telegraphGroup.visible).toBe(true);
      expect(slot?.telegraphRing.visible).toBe(true);
    }

    // 3) armored_elite -> 1 visible heavy elite dummy with larger scale, elite plates, and wider ring
    selectProvingMode(bay, 'armored_elite');
    const eliteSnap = snapshotProvingBay(bay);
    rig.sync(eliteSnap);
    expect(rig.visibleCount()).toBe(1);
    expect(rig.slots[0]?.root.visible).toBe(true);
    expect(rig.slots[1]?.root.visible).toBe(false);
    expect(rig.slots[2]?.root.visible).toBe(false);
    expect(rig.slots[0]?.standardPlates.visible).toBe(false);
    expect(rig.slots[0]?.clusterPlates.visible).toBe(false);
    expect(rig.slots[0]?.elitePlates.visible).toBe(true);
    expect(rig.slots[0]?.bodyGroup.scale.x).toBeCloseTo(PROVING_DUMMY_PRESETS.armored_elite.bodyScale[0]);
    expect(rig.slots[0]?.bodyGroup.scale.x).toBeGreaterThan(
      PROVING_DUMMY_PRESETS.single_standin.bodyScale[0],
    );
    expect(rig.slots[0]?.telegraphGroup.scale.x ?? 0).toBeGreaterThan(standinRingScale);

    // 4) null/empty sync hides all slots cleanly
    rig.sync(null);
    expect(rig.visibleCount()).toBe(0);
    expect(rig.slots[0]?.root.visible).toBe(false);

    rig.dispose();
  });
});

describe('provingDummies — hit-flash emissive pulse & read-only sync', () => {
  test('toggles hit-flash emissive pulse from target.hitFlashSteps > 0 and decays cleanly to zero', () => {
    const rig = createProvingDummiesRig();
    const bay = createProvingBay({ seed: 11, initialMode: 'single_standin' });

    const baselineSnap = snapshotProvingBay(bay);
    rig.sync(baselineSnap);
    const slot0 = rig.slots[0];
    expect(slot0).toBeDefined();
    expect(slot0?.armorMat.emissiveIntensity).toBe(0);
    expect(slot0?.armorMat.emissive.getHex()).toBe(0x000000);

    const targetId = baselineSnap.targets[0]?.id ?? '';
    damageProvingTarget(bay, targetId, { amount: 150, crit: true });

    const hitSnap = snapshotProvingBay(bay);
    expect(hitSnap.targets[0]?.hitFlashSteps).toBe(PROVING_BAY_CONSTANTS.hitFlashSteps);
    rig.sync(hitSnap);

    expect(slot0?.armorMat.emissive.getHex()).toBe(PROVING_DUMMY_HIT_FLASH_COLOR);
    expect(slot0?.armorMat.emissiveIntensity).toBeGreaterThan(1.5);
    const peakFlash = slot0?.armorMat.emissiveIntensity ?? 0;

    // Advance 3 sim steps -> hitFlashSteps decays halfway, flash intensity reduces smoothly
    for (let i = 0; i < 3; i++) {
      stepProvingBay(bay);
    }
    const midSnap = snapshotProvingBay(bay);
    expect(midSnap.targets[0]?.hitFlashSteps).toBe(3);
    rig.sync(midSnap);
    expect(slot0?.armorMat.emissiveIntensity).toBeGreaterThan(0);
    expect(slot0?.armorMat.emissiveIntensity).toBeLessThan(peakFlash);

    // Advance remaining 3 steps -> hitFlashSteps reaches 0, emissive resets to 0
    for (let i = 0; i < 3; i++) {
      stepProvingBay(bay);
    }
    const cooledSnap = snapshotProvingBay(bay);
    expect(cooledSnap.targets[0]?.hitFlashSteps).toBe(0);
    rig.sync(cooledSnap);
    expect(slot0?.armorMat.emissiveIntensity).toBe(0);
    expect(slot0?.armorMat.emissive.getHex()).toBe(0x000000);

    rig.dispose();
  });

  test('pulses hit-flash independently per dummy in three_pack_cluster without affecting unhit neighbors', () => {
    const rig = createProvingDummiesRig();
    const bay = createProvingBay({ seed: 22, initialMode: 'three_pack_cluster' });
    const initialSnap = snapshotProvingBay(bay);
    const hitTargetId = initialSnap.targets[1]?.id ?? '';

    damageProvingTarget(bay, hitTargetId, { amount: 90 });
    const afterHitSnap = snapshotProvingBay(bay);
    rig.sync(afterHitSnap);

    expect(rig.slots[0]?.armorMat.emissiveIntensity).toBe(0);
    expect(rig.slots[1]?.armorMat.emissiveIntensity).toBeGreaterThan(0);
    expect(rig.slots[1]?.armorMat.emissive.getHex()).toBe(PROVING_DUMMY_HIT_FLASH_COLOR);
    expect(rig.slots[2]?.armorMat.emissiveIntensity).toBe(0);

    rig.dispose();
  });
});

describe('provingDummies — zero per-frame allocations & shared cache reuse', () => {
  test('uses BufferGeometry + MeshStandardNodeMaterial everywhere and shares cached assets across rigs', () => {
    const cacheBefore = getSharedProvingDummyCache();
    const rigA = createProvingDummiesRig();
    const rigB = createProvingDummiesRig();
    const cacheAfter = getSharedProvingDummyCache();

    expect(cacheAfter).toBe(cacheBefore);
    expect(rigA.group).not.toBe(rigB.group);

    for (let s = 0; s < MAX_PROVING_DUMMIES; s++) {
      const slotA = rigA.slots[s];
      const slotB = rigB.slots[s];
      expect(slotA).toBeDefined();
      expect(slotB).toBeDefined();

      const meshesA: THREE.Mesh[] = [];
      const meshesB: THREE.Mesh[] = [];
      slotA?.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) meshesA.push(obj as THREE.Mesh);
      });
      slotB?.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) meshesB.push(obj as THREE.Mesh);
      });

      expect(meshesA.length).toBe(8);
      expect(meshesA).toHaveLength(meshesB.length);

      for (let i = 0; i < meshesA.length; i++) {
        const mA = meshesA[i] as THREE.Mesh;
        const mB = meshesB[i] as THREE.Mesh;
        expect(mA.geometry).toBeInstanceOf(THREE.BufferGeometry);
        expect(mA.geometry).toBe(mB.geometry);
        expect(cacheAfter.uniqueGeometries.has(mA.geometry)).toBe(true);
        expect(mA.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      }
    }

    rigA.dispose();
    rigB.dispose();
  });

  test('performs zero mesh, geometry, material, or scene-graph allocations across repeated sync() calls', () => {
    const rig = createProvingDummiesRig();
    const bay = createProvingBay({ seed: 99, initialMode: 'single_standin' });

    const standinSnap = snapshotProvingBay(bay);
    selectProvingMode(bay, 'three_pack_cluster');
    const clusterSnap = snapshotProvingBay(bay);
    selectProvingMode(bay, 'armored_elite');
    const eliteTargetId = snapshotProvingBay(bay).targets[0]?.id ?? '';
    damageProvingTarget(bay, eliteTargetId, { amount: 200 });
    const eliteHitSnap = snapshotProvingBay(bay);

    const meshSnapshot = rig.slots.map((slot) => {
      const list: THREE.Mesh[] = [];
      slot.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) list.push(obj as THREE.Mesh);
      });
      return list;
    });

    const addSpy = vi.spyOn(rig.group, 'add');
    const removeSpy = vi.spyOn(rig.group, 'remove');
    const clearSpy = vi.spyOn(rig.group, 'clear');
    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');

    const cacheBefore = getSharedProvingDummyCache();
    const geoCountBefore = cacheBefore.uniqueGeometries.size;

    for (let i = 0; i < 60; i++) {
      rig.sync(standinSnap);
      rig.sync(clusterSnap);
      rig.sync(eliteHitSnap);
    }

    expect(addSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(geoDisposeSpy).not.toHaveBeenCalled();
    expect(getSharedProvingDummyCache()).toBe(cacheBefore);
    expect(getSharedProvingDummyCache().uniqueGeometries.size).toBe(geoCountBefore);

    for (let s = 0; s < MAX_PROVING_DUMMIES; s++) {
      const currentMeshes: THREE.Mesh[] = [];
      rig.slots[s]?.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) currentMeshes.push(obj as THREE.Mesh);
      });
      expect(currentMeshes).toEqual(meshSnapshot[s]);
    }

    rig.dispose();
  });
});

describe('provingDummies — clean dispose() & cache teardown', () => {
  test('disposes rig-owned slot materials without disposing shared geometries or shared materials', () => {
    const parent = new THREE.Group();
    const rigA = createProvingDummiesRig(parent);
    const rigB = createProvingDummiesRig(parent);
    const cache = getSharedProvingDummyCache();

    const bay = createProvingBay({ seed: 5, initialMode: 'three_pack_cluster' });
    const snap = snapshotProvingBay(bay);
    rigA.sync(snap);
    rigB.sync(snap);
    expect(rigA.visibleCount()).toBe(3);

    const spyGeoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const spyMatDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');

    rigA.dispose();
    expect(parent.children).not.toContain(rigA.group);
    expect(rigA.group.children).toHaveLength(0);
    expect(rigA.visibleCount()).toBe(0);

    // Disposing rigA disposes only its 6 slot-owned materials (3 armor + 3 telegraph) and 0 shared geos.
    expect(spyGeoDispose).not.toHaveBeenCalled();
    expect(spyMatDispose).toHaveBeenCalledTimes(MAX_PROVING_DUMMIES * 2);

    // Idempotent second dispose & safe post-dispose sync
    rigA.dispose();
    rigA.sync(snap);
    expect(rigA.visibleCount()).toBe(0);
    expect(spyMatDispose).toHaveBeenCalledTimes(MAX_PROVING_DUMMIES * 2);

    // rigB remains intact
    expect(parent.children).toContain(rigB.group);
    expect(rigB.visibleCount()).toBe(3);

    rigB.dispose();
    expect(spyMatDispose).toHaveBeenCalledTimes(MAX_PROVING_DUMMIES * 4);

    // Explicit shared cache teardown disposes all shared geometries and shared materials once.
    const expectedSharedGeos = cache.uniqueGeometries.size;
    const expectedSharedMats = Object.keys(cache.materials).length;
    disposeSharedProvingDummyCache();
    expect(spyGeoDispose).toHaveBeenCalledTimes(expectedSharedGeos);
    expect(spyMatDispose).toHaveBeenCalledTimes(MAX_PROVING_DUMMIES * 4 + expectedSharedMats);
  });
});

describe('provingDummies — three/webgpu-only import hygiene', () => {
  test('imports strictly from three/webgpu with zero bare three or WebGLRenderer references', () => {
    const sourcePath = resolve(import.meta.dirname, '../../../src/game/view/actors/provingDummies.ts');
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
