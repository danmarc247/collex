import { createWorld, type Entity, type World } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { feedbackFor } from '../../src/game/feedback';
import { type ActorsView, createActorsView } from '../../src/game/view/actors';
import { DETAIL } from '../../src/game/view/actors/tuning';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { noActions } from '../../src/sim/actions';
import { createSim, destroySim } from '../../src/sim/create';
import type { SimEvent } from '../../src/sim/events';
import type { Item } from '../../src/sim/items/types';
import type { Level } from '../../src/sim/level/schema';
import type { Sim } from '../../src/sim/sim';
import { step } from '../../src/sim/step';
import {
  Drop,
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

/** A hand-filled world: the view only reads traits, so a real simulation is not needed here. */
function fakeSim(world: World): Sim {
  const level = {
    v: 1,
    theme: 'tenement',
    seed: 7,
    depth: 0,
    w: 32,
    h: 32,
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

function frame(): FrameInfo {
  tick++;
  return { tick, alpha: 1, time: (tick - 1 + 1) / 60, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 };
}

async function render(): Promise<void> {
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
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
  scene.add(new THREE.HemisphereLight(0x8899aa, 0x111111, 1.5));
  ctx = { renderer, scene, camera, quality: QUALITY.low, testMode: true, reducedMotion: false };
});

afterAll(() => {
  renderer.dispose();
});

function spawnPlayer(world: World, weaponClass: 'halberd' | 'shotgun' = 'halberd'): Entity {
  return world.spawn(
    IsPlayer,
    Position({ x: 0, z: 0 }),
    PrevPosition({ x: 0, z: 0 }),
    Facing({ angle: 0, prev: 0 }),
    Velocity,
    Player({ state: 'move', speed: 4, weaponClass }),
    Health,
  );
}

function spawnEnemy(world: World, kind: 'standin' | 'drone' | 'enforcer', x: number, z: number): Entity {
  return world.spawn(
    Enemy({ kind, state: 'chase', awake: true, speed: 2 }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Facing({ angle: Math.PI, prev: Math.PI }),
    Velocity,
    Health,
  );
}

async function withView(fn: (view: ActorsView, sim: Sim, world: World) => Promise<void>): Promise<void> {
  const world = createWorld();
  world.add(Run);
  const sim = fakeSim(world);
  const view = createActorsView(ctx, sim);
  await view.ready;
  try {
    await fn(view, sim, world);
  } finally {
    view.dispose();
    world.destroy();
  }
}

test('characters load and animate: a named clip is active for move and mixer time advances', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world);
    spawnEnemy(world, 'standin', 2, 2);
    view.update(sim, [], frame());
    await render();
    const d = view.debug();
    expect(d.actors).toBe(2);
    expect(d.playerClip).toMatch(/^(Running|Walking)_/);
    const rig = view.group.getObjectByName('body') as THREE.SkinnedMesh;
    expect(rig).toBeTruthy();
    // One merged skinned mesh per character (one draw call), not 7 to 10 sub-meshes.
    for (const m of Object.values(d.merged)) expect(m.sourceMeshes).toBeGreaterThanOrEqual(7);
    const bonesBefore = rig.skeleton.bones.map((b) => b.quaternion.clone());
    for (let i = 0; i < 10; i++) view.update(sim, [], frame());
    const moved = rig.skeleton.bones.some(
      (b, i) => b.quaternion.angleTo(bonesBefore[i] as THREE.Quaternion) > 1e-3,
    );
    expect(moved).toBe(true);
    p.set(Player, { state: 'attack', stateSteps: 5, combo: 1, attackSteps: 30 });
    view.update(sim, [], frame());
    expect(view.debug().playerClip).toBe('2H_Melee_Attack_Chop');
  });
});

test('the weapon prop follows Player.weaponClass', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world, 'halberd');
    view.update(sim, [], frame());
    expect(view.debug().playerWeapon).toBe('halberd');
    expect(view.group.getObjectByName('weapon_halberd')).toBeTruthy();
    p.set(Player, { weaponClass: 'shotgun' });
    view.update(sim, [], frame());
    expect(view.debug().playerWeapon).toBe('shotgun');
    expect(view.group.getObjectByName('weapon_shotgun')).toBeTruthy();
    expect(view.group.getObjectByName('weapon_halberd')).toBeFalsy();
  });
});

test('a telegraph event creates a decal that is gone after its steps', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    const e = world.spawn(
      Enemy({ kind: 'enforcer', state: 'windup', awake: true }),
      Position({ x: 2, z: 2 }),
      PrevPosition({ x: 2, z: 2 }),
      Facing,
      Health,
    );
    const ev: SimEvent = {
      type: 'telegraph',
      entity: e as unknown as number,
      kind: 'enforcer',
      x: 2,
      z: 2,
      angle: 0,
      arc: Math.PI * 2,
      range: 2.6,
      steps: 20,
    };
    view.update(sim, [ev], frame());
    expect(view.debug().telegraphs).toBe(1);
    await render();
    for (let i = 0; i < 19; i++) view.update(sim, [], frame());
    expect(view.debug().telegraphs).toBe(1);
    for (let i = 0; i < 12; i++) view.update(sim, [], frame());
    expect(view.debug().telegraphs).toBe(0);
  });
});

test('a Drop entity of an item gets a loot beam and a loot label', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    const item = { name: 'Rebar Halberd of Mild Concern', tier: 4 } as unknown as Item;
    world.spawn(
      Drop({ what: 'item', tier: 4, item, age: 30 }),
      Position({ x: 1, z: 1 }),
      PrevPosition({ x: 1, z: 1 }),
    );
    world.spawn(
      Drop({ what: 'scrip', amount: 5, age: 30 }),
      Position({ x: -1, z: 1 }),
      PrevPosition({ x: -1, z: 1 }),
    );
    view.update(sim, [], frame());
    const d = view.debug();
    expect(d.drops).toBe(2);
    expect(d.beams).toBeGreaterThanOrEqual(1);
    const loot = view.loot();
    expect(loot.length).toBe(1);
    expect(loot[0]?.tier).toBe(4);
    await render();
    expect(renderer.info.render.drawCalls).toBeGreaterThan(0);
  });
});

test('floats() returns a label for a hit event and drops it after its lifetime', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    const e = spawnEnemy(world, 'standin', 1, 1);
    const hit: SimEvent = {
      type: 'hit',
      target: e as unknown as number,
      x: 1,
      z: 1,
      amount: 12.4,
      crit: true,
      player: false,
      killed: false,
    };
    view.update(sim, [hit], frame());
    const f = view.floats();
    expect(f.length).toBe(1);
    expect(f[0]?.text).toBe('12');
    expect(f[0]?.style).toBe('crit');
    const id = f[0]?.id;
    view.update(sim, [], frame());
    expect(view.floats()[0]?.id).toBe(id);
    for (let i = 0; i < 55; i++) view.update(sim, [], frame());
    expect(view.floats().length).toBe(0);
  });
});

test('removing entities removes their visuals (object count returns to baseline)', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    view.update(sim, [], frame());
    const count = () => {
      let n = 0;
      view.group.traverseVisible(() => n++);
      return n;
    };
    const base = count();
    const ents = [
      spawnEnemy(world, 'standin', 2, 0),
      spawnEnemy(world, 'enforcer', -2, 0),
      spawnEnemy(world, 'drone', 0, 3),
    ];
    view.update(sim, [], frame());
    expect(count()).toBeGreaterThan(base);
    expect(view.debug().drones).toBe(1);
    for (const e of ents) e.destroy();
    view.update(sim, [], frame());
    expect(count()).toBe(base);
    expect(view.debug().enemies).toBe(0);
  });
});

test('dispose() restores renderer.info.memory to the baseline', async () => {
  await render();
  const base = { ...renderer.info.memory };
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    spawnEnemy(world, 'standin', 2, 2);
    spawnEnemy(world, 'drone', 0, 2);
    world.spawn(
      Drop({ what: 'item', tier: 6, age: 30 }),
      Position({ x: 1, z: 1 }),
      PrevPosition({ x: 1, z: 1 }),
    );
    const tele: SimEvent = {
      type: 'telegraph',
      entity: 0,
      kind: 'standin',
      x: 0,
      z: 1,
      angle: 0,
      arc: 1.5,
      range: 2,
      steps: 30,
    };
    const hit: SimEvent = {
      type: 'hit',
      target: 0,
      x: 1,
      z: 1,
      amount: 3,
      crit: false,
      player: false,
      killed: true,
    };
    view.update(sim, [tele, hit, { type: 'explosion', x: 0, z: 0, radius: 3 }], frame());
    await render();
    expect(renderer.info.memory.geometries).toBeGreaterThan(base.geometries);
  });
  await render();
  expect(renderer.info.memory.geometries).toBe(base.geometries);
  expect(renderer.info.memory.textures).toBe(base.textures);
});

test('feedbackFor maps events to hit-stop, shake and flash, and reduced motion zeroes shake and flash', () => {
  const ev: SimEvent[] = [
    { type: 'hit', target: 1, x: 0, z: 0, amount: 5, crit: false, player: false, killed: false },
    { type: 'explosion', x: 0, z: 0, radius: 3 },
  ];
  const f = feedbackFor(ev, false);
  expect(f.hitStop).toBe(3);
  expect(f.shake).toBeGreaterThan(0.5);
  expect(f.flash.amount).toBeGreaterThan(0);
  const r = feedbackFor(ev, true);
  expect(r.hitStop).toBe(3);
  expect(r.shake).toBe(0);
  expect(r.flash.amount).toBe(0);
  expect(feedbackFor([ev[0] as SimEvent], false).hitStop).toBe(0);
  expect(feedbackFor([{ ...(ev[0] as Extract<SimEvent, { type: 'hit' }>), crit: true }], false).hitStop).toBe(
    2,
  );
  expect(feedbackFor([ev[0] as SimEvent], false, { isElite: () => true }).hitStop).toBe(2);
});

test('a real tenement simulation with attack held renders for 300 steps without throwing', async () => {
  const sim = createSim({ seed: 7, scene: 'tenement' });
  const view = createActorsView(ctx, sim);
  await view.ready;
  try {
    const a = noActions();
    let t = 0;
    for (let i = 0; i < 300; i++) {
      a.attack = true;
      a.moveX = Math.sin(i / 40);
      a.moveZ = Math.cos(i / 55);
      a.dodge = i % 90 === 45;
      step(sim, a);
      t++;
      view.update(sim, sim.events, {
        tick: t,
        alpha: 1,
        time: t / 60,
        dt: 1 / 60,
        focus: { x: 0, z: 0 },
        azimuth: 0,
      });
      if (i % 100 === 99) await render();
    }
    expect(view.debug().actors).toBeGreaterThan(0);
    expect(view.debug().playerClip).not.toBe('');
  } finally {
    view.dispose();
    destroySim(sim);
  }
});

test('the hub gets its vendors and a few seeded extras', async () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const view = createActorsView(ctx, sim);
  await view.ready;
  try {
    view.update(sim, [], frame());
    const vendorStations = sim.level.stations.filter((s) =>
      ['merchant', 'gaffer', 'supervisor'].includes(s.kind),
    ).length;
    expect(view.debug().vendors).toBeGreaterThanOrEqual(vendorStations);
    for (let i = 0; i < 30; i++) view.update(sim, [], frame());
    await render();
  } finally {
    view.dispose();
    destroySim(sim);
  }
});

test('mid tier leaves dodge afterimages that fade', async () => {
  const world = createWorld();
  world.add(Run);
  const sim = fakeSim(world);
  const view = createActorsView({ ...ctx, quality: QUALITY.mid }, sim);
  await view.ready;
  try {
    const p = spawnPlayer(world);
    p.set(Player, { state: 'dodge', stateSteps: 2 });
    for (let i = 0; i < 8; i++)
      view.update(sim, i === 0 ? [{ type: 'dodge', x: 0, z: 0, angle: 1 }] : [], frame());
    expect(view.debug().afterimages).toBeGreaterThan(0);
    expect(view.debug().playerClip).toMatch(/^Dodge_/);
    await render();
    p.set(Player, { state: 'idle', stateSteps: 0 });
    for (let i = 0; i < 30; i++) view.update(sim, [], frame());
    expect(view.debug().afterimages).toBe(0);
  } finally {
    view.dispose();
    world.destroy();
  }
});

/** Share of the whole-frame budget the actors view may use (GAME.md budgets minus the environment). */
const ACTOR_SHARE: Record<'low' | 'mid', { calls: number; triangles: number }> = {
  low: { calls: 60, triangles: 80_000 },
  mid: { calls: 130, triangles: 180_000 },
};

for (const tier of ['low', 'mid'] as const) {
  test(`a crowded foundry stays inside the actors' ${tier} tier share of draw calls and triangles`, async () => {
    const sim = createSim({ seed: 7, scene: 'foundry' });
    const view = createActorsView({ ...ctx, quality: QUALITY[tier] }, sim);
    await view.ready;
    const saved = camera.position.clone();
    try {
      const player = sim.world.queryFirst(IsPlayer, Position);
      const focus = { x: player?.get(Position)?.x ?? 0, z: player?.get(Position)?.z ?? 0 };
      // The play camera: 21 m away, 56 degrees above the horizon, azimuth 45 degrees.
      const pitch = (56 * Math.PI) / 180;
      const az = Math.PI / 4;
      camera.position.set(
        focus.x + Math.sin(az) * Math.cos(pitch) * 21,
        Math.sin(pitch) * 21,
        focus.z + Math.cos(az) * Math.cos(pitch) * 21,
      );
      camera.lookAt(focus.x, 0, focus.z);
      camera.updateMatrixWorld();
      for (let i = 0; i < 20; i++) {
        tick++;
        view.update(sim, [], { tick, alpha: 1, time: tick / 60, dt: 1 / 60, focus, azimuth: az });
      }
      await render();
      const d = view.debug();
      expect(d.enemies).toBeGreaterThan(40);
      expect(d.full + d.lod).toBeGreaterThan(4);
      expect(d.full).toBeLessThanOrEqual(DETAIL[tier].full);
      expect(d.lod).toBeLessThanOrEqual(DETAIL[tier].lod);
      expect(d.shadowCasters).toBeLessThanOrEqual(DETAIL[tier].shadows);
      // This scene has no shadow light; every caster would draw its triangles again in the shadow pass.
      const heaviest = Math.max(...Object.values(d.merged).map((m) => m.triangles));
      const calls = renderer.info.render.drawCalls + d.shadowCasters;
      const triangles = renderer.info.render.triangles + d.shadowCasters * heaviest;
      expect(calls).toBeLessThanOrEqual(ACTOR_SHARE[tier].calls);
      expect(triangles).toBeLessThanOrEqual(ACTOR_SHARE[tier].triangles);
    } finally {
      camera.position.copy(saved);
      camera.lookAt(0, 0, 0);
      view.dispose();
      destroySim(sim);
    }
  });
}
