import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createLevelView, type LevelView } from '../../src/game/view/level';
import {
  isPrologueCorridorLevel,
  PROLOGUE_CHEVRONS_MESH_NAME,
  PROLOGUE_MARKERS_GROUP_NAME,
  PROLOGUE_THRESHOLDS_MESH_NAME,
} from '../../src/game/view/level/prologueMarkers';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { hexToWorld } from '../../src/sim/hex';
import { buildLevel } from '../../src/sim/level';
import { buildPrologueCorridorLevel } from '../../src/sim/level/prologueCorridor';
import type { Level } from '../../src/sim/level/schema';
import type { Sim } from '../../src/sim/sim';
import { Run } from '../../src/sim/traits';

function fakeSim(level: Level): Sim {
  const world = createWorld();
  world.add(Run);
  return {
    level,
    world,
    nav: { w: level.w, h: level.h, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
    events: [],
  };
}

const frame = (tick: number, x: number, z: number): FrameInfo => ({
  tick,
  alpha: 1,
  time: (tick - 1) / 60,
  dt: 1 / 60,
  focus: { x, z },
  azimuth: 0.6,
});

const raf = () => new Promise<number>((r) => requestAnimationFrame(r));

let renderer: THREE.WebGPURenderer;
let ctx: ViewContext;
const errors: string[] = [];
const onError = (e: ErrorEvent) => errors.push(String(e.message));

beforeAll(async () => {
  window.addEventListener('error', onError);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 120);
  ctx = {
    renderer,
    scene: new THREE.Scene(),
    camera,
    quality: QUALITY.low,
    testMode: true,
    reducedMotion: false,
  };
});

afterAll(() => {
  window.removeEventListener('error', onError);
  renderer.dispose();
});

function aim(x: number, z: number): void {
  ctx.camera.position.set(x + 9, 16, z + 11);
  ctx.camera.lookAt(x, 0.8, z);
}

async function renderOnce(): Promise<{ calls: number; tris: number }> {
  await raf();
  renderer.render(ctx.scene, ctx.camera);
  return { calls: renderer.info.render.drawCalls, tris: renderer.info.render.triangles };
}

async function cycle(level: Level, check?: (view: LevelView, sim: Sim) => Promise<void>): Promise<void> {
  const sim = fakeSim(level);
  const view = createLevelView(ctx, sim);
  await view.ready;
  view.update(sim, [], frame(1, level.start.x, level.start.z));
  if (check) await check(view, sim);
  view.dispose();
}

describe('prologue corridor floor markers', () => {
  test('isPrologueCorridorLevel matches only the 45x16 tenement corridor with 3 spawns', () => {
    const prologue = buildPrologueCorridorLevel();
    expect(isPrologueCorridorLevel(prologue)).toBe(true);

    const standardSector = buildLevel('tenement', 7, 0);
    expect(isPrologueCorridorLevel(standardSector)).toBe(false);

    const hub = buildLevel('hub', 7, 0);
    expect(isPrologueCorridorLevel(hub)).toBe(false);

    const fewerSpawns: Level = { ...prologue, spawns: prologue.spawns.slice(0, 2) };
    expect(isPrologueCorridorLevel(fewerSpawns)).toBe(false);
  });

  test('mounts chevrons and beat thresholds on Zone 0 prologue corridor with <= 2 draw calls and zero GPU leaks', async () => {
    const prologue = buildPrologueCorridorLevel();
    aim(prologue.start.x + 13, prologue.start.z);

    // Draw once while mounted: that uploads the shared loader textures, so the memory delta reflects
    // only level-owned GPU resources.
    await cycle(prologue, async () => {
      await renderOnce();
    });
    await renderOnce();
    const baseMem = { ...renderer.info.memory };

    const mounted: { group: THREE.Group | null } = { group: null };

    await cycle(prologue, async (view, sim) => {
      mounted.group = view.group;
      const markersGroup = view.group.getObjectByName(PROLOGUE_MARKERS_GROUP_NAME);
      expect(markersGroup).toBeDefined();
      expect(markersGroup?.children.length).toBeLessThanOrEqual(2);

      const chevrons = view.group.getObjectByName(PROLOGUE_CHEVRONS_MESH_NAME) as
        | THREE.InstancedMesh
        | undefined;
      const thresholds = view.group.getObjectByName(PROLOGUE_THRESHOLDS_MESH_NAME) as
        | THREE.InstancedMesh
        | undefined;
      expect(chevrons).toBeInstanceOf(THREE.InstancedMesh);
      expect(thresholds).toBeInstanceOf(THREE.InstancedMesh);
      if (!chevrons || !thresholds) return;

      // Chevrons sit along row 7 and run strictly west-to-east from start toward exit.
      const row7Z = hexToWorld(0, 7).z;
      const m = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      let prevX = prologue.start.x;
      expect(chevrons.count).toBeGreaterThanOrEqual(6);
      for (let i = 0; i < chevrons.count; i++) {
        chevrons.getMatrixAt(i, m);
        pos.setFromMatrixPosition(m);
        expect(pos.z).toBeCloseTo(row7Z, 2);
        expect(pos.x).toBeGreaterThan(prevX);
        expect(pos.x).toBeLessThan(prologue.exit.x);
        prevX = pos.x;
      }

      // Three threshold bands mark Dash (~13m), Combat (~22m), and East Exit Gate (~38m) east of spawn.
      expect(thresholds.count).toBe(3);
      const offsets: number[] = [];
      for (let i = 0; i < thresholds.count; i++) {
        thresholds.getMatrixAt(i, m);
        pos.setFromMatrixPosition(m);
        expect(pos.z).toBeCloseTo(row7Z, 2);
        offsets.push(pos.x - prologue.start.x);
      }
      expect(offsets[0]).toBeGreaterThan(11.5);
      expect(offsets[0]).toBeLessThan(15.0);
      expect(offsets[1]).toBeGreaterThan(20.0);
      expect(offsets[1]).toBeLessThan(24.0);
      expect(offsets[2]).toBeGreaterThan(36.5);
      expect(offsets[2]).toBeLessThan(39.5);

      // Materials use WebGPU node materials with #18E0D0 cyan emissive.
      const chevronMat = chevrons.material as THREE.MeshStandardNodeMaterial;
      const thresholdMat = thresholds.material as THREE.MeshStandardNodeMaterial;
      expect(chevronMat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(thresholdMat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(chevronMat.emissive.getHex()).toBe(0x18e0d0);
      expect(thresholdMat.emissive.getHex()).toBe(0x18e0d0);

      // Renders cleanly and never mutates simulation state.
      const beforeRun = JSON.stringify(sim.world.get(Run));
      view.update(sim, [], frame(2, prologue.start.x + 13, prologue.start.z));
      const r = await renderOnce();
      expect(r.tris).toBeGreaterThan(0);
      expect(JSON.stringify(sim.world.get(Run))).toBe(beforeRun);
    });

    await renderOnce();
    expect(mounted.group?.getObjectByName(PROLOGUE_MARKERS_GROUP_NAME)).toBeUndefined();
    expect(renderer.info.memory.geometries).toBe(baseMem.geometries);
    expect(renderer.info.memory.textures).toBe(baseMem.textures);
    expect(errors).toEqual([]);
  }, 60_000);

  test('does not mount prologue markers on standard tenement sectors', async () => {
    const sector = buildLevel('tenement', 7, 0);
    aim(sector.start.x, sector.start.z);
    await cycle(sector, async (view) => {
      expect(view.group.getObjectByName(PROLOGUE_MARKERS_GROUP_NAME)).toBeUndefined();
      const r = await renderOnce();
      expect(r.tris).toBeGreaterThan(0);
    });
    expect(errors).toEqual([]);
  }, 60_000);
});
