import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createActorsView } from '../../src/game/view/actors';
import { createLevelView } from '../../src/game/view/level';
import { placeFiles } from '../../src/game/view/level/placeFiles';
import { resolveTileset } from '../../src/game/view/level/tilesets';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { createSim, destroySim } from '../../src/sim/create';
import { spawnEnemy } from '../../src/sim/systems/combat';
import type { SimInternal } from '../../src/sim/systems/internal';

let renderer: THREE.WebGPURenderer;
let ctx: ViewContext;

beforeAll(async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 90;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  performance.setResourceTimingBufferSize(4000);
  ctx = {
    renderer,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 120),
    quality: QUALITY.high,
    testMode: true,
    reducedMotion: false,
  };
});

afterAll(() => renderer.dispose());

const frame = (sim: SimInternal, tick: number): FrameInfo => ({
  tick,
  alpha: 1,
  time: tick / 60,
  dt: 1 / 60,
  focus: sim.level.start,
  azimuth: 0,
});

/** Model and texture files requested since the last call. */
function requested(): string[] {
  const files = performance
    .getEntriesByType('resource')
    .map((e) => new URL(e.name).pathname.replace(/^\//, ''))
    .filter((path) => /^assets\/.*\.(glb|webp|jpg|png|ktx2)$/.test(path));
  performance.clearResourceTimings();
  return [...new Set(files)];
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

test('Stations are complete when the level is ready, also on a slow connection', async () => {
  const load = GLTFLoader.prototype.loadAsync;
  let releaseStations!: () => void;
  const stationGate = new Promise<void>((resolve) => {
    releaseStations = resolve;
  });
  let gatedLoads = 0;
  const slow = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async function (
    this: GLTFLoader,
    url: string,
  ) {
    if (/grit_station|\/op_/.test(url)) {
      gatedLoads++;
      await stationGate;
    }
    return load.call(this, url);
  });
  const sim = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  const level = createLevelView(ctx, sim);
  let readySettled = false;
  const readyDone = level.ready.then(() => {
    readySettled = true;
  });
  try {
    await vi.waitFor(
      () => {
        expect(gatedLoads).toBeGreaterThan(0);
        expect(level.group.getObjectByName('stations')).toBeDefined();
      },
      { timeout: 60_000 },
    );
    expect(readySettled).toBe(false);
    expect(level.group.getObjectByName('stations-models')).toBeUndefined();
    expect(level.group.getObjectByName('operator-op_optics_tech')).toBeUndefined();

    releaseStations();
    await readyDone;
    expect(readySettled).toBe(true);
    expect(level.group.getObjectByName('stations-models')).toBeDefined();
    expect(level.group.getObjectByName('operator-op_optics_tech')).toBeDefined();
  } finally {
    releaseStations();
    await readyDone.catch(() => {});
    slow.mockRestore();
    level.dispose();
    destroySim(sim);
  }
}, 90_000);

test.each([
  ['hub', 0],
  ['hub', 1],
  ['hub', 2],
  ['hub', 3],
  ['hub', 4],
  ['tenement', 0],
  ['foundry', 0],
] as const)(
  'Files match the level, and nothing is requested later: %s %i',
  async (scene, depth) => {
    const sim = createSim({ seed: 7, scene, depth }) as SimInternal;
    requested();
    const level = createLevelView(ctx, sim);
    const actors = createActorsView(ctx, sim);
    await Promise.all([level.ready, actors.ready, actors.prepareBoss(sim), actors.prepare(sim)]);
    const id = resolveTileset(sim.level).id;
    const listed = [...(await placeFiles(id, 'high', 'title')), ...(await placeFiles(id, 'high'))];
    const files = requested();
    if (scene === 'hub') expect(files.length).toBeGreaterThan(5);
    expect(files.filter((f) => !listed.includes(f))).toEqual([]);

    for (let t = 1; t <= 3; t++) {
      level.update(sim, [], frame(sim, t));
      actors.update(sim, [], frame(sim, t));
    }
    await nextFrame();
    await nextFrame();
    await Promise.resolve();
    expect(requested()).toEqual([]);
    level.dispose();
    actors.dispose();
    destroySim(sim);
  },
  90_000,
);

test('Boss model is ready before the fight', async () => {
  const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
  const actors = createActorsView(ctx, sim);
  await Promise.all([actors.ready, actors.prepareBoss(sim)]);
  const parked = actors.group.getObjectByName('boss-warmup');
  expect(parked?.visible).toBe(false);
  const meshNames = new Set<string>();
  parked?.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshNames.add((o as THREE.Mesh).geometry.uuid);
  });
  expect(meshNames.size).toBeGreaterThan(0);
  actors.update(sim, [], frame(sim, 1));

  const { x, z } = sim.level.start;
  spawnEnemy(sim, 'understudy', x + 2, z, { pack: 9999, elite: false, level: 1, awake: true });
  actors.update(sim, [], frame(sim, 2));
  // In its first frame the boss already uses the real model: the parked copy is not the only one.
  let drawn = 0;
  actors.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && meshNames.has((o as THREE.Mesh).geometry.uuid)) drawn++;
  });
  let copies = 0;
  parked?.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) copies++;
  });
  expect(drawn).toBe(copies * 2);
  actors.dispose();
  destroySim(sim);
}, 90_000);

test('overlapping boss preparations park only the latest copy and a hub cancels pending work', async () => {
  const sim = createSim({ seed: 7, scene: 'tenement' });
  const hub = createSim({ seed: 7, scene: 'hub' });
  const actors = createActorsView(ctx, sim);
  const copies = () => actors.group.children.filter((child) => child.name === 'boss-warmup');
  try {
    await actors.ready;
    await Promise.all([actors.prepareBoss(sim), actors.prepareBoss(sim)]);
    expect.soft(copies().length).toBe(1);
    await Promise.all([actors.prepareBoss(sim), actors.prepareBoss(hub)]);
    expect(copies().length).toBe(0);
  } finally {
    actors.dispose();
    destroySim(sim);
    destroySim(hub);
  }
});

test('disposing the actor view detaches the warm-up copy and releases its skeletons', async () => {
  const sim = createSim({ seed: 7, scene: 'tenement' });
  const actors = createActorsView(ctx, sim);
  try {
    await Promise.all([actors.ready, actors.prepareBoss(sim)]);
    const copy = actors.group.getObjectByName('boss-warmup');
    expect(copy).toBeDefined();
    const skeletons = new Set<THREE.Skeleton>();
    copy?.traverse((node) => {
      if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton);
    });
    expect(skeletons.size).toBeGreaterThan(0);
    for (const skeleton of skeletons) skeleton.computeBoneTexture();
    actors.dispose();
    expect.soft(copy?.parent === null).toBe(true);
    for (const skeleton of skeletons) expect(skeleton.boneTexture === null).toBe(true);
  } finally {
    if (actors.group.parent) actors.dispose();
    destroySim(sim);
  }
});
