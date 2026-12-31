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
import { buildLevel } from '../../src/sim/level';
import {
  buildPrologueCorridorLevel,
  prologuePlaces,
  prologueRoute,
} from '../../src/sim/level/prologueCorridor';
import type { Level } from '../../src/sim/level/schema';
import type { Sim } from '../../src/sim/world/sim';
import { Run } from '../../src/sim/world/traits';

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

/** Distance of a point to the way. */
function onRoute(p: { x: number; z: number }): number {
  const route = prologueRoute();
  return Math.min(
    ...route.slice(1).map((b, i) => {
      const a = route[i] as { x: number; z: number };
      const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
      const t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l2));
      return Math.hypot(p.x - a.x - t * (b.x - a.x), p.z - a.z - t * (b.z - a.z));
    }),
  );
}

describe('prologue corridor floor markers', () => {
  test('isPrologueCorridorLevel matches only the tutorial', () => {
    const prologue = buildPrologueCorridorLevel();
    expect(isPrologueCorridorLevel(prologue)).toBe(true);

    const standardSector = buildLevel('tenement', 7, 0);
    expect(isPrologueCorridorLevel(standardSector)).toBe(false);

    const hub = buildLevel('hub', 7, 0);
    expect(isPrologueCorridorLevel(hub)).toBe(false);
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

      // Chevrons stand on the way in order, and each points along its leg towards the next one.
      const m = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      const at = (mesh: THREE.InstancedMesh, i: number) => {
        mesh.getMatrixAt(i, m);
        pos.setFromMatrixPosition(m);
        const ahead = new THREE.Vector3(1, 0, 0).transformDirection(m);
        return { x: pos.x, z: pos.z, ahead };
      };
      expect(chevrons.count).toBeGreaterThanOrEqual(12);
      const directions = new Set<string>();
      for (let i = 0; i < chevrons.count; i++) {
        const here = at(chevrons, i);
        expect(onRoute(here)).toBeLessThan(0.05);
        directions.add(Math.abs(here.ahead.x) > 0.9 ? 'east' : here.ahead.z > 0.9 ? 'south' : 'wrong');
        if (i + 1 === chevrons.count) continue;
        const next = at(chevrons, i + 1);
        const forward = (next.x - here.x) * here.ahead.x + (next.z - here.z) * here.ahead.z;
        expect(forward).toBeGreaterThan(0);
      }
      expect([...directions].sort()).toEqual(['east', 'south']);

      // A pair of three-stroke brackets straddles each seam.
      const { dash, combat, exit } = prologuePlaces();
      expect(thresholds.count).toBe(18);
      [dash, combat, exit].forEach((place, i) => {
        const left = at(thresholds, i * 6);
        const right = at(thresholds, i * 6 + 3);
        expect(Math.hypot(left.x - right.x, left.z - right.z)).toBeCloseTo(2.24, 2);
        const band = { x: (left.x + right.x) / 2, z: (left.z + right.z) / 2, ahead: left.ahead };
        expect(Math.hypot(band.x - place.x, band.z - place.z)).toBeLessThan(0.01);
        expect(Math.abs(place.turned ? band.ahead.z : band.ahead.x)).toBeCloseTo(1, 3);
      });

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
