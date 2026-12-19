import { createWorld, type World } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createActorsView } from '../../src/game/view/actors';
import { CROWD } from '../../src/game/view/actors/tuning';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import type { Level } from '../../src/sim/level/schema';
import type { Sim } from '../../src/sim/sim';
import {
  Enemy,
  Facing,
  Health,
  IsPlayer,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
} from '../../src/sim/traits';

/**
 * Spec smooth-frames, quality-tiers: actors exist only near the focus. Figures beyond the build
 * distance are not built; one that drifts past the release distance goes back to the pool and
 * returns when the focus comes near again; a hidden figure is out of the scene graph.
 */
function fakeSim(world: World): Sim {
  const level = {
    v: 1,
    theme: 'tenement',
    seed: 7,
    depth: 0,
    w: 128,
    h: 128,
    tiles: [],
    surface: [],
    rooms: [],
    links: [],
    props: [],
    lights: [],
    spawns: [],
    stations: [],
    start: { x: 0, z: 0 },
    exit: { x: 0, z: 0 },
  } as unknown as Level;
  return {
    world,
    level,
    nav: { w: 0, h: 0, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
    events: [],
  };
}

let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let ctx: ViewContext;
let tick = 0;

function frame(fx: number, fz: number): FrameInfo {
  tick++;
  return { tick, alpha: 1, time: tick / 60, dt: 1 / 60, focus: { x: fx, z: fz }, azimuth: 0 };
}

beforeAll(async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  camera.position.set(0, 14, 10);
  camera.lookAt(0, 0, 0);
  ctx = { renderer, scene, camera, quality: QUALITY.low, testMode: true, reducedMotion: false };
});

afterAll(() => {
  renderer.dispose();
});

function spawnEnemy(world: World, x: number, z: number) {
  return world.spawn(
    Enemy({ kind: 'standin', state: 'idle', awake: false, speed: 0 }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle: 0, prev: 0 }),
    Velocity,
    Health,
  );
}

const skinnedIn = (root: THREE.Object3D) => {
  let n = 0;
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) n++;
  });
  return n;
};

test('enemies beyond the build distance get no figure and return when the focus moves near', async () => {
  expect(CROWD.buildDistance).toBe(30);
  expect(CROWD.releaseDistance).toBe(36);
  const world = createWorld();
  world.add(Run);
  const sim = fakeSim(world);
  const view = createActorsView(ctx, sim);
  await view.ready;
  try {
    world.spawn(
      IsPlayer,
      Position({ x: 0, z: 0 }),
      PrevPosition({ x: 0, z: 0 }),
      Facing({ angle: 0, prev: 0 }),
      Velocity,
      Player({ state: 'idle', speed: 0, weaponClass: 'halberd' }),
      Health,
    );
    view.update(sim, [], frame(0, 0));
    const base = skinnedIn(scene);
    spawnEnemy(world, 5, 0);
    for (let i = 0; i < 40; i++) spawnEnemy(world, 60 + (i % 8) * 2, (i >> 3) * 2);

    // Focus at the start: the player and the near enemy only.
    view.update(sim, [], frame(0, 0));
    expect(view.debug().enemies).toBe(1);
    const per = skinnedIn(scene) - base;
    expect(per).toBeGreaterThan(0);

    // Focus walks to the far group: the 40 are built, the first one (now 57 m away) is released.
    // The player figure is always kept and drawn.
    view.update(sim, [], frame(62, 4));
    expect(view.debug().enemies).toBe(40);
    expect(skinnedIn(scene)).toBe(base + 40 * per);

    // Back: the far group goes back to the pool, the near one returns from it.
    view.update(sim, [], frame(0, 0));
    expect(view.debug().enemies).toBe(1);
    expect(skinnedIn(scene)).toBe(base + per);
    // Going back and forth again builds nothing new: every figure comes from the pool.
    const created = view.debug().rigsCreated;
    view.update(sim, [], frame(62, 4));
    view.update(sim, [], frame(0, 0));
    expect(view.debug().rigsCreated).toBe(created);
  } finally {
    view.dispose();
    world.destroy();
  }
});

test('between build and release distance a figure is kept but out of the scene graph', async () => {
  const world = createWorld();
  world.add(Run);
  const sim = fakeSim(world);
  const view = createActorsView(ctx, sim);
  await view.ready;
  try {
    spawnEnemy(world, 10, 0);
    view.update(sim, [], frame(0, 0));
    expect(view.debug().enemies).toBe(1);
    const per = skinnedIn(scene);
    expect(per).toBeGreaterThan(0);

    // 33 m away: hidden (beyond 30 m) but within release (36 m): kept, not in the scene.
    view.update(sim, [], frame(-23, 0));
    expect(view.debug().enemies).toBe(1);
    expect(skinnedIn(scene)).toBe(0);

    // Not built again when it comes back into view: the same figure re-enters the scene.
    const created = view.debug().rigsCreated;
    view.update(sim, [], frame(0, 0));
    expect(skinnedIn(scene)).toBe(per);
    expect(view.debug().rigsCreated).toBe(created);

    // 40 m away: released.
    view.update(sim, [], frame(-30, 0));
    expect(view.debug().enemies).toBe(0);
    expect(skinnedIn(scene)).toBe(0);
  } finally {
    view.dispose();
    world.destroy();
  }
});
