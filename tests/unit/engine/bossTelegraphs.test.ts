import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import {
  createBossTelegraphPool,
  FLOOR_TELEGRAPH_MIN_WINDUP_STEPS,
  FLOOR_TELEGRAPH_PALETTE,
  FLOOR_TELEGRAPH_SEGMENTS,
  type FloorHazardInput,
  type FloorTelegraphInput,
  POOL_SIZE,
} from '../../../src/game/view/fx/bossTelegraphs';
import {
  createSector1BossEncounter,
  type Sector1BossTelegraph,
  type Sector1HazardZone,
  snapshotSector1BossEncounter,
  stepSector1BossEncounter,
} from '../../../src/sim/ai/bossChoreography';

function collectSceneGraphResources(root: THREE.Object3D): {
  meshes: THREE.Mesh[];
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
} {
  const meshes: THREE.Mesh[] = [];
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      meshes.push(mesh);
      geometries.add(mesh.geometry);
      if (Array.isArray(mesh.material)) {
        for (const mat of mesh.material) materials.add(mat);
      } else if (mesh.material) {
        materials.add(mesh.material);
      }
    }
  });

  return { meshes, geometries, materials };
}

describe('bossTelegraphs WebGPU module constraints', () => {
  test('imports strictly from three/webgpu and uses no WebGLRenderer, ShaderMaterial, or raw GLSL', () => {
    const srcPath = join(import.meta.dirname, '../../../src/game/view/fx/bossTelegraphs.ts');
    const source = readFileSync(srcPath, 'utf8');

    expect(source).toMatch(/from\s+['"]three\/webgpu['"]/);
    expect(source).not.toMatch(/from\s+['"]three['"]/);
    expect(source).not.toMatch(/\bWebGLRenderer\b/);
    expect(source).not.toMatch(/\bShaderMaterial\b/);
    expect(source).not.toMatch(/\bRawShaderMaterial\b/);
    expect(source).not.toMatch(/\bgl_FragColor\b/);
  });

  test('exports POOL_SIZE = 16 and >= 30 geometry segments / windup steps', () => {
    expect(POOL_SIZE).toBe(16);
    expect(FLOOR_TELEGRAPH_SEGMENTS).toBeGreaterThanOrEqual(30);
    expect(FLOOR_TELEGRAPH_MIN_WINDUP_STEPS).toBeGreaterThanOrEqual(30);
  });
});

describe('createBossTelegraphPool', () => {
  test('pre-allocates 16 hidden slots with shared NodeMaterials and mounts onto optional parent', () => {
    const parent = new THREE.Group();
    const pool = createBossTelegraphPool(parent);

    expect(pool.capacity).toBe(16);
    expect(pool.disposed).toBe(false);
    expect(pool.activeCount()).toBe(0);
    expect(parent.children).toContain(pool.group);
    expect(pool.group.children).toHaveLength(16);

    for (const slot of pool.group.children) {
      expect(slot.visible).toBe(false);
    }

    const { meshes, materials } = collectSceneGraphResources(pool.group);
    expect(meshes.length).toBe(16 * 8);
    // Shared materials across all 16 slots: 2 slam + 2 cone + 2 hazard = 6
    expect(materials.size).toBe(6);
    for (const mat of materials) {
      expect((mat as { isMeshBasicNodeMaterial?: boolean }).isMeshBasicNodeMaterial).toBe(true);
    }

    // High-contrast crimson/amber palette verification
    expect(FLOOR_TELEGRAPH_PALETTE.crimsonBright).toBe(0xff2442);
    expect(FLOOR_TELEGRAPH_PALETTE.amber).toBe(0xffb347);

    pool.dispose();
  });

  test('reuses pooled meshes across 100 sync calls with zero new allocations and zero mid-combat disposes', () => {
    const pool = createBossTelegraphPool();
    const initial = collectSceneGraphResources(pool.group);
    const geoDisposeSpies = [...initial.geometries].map((g) => vi.spyOn(g, 'dispose'));
    const matDisposeSpies = [...initial.materials].map((m) => vi.spyOn(m, 'dispose'));

    for (let frame = 0; frame < 100; frame++) {
      const progress = (frame % 60) / 59;
      const mode = frame % 4;

      if (mode === 0) {
        const slam: FloorTelegraphInput = {
          shape: 'slam',
          x: 10 + (frame % 5),
          z: -4,
          radiusMeters: 5.5,
          windupSteps: 60,
          elapsedSteps: frame % 60,
        };
        pool.sync([slam], []);
        expect(pool.activeCount()).toBe(1);
      } else if (mode === 1) {
        const cone: FloorTelegraphInput = {
          shape: 'cone',
          x: 2,
          z: 6,
          angle: (frame * 0.17) % (Math.PI * 2),
          arcRad: frame % 2 === 0 ? Math.PI * 0.5 : Math.PI * 0.85,
          radiusMeters: 11,
          progress,
        };
        const hazard: FloorHazardInput = {
          x: -5,
          z: 3,
          radiusMeters: 2.2,
          remainingSteps: 180 - (frame % 120),
          maxSteps: 240,
          active: true,
        };
        pool.sync([cone], [hazard]);
        expect(pool.activeCount()).toBe(2);
      } else if (mode === 2) {
        const swarm: FloorTelegraphInput[] = Array.from({ length: 20 }, (_, idx) => ({
          shape: idx % 2 === 0 ? 'slam' : 'cone',
          x: idx * 2,
          z: -idx,
          angle: idx * 0.3,
          arcRad: Math.PI * 0.6,
          radiusMeters: 3.5,
          progress,
        }));
        pool.sync(swarm, []);
        // Clamped cleanly at POOL_SIZE = 16
        expect(pool.activeCount()).toBe(POOL_SIZE);
      } else {
        pool.sync(null, []);
        expect(pool.activeCount()).toBe(0);
      }

      // Every mesh, geometry, and material reference remains identical
      const current = collectSceneGraphResources(pool.group);
      expect(current.meshes).toHaveLength(initial.meshes.length);
      for (let i = 0; i < initial.meshes.length; i++) {
        expect(current.meshes[i]).toBe(initial.meshes[i]);
      }
      expect(current.geometries.size).toBe(initial.geometries.size);
      expect(current.materials.size).toBe(initial.materials.size);
    }

    for (const spy of geoDisposeSpies) expect(spy).not.toHaveBeenCalled();
    for (const spy of matDisposeSpies) expect(spy).not.toHaveBeenCalled();

    pool.dispose();
  });

  test('scales inner windup fill smoothly from 0..1 over >= 30 windup steps for slams and cones', () => {
    const pool = createBossTelegraphPool();

    const slamScales: number[] = [];
    for (let step = 0; step <= 60; step++) {
      const slam: FloorTelegraphInput = {
        shape: 'slam',
        x: 12,
        z: -8,
        radiusMeters: 6,
        windupSteps: 60,
        elapsedSteps: step,
      };
      pool.sync([slam], []);
      expect(pool.activeCount()).toBe(1);

      const slot = pool.group.children[0] as THREE.Group;
      const slamGroup = slot.getObjectByName('telegraph-slam') as THREE.Group;
      const coneGroup = slot.getObjectByName('telegraph-cone') as THREE.Group;
      const outerRing = slamGroup.getObjectByName('slam-outer-ring') as THREE.Mesh;
      const fillDisk = slamGroup.getObjectByName('slam-windup-fill') as THREE.Mesh;

      expect(slot.visible).toBe(true);
      expect(slamGroup.visible).toBe(true);
      expect(coneGroup.visible).toBe(false);
      expect(slot.position.x).toBe(12);
      expect(slot.position.z).toBe(-8);
      expect(outerRing.scale.x).toBeCloseTo(6, 5);
      expect(outerRing.scale.z).toBeCloseTo(6, 5);

      slamScales.push(fillDisk.scale.x);
    }

    expect(slamScales[0]).toBeLessThan(0.05);
    expect(slamScales[30]).toBeCloseTo(3, 5);
    expect(slamScales[60]).toBeCloseTo(6, 5);
    for (let i = 1; i < slamScales.length; i++) {
      const prev = slamScales[i - 1] ?? 0;
      const curr = slamScales[i] ?? 0;
      expect(curr).toBeGreaterThan(prev);
    }

    // Sweeping cone across 30 windup steps with explicit aim angle
    const coneScales: number[] = [];
    for (let step = 0; step <= 30; step++) {
      const cone: FloorTelegraphInput = {
        shape: 'cone',
        originX: -4,
        originZ: 9,
        angle: Math.PI * 0.4,
        arcRad: (120 * Math.PI) / 180,
        rangeMeters: 10,
        windupSteps: 30,
        elapsedSteps: step,
      };
      pool.sync([cone], []);

      const slot = pool.group.children[0] as THREE.Group;
      const coneGroup = slot.getObjectByName('telegraph-cone') as THREE.Group;
      const coneArc = coneGroup.getObjectByName('cone-outer-arc') as THREE.Mesh;
      const coneFill = coneGroup.getObjectByName('cone-windup-fill') as THREE.Mesh;
      const leftEdge = coneGroup.getObjectByName('cone-edge-left') as THREE.Mesh;
      const rightEdge = coneGroup.getObjectByName('cone-edge-right') as THREE.Mesh;

      expect(coneGroup.visible).toBe(true);
      expect(slot.rotation.y).toBeCloseTo(Math.PI * 0.4, 5);
      expect(coneArc.scale.x).toBeCloseTo(10, 5);
      expect(leftEdge.rotation.y).toBeCloseTo(-(60 * Math.PI) / 180, 5);
      expect(rightEdge.rotation.y).toBeCloseTo((60 * Math.PI) / 180, 5);
      expect(leftEdge.scale.z).toBeCloseTo(10, 5);

      coneScales.push(coneFill.scale.x);
    }

    expect(coneScales[0]).toBeLessThan(0.05);
    expect(coneScales[15]).toBeCloseTo(5, 5);
    expect(coneScales[30]).toBeCloseTo(10, 5);
    for (let i = 1; i < coneScales.length; i++) {
      const prev = coneScales[i - 1] ?? 0;
      const curr = coneScales[i] ?? 0;
      expect(curr).toBeGreaterThan(prev);
    }

    pool.dispose();
  });

  test('displays molten hazard zones and reads Sector 01 boss snapshots without mutating sim state', () => {
    const encounter = createSector1BossEncounter({
      seed: 7,
      initialActive: true,
      initialHp: 640,
      initialPhase: 2,
    });
    // Advance one step so Phase 2 starts a telegraph alongside active molten hazard zones
    stepSector1BossEncounter(encounter, { playerX: 25, playerZ: 3 });

    const snap = snapshotSector1BossEncounter(encounter);
    const snapBefore = structuredClone(snap);
    const telegraph = snap.boss.currentTelegraph as Sector1BossTelegraph | null;
    expect(telegraph).not.toBeNull();
    expect(snap.boss.hazardZones.length).toBeGreaterThan(0);

    const pool = createBossTelegraphPool();
    const hazardInputs: readonly Sector1HazardZone[] = snap.boss.hazardZones;
    const inactiveHazard: FloorHazardInput = {
      x: 99,
      z: 99,
      radiusMeters: 3,
      remainingSteps: 0,
      maxSteps: 240,
      active: false,
    };

    pool.sync(telegraph ? { ...telegraph, elapsedSteps: 15 } : null, [...hazardInputs, inactiveHazard]);

    // Sim snapshot remains untouched (read-only sync)
    expect(snap).toEqual(snapBefore);

    const expectedActive = (telegraph ? 1 : 0) + hazardInputs.length;
    expect(pool.activeCount()).toBe(expectedActive);

    // Verify first hazard slot renders molten hazard geometry at exact world coordinates
    const hazardSlotIndex = telegraph ? 1 : 0;
    const hazardSlot = pool.group.children[hazardSlotIndex] as THREE.Group;
    const hazardGroup = hazardSlot.getObjectByName('telegraph-hazard') as THREE.Group;
    const hazardOuter = hazardGroup.getObjectByName('hazard-outer-ring') as THREE.Mesh;
    const hazardInner = hazardGroup.getObjectByName('hazard-molten-core') as THREE.Mesh;
    const firstHazard = hazardInputs[0];
    if (!firstHazard) throw new Error('expected at least 1 hazard zone');

    expect(hazardSlot.visible).toBe(true);
    expect(hazardGroup.visible).toBe(true);
    expect(hazardSlot.position.x).toBeCloseTo(firstHazard.x, 5);
    expect(hazardSlot.position.z).toBeCloseTo(firstHazard.z, 5);
    expect(hazardOuter.scale.x).toBeCloseTo(firstHazard.radiusMeters, 5);
    expect(hazardInner.scale.x).toBeGreaterThan(0);
    expect(hazardInner.scale.x).toBeLessThan(firstHazard.radiusMeters);

    pool.dispose();
  });

  test('dispose() frees all geometries and materials once, detaches from parent, and is idempotent', () => {
    const parent = new THREE.Group();
    const pool = createBossTelegraphPool(parent);
    const resources = collectSceneGraphResources(pool.group);
    const geoSpies = [...resources.geometries].map((g) => vi.spyOn(g, 'dispose'));
    const matSpies = [...resources.materials].map((m) => vi.spyOn(m, 'dispose'));

    pool.sync([{ shape: 'slam', x: 1, z: 2, radiusMeters: 4, progress: 0.5 }], []);
    expect(pool.activeCount()).toBe(1);

    pool.dispose();

    expect(pool.disposed).toBe(true);
    expect(pool.activeCount()).toBe(0);
    expect(parent.children).not.toContain(pool.group);
    for (const slot of pool.group.children) {
      expect(slot.visible).toBe(false);
    }
    for (const spy of geoSpies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of matSpies) expect(spy).toHaveBeenCalledTimes(1);

    // Subsequent sync() and dispose() calls are safe no-ops
    pool.sync([{ shape: 'slam', x: 5, z: 5, radiusMeters: 4, progress: 1 }], []);
    expect(pool.activeCount()).toBe(0);
    pool.dispose();
    for (const spy of geoSpies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of matSpies) expect(spy).toHaveBeenCalledTimes(1);
  });
});
