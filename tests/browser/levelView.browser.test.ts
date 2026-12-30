import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { getAssetMemoryStats } from '../../src/engine/assets/loader';
import { SURFACES } from '../../src/engine/assets/manifest';
import { calmFlickerLevel, flickerLevel } from '../../src/engine/flicker';
import { QUALITY } from '../../src/engine/quality';
import { createSettingsIntent } from '../../src/game/game/intents/settings';
import { createHudStore } from '../../src/game/hud';
import { createSectorLoader, SECTOR_MANIFESTS } from '../../src/game/sectors/registry';
import { createLevelView, type LevelView } from '../../src/game/view/level';
import { FLOOR_SETS, TILESET_FLOOR } from '../../src/game/view/level/floor/floorSurfaces';
import { TILESET_IDS } from '../../src/game/view/level/tilesets';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { createSim, destroySim } from '../../src/sim/create';
import { WEAPON_CLASSES } from '../../src/sim/items';
import { buildLevel } from '../../src/sim/level';
import type { Level } from '../../src/sim/level/schema';
import { step } from '../../src/sim/step';
import { summarize } from '../../src/sim/summary';
import { noActions } from '../../src/sim/world/actions';
import type { SimEvent } from '../../src/sim/world/events';
import type { Sim } from '../../src/sim/world/sim';
import { Inventory, Npc, Player, Position, Run } from '../../src/sim/world/traits';

/** 16 x 16 hand-made level: walls around, a flooded corner, a grate, a few props and 3 lights. */
function tinyLevel(): Level {
  const w = 16;
  const h = 16;
  const tiles: number[] = [];
  const surface: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const wall = x === 0 || y === 0 || x === w - 1 || y === h - 1 || (x === 8 && y > 3 && y < 12);
      tiles.push(wall ? 2 : 1);
      surface.push(wall ? 0 : x > 10 && y > 10 ? 5 : x < 4 && y < 4 ? 3 : 1);
    }
  return {
    v: 1,
    theme: 'tenement',
    seed: 7,
    depth: 0,
    w,
    h,
    tiles,
    surface,
    rooms: [],
    links: [],
    props: [
      { kind: 'crate', x: 3.5, z: 6.5, rot: 0, solid: true, breakable: true },
      { kind: 'barrel_red', x: 5.5, z: 9.5, rot: 1, solid: true, breakable: true },
      { kind: 'telescreen', x: 11.5, z: 3.5, rot: 2, solid: true, breakable: false },
      { kind: 'crate', x: 12.5, z: 7.5, rot: 3, solid: true, breakable: true },
    ],
    lights: [
      {
        kind: 'tube',
        x: 4.5,
        y: 2.6,
        z: 4.5,
        color: 0x18e0d0,
        intensity: 1.4,
        radius: 6,
        flicker: 'buzz',
        rot: 0,
      },
      {
        kind: 'sign',
        x: 11.5,
        y: 2.4,
        z: 9.5,
        color: 0xff2e88,
        intensity: 1.2,
        radius: 5,
        flicker: 'dying',
        rot: 1,
      },
      {
        kind: 'sodium',
        x: 7.5,
        y: 4.5,
        z: 13.5,
        color: 0xffb347,
        intensity: 2,
        radius: 8,
        flicker: 'strobe',
        rot: 0,
      },
    ],
    spawns: [],
    stations: [{ kind: 'exit', x: 13, z: 13, rot: 0 }],
    start: { x: 4, z: 8 },
    exit: { x: 13, z: 13 },
  };
}

function fakeSim(level: Level): Sim {
  const world = createWorld();
  world.add(Run);
  if (level.theme === 'hub')
    world.spawn(Npc({ id: 'quartermaster', x: 14.5, z: 10.5, state: 'idle_console' }));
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
  try {
    if (check) await check(view, sim);
  } finally {
    view.dispose();
    sim.world.destroy();
  }
}

describe('level view', () => {
  test('Outpost-04 rack replays the same unlocks and calibration after fixed steps', async () => {
    async function replay() {
      const sim = createSim({ scene: 'hub', seed: 7 });
      const view = createLevelView(ctx, sim);
      try {
        await view.ready;
        const inv = sim.world.get(Inventory);
        const weapon = inv?.equipped.weapon;
        if (!inv || !weapon?.weaponClass) throw new Error('Expected a starter weapon');
        const index = WEAPON_CLASSES.indexOf(weapon.weaponClass);
        const table = sim.level.stations.find((s) => s.kind === 'proptable');
        const hero = sim.world.queryFirst(Player, Position);
        if (!table || !hero) throw new Error('Missing calibration station or player');
        hero.set(Position, { x: table.x, z: table.z + 1.2 });
        const { x, z } = sim.level.start;
        aim(x, z);
        inv.currencies.tape = 100;
        const history = [];
        for (let tick = 1; tick <= 3; tick++) {
          const actions = noActions();
          if (tick > 1) actions.commands.push({ type: 'calibrate', itemId: weapon.id });
          step(sim, actions, 1 / 60);
          view.update(sim, sim.events, frame(tick, x, z));
          await renderOnce();
          const bays = view.group.getObjectByName('hub_rack_slot_bays');
          const pips = view.group.getObjectByName('hub_rack_calibration_pips');
          const unlocks = Array.from(bays?.userData.unlockAttr.array as Float32Array);
          const levels = Array.from(pips?.userData.stateAttr.array as Float32Array);
          expect(unlocks[index]).toBeGreaterThan(0);
          expect(unlocks).toContain(0);
          expect(weapon.calibration).toBe(tick - 1);
          expect(levels.slice(index * 15, index * 15 + 15).filter((v) => v === 1)).toHaveLength(tick - 1);
          history.push({ unlocks, levels });
        }
        return history;
      } finally {
        view.dispose();
        destroySim(sim);
      }
    }
    expect(await replay()).toEqual(await replay());
    expect(errors).toEqual([]);
  }, 60_000);

  test('mounting each sector activates only its own chunk before revealing the level', async () => {
    const sectors = createSectorLoader();
    for (const sector of SECTOR_MANIFESTS) {
      const sim = fakeSim({ ...tinyLevel(), tilesetId: sector.zoneTilesets[0] });
      const view = createLevelView(ctx, sim, sectors);
      try {
        expect(view.group.visible).toBe(false);
        await view.ready;
        expect(sectors.getActiveId()).toBe(sector.id);
        expect(sectors.getLoadedIds()).toEqual([sector.id]);
        expect(view.group.visible).toBe(true);
      } finally {
        view.dispose();
        sim.world.destroy();
      }
    }
  }, 60000);

  test('each mount applies the selected GPU memory budget even inside the same sector', async () => {
    const level = tinyLevel();
    for (const [tier, budgetMB] of [
      ['low', 256],
      ['high', 1024],
      ['minimal', 256],
      ['ultra', 1024],
      ['mid', 512],
    ] as const) {
      const sim = fakeSim(level);
      const view = createLevelView({ ...ctx, quality: QUALITY[tier] }, sim);
      try {
        await view.ready;
        expect(getAssetMemoryStats()).toMatchObject({ tier, budgetMB });
      } finally {
        view.dispose();
        sim.world.destroy();
      }
    }
  });

  test('builds, renders within budget, paints, breaks props and disposes cleanly', async () => {
    const level = tinyLevel();
    aim(level.start.x, level.start.z);
    // First cycle draws once: that uploads the shared surface textures (owned by the loader, never
    // disposed), so any count above this baseline later is a leak.
    await cycle(level, async () => {
      await renderOnce();
    });
    await renderOnce();
    const base = { ...renderer.info.memory };

    await cycle(level, async (view, sim) => {
      expect(ctx.scene.children).toContain(view.group);
      expect(view.group.visible).toBe(true);
      // Noir tilesets keep a pitch-black void with no fog; only white biomes add fog.
      expect(ctx.scene.background).not.toBeNull();
      expect(ctx.scene.fog !== null).toBe(Boolean(view.tileset.whiteMode));
      const r = await renderOnce();
      expect(r.tris).toBeGreaterThan(0);
      expect(r.calls).toBeLessThanOrEqual(110);
      expect(view.stats().props).toBe(4);
      // All four stand inside the shadow reach of the focus, so none is culled.
      expect(view.stats().propsDrawn).toBe(4);
      const transform = new THREE.Matrix4();
      const drawnPoints: [number, number][] = [];
      const batched = view.group.getObjectByName('props-kit-batched');
      if (batched instanceof THREE.BatchedMesh) {
        for (let i = 0; i < batched.instanceCount; i++) {
          if (!batched.getVisibleAt(i)) continue;
          batched.getMatrixAt(i, transform);
          transform.premultiply(batched.matrixWorld);
          const point = new THREE.Vector3().setFromMatrixPosition(transform);
          drawnPoints.push([point.x, point.z]);
        }
      }
      const seenKinds = new Set<string>();
      for (const prop of level.props) {
        if (seenKinds.has(prop.kind)) continue;
        seenKinds.add(prop.kind);
        const mesh = view.group.getObjectByName(`prop-${prop.kind}`);
        if (mesh instanceof THREE.InstancedMesh) {
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, transform);
            transform.premultiply(mesh.matrixWorld);
            const point = new THREE.Vector3().setFromMatrixPosition(transform);
            drawnPoints.push([point.x, point.z]);
          }
        }
      }
      expect(drawnPoints).toHaveLength(level.props.length);
      for (const prop of level.props) {
        expect(drawnPoints).toContainEqual([prop.x, prop.z]);
      }
      expect(view.stats().lights).toBe(QUALITY.low.pointLights + 2);

      // A splat lands in the paint layer and schedules exactly one upload.
      const version = view.paint.texture.version;
      const events: SimEvent[] = [
        { type: 'splat', x: 6, z: 8, radius: 0.8, paint: 1, angle: 0.5, streak: 2 },
        { type: 'propBreak', kind: 'crate#0', x: 3.5, z: 6.5 },
      ];
      view.update(sim, events, frame(2, 6, 8));
      expect(view.paint.marks).toBe(1);
      // The broken crate leaves its instanced mesh.
      expect(view.stats().propsDrawn).toBe(3);
      expect(view.paint.texture.version).toBeGreaterThan(version);
      expect(view.paint.busy).toBe(false);
      view.update(sim, [], frame(3, 6, 8));
      expect(view.paint.texture.version).toBe(version + 1);

      // Flicker levels follow the shared function (strobe light is index 2).
      for (const tick of [4, 6, 9]) {
        view.update(sim, [], frame(tick, 6, 8));
        expect(view.lightLevels[2]).toBeCloseTo(flickerLevel('strobe', 2, tick));
        expect(view.lightLevels[1]).toBeCloseTo(flickerLevel('dying', 1, tick));
      }

      // The exit ring eases toward open when the run says so.
      sim.world.set(Run, { exitOpen: true });
      for (let t = 10; t < 70; t++) view.update(sim, [], frame(t, 6, 8));
      expect(view.uniforms.exitOpen.value).toBeGreaterThan(0.9);
      await renderOnce();
    });
    await renderOnce();
    expect(ctx.scene.fog).toBeNull();
    expect(renderer.info.memory.geometries).toBe(base.geometries);
    expect(renderer.info.memory.textures).toBe(base.textures);
    expect(errors).toEqual([]);
  });

  test('switching the tileset override changes the view and preserves the simulation snapshot', async () => {
    const original = location.href;
    const sim = createSim({ scene: 'tenement', seed: 7 });
    try {
      const expected = structuredClone(summarize(sim));
      const { x, z } = sim.level.start;
      aim(x, z);
      for (const id of ['corroded_noir', 'white_void']) {
        const url = new URL(original);
        url.searchParams.set('tileset', id);
        history.replaceState(history.state, '', url);
        const view = createLevelView(ctx, sim);
        try {
          await view.ready;
          view.update(sim, [], frame(1, x, z));
          await renderOnce();
          expect(view.tileset.id).toBe(id);
          expect(summarize(sim)).toEqual(expected);
        } finally {
          view.dispose();
        }
      }
    } finally {
      history.replaceState(history.state, '', original);
      destroySim(sim);
    }
  });

  test('Frames do not change the snapshot: rendering never writes to the simulation', async () => {
    const level = tinyLevel();
    const json = JSON.stringify(level);
    await cycle(level, async (view, sim) => {
      const before = JSON.stringify(sim.world.get(Run));
      for (let t = 2; t < 6; t++) {
        view.update(sim, [], frame(t, 5, 5));
        await renderOnce();
      }
      expect(JSON.stringify(sim.world.get(Run))).toBe(before);
      expect(JSON.stringify(sim.level)).toBe(json);
    });
  });

  // Scenario: Reference level view
  // Scenario: Far props are dropped
  test('Counters in budget: the tenement sector at its start position', async () => {
    const level = buildLevel('tenement', 7, 0);
    aim(level.start.x, level.start.z);
    await cycle(level, async (view) => {
      const r = await renderOnce();
      // Level view alone on the low tier: inside the low-tier budget of GAME.md (150 / 200k).
      expect(r.calls).toBeLessThanOrEqual(110);
      expect(r.tris).toBeLessThanOrEqual(200_000);
      expect(r.tris).toBeGreaterThan(0);
      // Props out of view and out of shadow reach are not drawn: a sector holds hundreds.
      const { props, propsDrawn } = view.stats();
      expect(props).toBeGreaterThan(200);
      expect(propsDrawn).toBeGreaterThan(0);
      expect(propsDrawn).toBeLessThan(props / 4);
    });
    expect(errors).toEqual([]);
  });

  test('every regional tileset & Outpost maps to a registered Poly Haven PBR floor scan', async () => {
    const sets = new Set<string>();
    for (const id of TILESET_IDS) {
      const f = TILESET_FLOOR[id];
      expect(f, id).toBeDefined();
      expect(FLOOR_SETS[f.set], `${id} -> ${f.set}`).toBeDefined();
      expect(SURFACES[f.set], `${id} -> manifest ${f.set}`).toBeDefined();
      sets.add(f.set);
    }
    expect(sets.size).toBeGreaterThanOrEqual(10);
    const configs = TILESET_IDS.map((id) => JSON.stringify(TILESET_FLOOR[id]));
    expect(new Set(configs).size).toBe(TILESET_IDS.length);

    const level = tinyLevel();
    aim(level.start.x, level.start.z);
    await cycle(level, async (view) => {
      const floors = view.group.children.filter((c) => c.name.startsWith('floor-')) as THREE.Mesh[];
      expect(floors.length).toBeGreaterThan(0);
      const want = `floor-${TILESET_FLOOR[view.tileset.id].set}`;
      for (const m of floors) expect((m.material as THREE.Material).name.startsWith(want)).toBe(true);
      const r = await renderOnce();
      expect(r.tris).toBeGreaterThan(0);
      expect(view.group.getObjectByName('outpost04_hub_landmarks')).toBeUndefined();
      expect(view.group.getObjectByName('hub_weapon_rack_and_pad')).toBeUndefined();
      expect(view.group.getObjectByName('hub_npcs')).toBeUndefined();
    });
  });

  test('permanent paint never erases and a full expiry batch uploads only once', async () => {
    const level = tinyLevel();
    await cycle(level, async (view, sim) => {
      const erase = vi.spyOn(view.paint, 'erase');
      view.paint.splat({ x: 6, z: 6, radius: 2.5, angle: 0, streak: 3, kill: true }, 2);
      for (let i = 1; i <= 60; i++) view.update(sim, [], frame(i, 6, 8));
      expect(erase).not.toHaveBeenCalled();
      const before = view.paint.texture.version;
      const expired: SimEvent[] = Array.from({ length: 128 }, (_, i) => ({
        type: 'paintExpire',
        col: i % 16,
        row: Math.floor(i / 16),
        paint: 2,
      }));
      view.update(sim, expired, frame(61, 6, 8));
      expect(erase).toHaveBeenCalledTimes(128);
      expect(view.paint.texture.version).toBe(before + 1);
      view.update(sim, [], frame(62, 6, 8));
      expect(view.paint.texture.version).toBe(before + 1);
    });
  }, 60000);
  // Scenario: Frame budget
  test('forty kill smears add no draw calls at a fixed camera', async () => {
    const level = tinyLevel();
    aim(level.start.x, level.start.z);
    await cycle(level, async (view, sim) => {
      const base = await renderOnce();
      const events: SimEvent[] = Array.from({ length: 40 }, (_, i) => ({
        type: 'splat',
        kill: true,
        x: 3 + (i % 8),
        z: 4 + Math.floor(i / 8),
        radius: 2,
        angle: i / 7,
        streak: 2.6,
        paint: 2,
      }));
      view.update(sim, events, frame(1, level.start.x, level.start.z));
      // A few land per frame.
      for (let i = 2; view.paint.busy && i < 9; i++)
        view.update(sim, [], frame(i, level.start.x, level.start.z));
      expect(view.paint.marks).toBe(40);
      expect((await renderOnce()).calls).toBe(base.calls);
    });
  }, 60000);
  test('Reduce flashing applies on the next outpost frame and limits all lights for 600 ticks', async () => {
    const level = buildLevel('hub', 7, 0);
    const store = createHudStore();
    const settings = {
      current: { ...store.getState().settings, reducedMotion: false, reduceFlashing: false },
    };
    const change = createSettingsIntent({
      ctx,
      settings,
      store,
      testMode: true,
      overlay: () => null,
      input: () => ({ setBindings: vi.fn() }),
      setVolumes: vi.fn(),
    });
    const root = document.documentElement;
    const skin = root.getAttribute('data-ui-skin');
    const motion = root.getAttribute('data-reduced-motion');
    const previous = { reducedMotion: ctx.reducedMotion, reduceFlashing: ctx.reduceFlashing };
    try {
      await cycle(level, async (view, sim) => {
        const mesh = view.group.getObjectByName('hub_lightbox_tubes') as THREE.InstancedMesh;
        const tubes = mesh.geometry.getAttribute('aFlicker');
        expect(tubes.count).toBeGreaterThan(0);
        const i = level.lights.findIndex((l) => l.flicker !== 'steady');
        const kind = level.lights[i]?.flicker;
        if (!kind) throw new Error('Expected a flickering light');
        const series = Array.from(
          { length: view.lightLevels.length + tubes.count },
          () => new Float32Array(600),
        );
        change({ reduceFlashing: true });
        await raf();
        for (let t = 0; t < 600; t++) {
          view.update(sim, [], frame(t + 2, level.start.x, level.start.z));
          if (t === 0) expect(view.lightLevels[i]).toBeCloseTo(calmFlickerLevel(kind, i, 2), 5);
          series.forEach((values, j) => {
            values[t] =
              j < view.lightLevels.length
                ? (view.lightLevels[j] as number)
                : tubes.getX(j - view.lightLevels.length);
          });
        }
        let max = 0;
        for (const samples of series)
          for (let j = 0; j < samples.length; j++) {
            const window = samples.subarray(j, j + 61);
            max = Math.max(max, Math.max(...window) - Math.min(...window));
          }
        expect(max).toBeGreaterThan(0);
        expect(max).toBeLessThanOrEqual(0.1001);
        change({ reduceFlashing: false });
        await raf();
        view.update(sim, [], frame(602, level.start.x, level.start.z));
        expect(view.lightLevels[i]).toBeCloseTo(flickerLevel(kind, i, 602), 5);
      });
    } finally {
      Object.assign(ctx, previous);
      for (const [name, value] of [
        ['data-ui-skin', skin],
        ['data-reduced-motion', motion],
      ] as const) {
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
      }
    }
  }, 60000);
  test('mounts Outpost-04 hub landmarks, weapon rack, and living NPCs cleanly', async () => {
    const level = buildLevel('hub', 7, 0);
    aim(level.start.x, level.start.z);
    const mounted: { group: THREE.Group | null } = { group: null };

    await cycle(level, async (view, sim) => {
      mounted.group = view.group;
      const landmarks = view.group.getObjectByName('outpost04_hub_landmarks');
      const rack = view.group.getObjectByName('hub_weapon_rack_and_pad');
      const npcs = view.group.getObjectByName('hub_npcs');

      expect(landmarks).toBeDefined();
      expect(rack).toBeDefined();
      expect(npcs).toBeDefined();
      // The crew stands where the simulation has it, and nobody else is drawn.
      // The other children are the batches that draw every body and every beacon.
      const seen = () =>
        npcs?.children
          .filter((c) => c.visible && c.userData.npcId)
          .map((c) => [c.userData.npcId, c.position.x]);
      expect(seen()).toEqual([['quartermaster', 14.5]]);
      sim.world.queryFirst(Npc)?.set(Npc, { x: 19.5, state: 'walk' });
      view.update(sim, [], frame(9500, level.start.x, level.start.z));
      expect(seen()).toEqual([['quartermaster', 19.5]]);

      const r = await renderOnce();
      expect(r.tris).toBeGreaterThan(0);

      // Advance a few ticks and verify rendering does not mutate sim.
      const beforeRun = JSON.stringify(sim.world.get(Run));
      view.update(sim, [], frame(2, level.start.x, level.start.z));
      view.update(sim, [], frame(3, 21.95, 31.05));
      await renderOnce();
      expect(JSON.stringify(sim.world.get(Run))).toBe(beforeRun);
    });

    expect(mounted.group?.getObjectByName('outpost04_hub_landmarks')).toBeUndefined();
    expect(mounted.group?.getObjectByName('hub_weapon_rack_and_pad')).toBeUndefined();
    expect(mounted.group?.getObjectByName('hub_npcs')).toBeUndefined();
    expect(errors).toEqual([]);
  }, 60_000);
});
