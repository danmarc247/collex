import { createWorld, type Entity, type World } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { feedbackFor } from '../../src/game/contracts/feedback';
import { createRigOrbitState } from '../../src/game/hud/character/rigViewport';
import { buildPreviewRig } from '../../src/game/hud/character/rigViewport/model';
import { createPreviewScene } from '../../src/game/hud/character/rigViewport/scene';
import { type ActorsView, createActorsView } from '../../src/game/view/actors';
import { castFor } from '../../src/game/view/actors/cast';
import { HeroSkeleton } from '../../src/game/view/actors/hero-rig';
import { loadHero } from '../../src/game/view/actors/heroFile';
import { HERO_MAX_AILMENT_EMISSIVE, type HeroMaterialUserData } from '../../src/game/view/actors/heroMesh';
import type { JointedBatch } from '../../src/game/view/actors/jointedBatch';
import {
  MAX_LIGHT_INTENSITY,
  MIN_LIGHT_INTENSITY,
  PLAYER_LIGHT_HEIGHT,
  PLAYER_LIGHT_NAME,
} from '../../src/game/view/actors/playerGlow';
import { HERO_BODY } from '../../src/game/view/actors/tuning';
import { createWeaponMountRig } from '../../src/game/view/actors/weaponMounts';
import { WEAPON_GRIP } from '../../src/game/view/actors/weapons';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import type { EnemyKind } from '../../src/shared/worldVocab';
import { worldToHex } from '../../src/sim/core';
import { createSim, destroySim } from '../../src/sim/create';
import { ELITE_SIZE, speciesBody } from '../../src/sim/enemies/speciesBody';
import { speciesById } from '../../src/sim/enemies/tilesets';
import { BASES } from '../../src/sim/items/bases';
import type { Item } from '../../src/sim/items/types';
import { WEAPON_CLASS_NAMES } from '../../src/sim/items/types';
import { type Level, Tile } from '../../src/sim/level/schema';
import { deployToSector, step } from '../../src/sim/step';
import { applyAilmentBuildup, cleanseAilment, summarizeAilments } from '../../src/sim/systems/ailments';
import { setActiveChassisProfile } from '../../src/sim/systems/chassisProfiles';
import { setSpecies } from '../../src/sim/systems/enemies/species';
import { dodgeStepDistance } from '../../src/sim/systems/heroLocomotion';
import type { SimInternal } from '../../src/sim/systems/internal';
import { DODGE, PLAYER } from '../../src/sim/tuning/player';
import { noActions } from '../../src/sim/world/actions';
import type { SimEvent } from '../../src/sim/world/events';
import type { Sim } from '../../src/sim/world/sim';
import {
  Body,
  Corpse,
  Drop,
  Enemy,
  Facing,
  Health,
  Inventory,
  IsPlayer,
  PaintGrid,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
} from '../../src/sim/world/traits';
import { makeItem } from './characterItem';

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing');
  return value;
}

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

function spawnPlayer(
  world: World,
  weaponClass: 'halberd' | 'shotgun' | 'rifle' | 'baton' = 'halberd',
): Entity {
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

function spawnEnemy(world: World, kind: EnemyKind, x: number, z: number): Entity {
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
  world.add(Run, PaintGrid);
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
    const rig = view.group.getObjectByName('rig') as THREE.SkinnedMesh;
    expect(rig).toBeTruthy();
    expect(d.rigs).toContain('auditor');
    // The shared file brings bones, never a body: its carrier stays out of every picture.
    expect(rig.visible).toBe(false);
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
    const item = { name: 'Rebar Hammer of Mild Concern', tier: 4 } as unknown as Item;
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

test('combat labels use logical renderer size without a synchronous canvas layout read', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    const target = spawnEnemy(world, 'standin', 0, 0);
    const canvas = renderer.domElement as HTMLCanvasElement;
    const width = vi.spyOn(canvas, 'clientWidth', 'get');
    const height = vi.spyOn(canvas, 'clientHeight', 'get');
    try {
      camera.updateMatrixWorld();
      renderer.setPixelRatio(0.75);
      renderer.setSize(640, 360, false);
      view.update(
        sim,
        [{ type: 'hit', target, x: 0, z: 0, amount: 10, crit: false, player: false, killed: false }],
        frame(),
      );
      expect(width).not.toHaveBeenCalled();
      expect(height).not.toHaveBeenCalled();
      expect(view.floats()[0]?.x).toBeCloseTo(320);
    } finally {
      width.mockRestore();
      height.mockRestore();
      renderer.setPixelRatio(1);
      renderer.setSize(320, 180, false);
    }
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

test('a crowd of 50 appears without building a single figure during play', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    view.update(sim, [], frame());
    const built = view.debug().rigsCreated;
    const kinds = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;
    for (let i = 0; i < 50; i++)
      spawnEnemy(world, kinds[i % 5] as EnemyKind, (i % 10) - 5, 1 + Math.floor(i / 10));
    view.update(sim, [], frame());
    expect(view.debug().enemies).toBe(40); // drones are counted apart
    expect(view.debug().rigsCreated).toBe(built);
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

test('feedbackFor maps events to hit-stop, shake and flash, and reduced motion removes shake and hit-stop and caps flash', () => {
  const ev: SimEvent[] = [
    { type: 'hit', target: 1, x: 0, z: 0, amount: 5, crit: false, player: false, killed: false },
    { type: 'explosion', x: 0, z: 0, radius: 3 },
  ];
  const f = feedbackFor(ev, false);
  expect(f.hitStop).toBe(3);
  expect(f.shake).toBeGreaterThan(0.5);
  expect(f.flash.amount).toBeGreaterThan(0);
  const r = feedbackFor(ev, true);
  expect(r.hitStop).toBe(0);
  expect(r.shake).toBe(0);
  expect(r.flash.amount).toBe(0.15);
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

test('the hub gets a few seeded extras', async () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const view = createActorsView(ctx, sim);
  await view.ready;
  try {
    view.update(sim, [], frame());
    expect(view.debug().cast).toBe(castFor(sim.level).length);
    for (let i = 0; i < 30; i++) view.update(sim, [], frame());
    await render();
  } finally {
    view.dispose();
    destroySim(sim);
  }
});

test('hub mounts Proving Bay dummies on walkable courtyard floor and disposes them when leaving hub', async () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const view = createActorsView(ctx, sim);
  await view.ready;
  try {
    view.update(sim, [], frame());
    await render();

    expect(view.debug().provingDummies).toBeGreaterThanOrEqual(1);
    const rigGroup = view.group.getObjectByName('proving_bay_dummies');
    expect(rigGroup).toBeDefined();
    expect(rigGroup?.visible).toBe(true);

    const slot0 = rigGroup?.getObjectByName('proving_dummy_slot_0');
    expect(slot0?.visible).toBe(true);
    const dx = slot0?.position.x ?? 0;
    const dz = slot0?.position.z ?? 0;

    // Must sit on walkable hub floor, clear of walls, stations, and K-04 @ spawn.
    const hex = worldToHex(dx, dz);
    const idx = hex.row * sim.level.w + hex.col;
    expect(sim.level.tiles[idx]).toBe(Tile.FLOOR);
    expect(sim.nav.walk[idx]).toBe(1);
    expect(Math.hypot(dx - sim.level.start.x, dz - sim.level.start.z)).toBeGreaterThanOrEqual(2);
    for (const st of sim.level.stations) {
      expect(Math.hypot(dx - st.x, dz - st.z)).toBeGreaterThanOrEqual(1.5);
    }

    // Leaving hub cleans up the Proving Bay dummy rig.
    deployToSector(sim, 'tenement');
    view.update(sim, sim.events, frame());
    await render();
    expect(view.debug().provingDummies).toBe(0);
    expect(view.group.getObjectByName('proving_bay_dummies')).toBeUndefined();
  } finally {
    view.dispose();
    expect(view.group.getObjectByName('proving_bay_dummies')).toBeUndefined();
    destroySim(sim);
  }
});

test.each(['low', 'minimal', 'mid', 'ultra'] as const)('six live dodge frames on %s', async (tier) => {
  const sim = createSim({ seed: 7, scene: 'tenement' });
  const view = createActorsView({ ...ctx, quality: QUALITY[tier] }, sim);
  const errors = vi.spyOn(console, 'error');
  try {
    await view.ready;
    const counts = [];
    for (let i = 0; i < 6; i++) {
      step(sim, { ...noActions(), dodge: i === 0, moveX: 1 });
      view.update(sim, sim.events, frame());
      await render();
      counts.push(view.debug().afterimages);
    }
    expect(view.debug().playerClip).toMatch(/^Dodge_/);
    if (tier === 'low' || tier === 'minimal') expect(Math.max(...counts)).toBe(0);
    else expect(counts, 'ghosts at steps 1 and 4 of the roll').toEqual([0, 1, 1, 1, 2, 2]);
    expect(errors).not.toHaveBeenCalled();
  } finally {
    errors.mockRestore();
    view.dispose();
    destroySim(sim);
  }
});

test('mid tier leaves dodge afterimages that fade', async () => {
  const world = createWorld();
  world.add(Run, PaintGrid);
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

/** World position of a named object under the view (after a matrix update). */
function at(view: ActorsView, name: string): THREE.Vector3 {
  const o = view.group.getObjectByName(name);
  if (!o) throw new Error(`no ${name}`);
  o.updateWorldMatrix(true, false);
  return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
}

/** Lowest point of K-04's soles above the floor: ankle and toes joints minus their rest heights. */
function soleHeight(view: ActorsView): number {
  view.group.updateMatrixWorld(true);
  let m = Number.POSITIVE_INFINITY;
  for (const s of ['l', 'r']) {
    m = Math.min(m, at(view, `k04_foot${s}`).y - 0.085, at(view, `k04_toes${s}`).y - 0.013);
  }
  return m;
}

test('the hero K-04 is one lean skinned mesh in budget, on its own skeleton, KayKit figure hidden', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world, 'halberd');
    view.update(sim, [], frame());
    const hero = view.group.getObjectByName('k04_body') as THREE.SkinnedMesh;
    expect(hero?.isSkinnedMesh).toBe(true);
    // GAME.md hero budget: 15k triangles, 2 materials.
    const tris = (hero.geometry.index?.count ?? 0) / 3;
    expect(tris).toBeGreaterThan(3000);
    expect(tris).toBeLessThanOrEqual(15000);
    expect(Array.isArray(hero.material)).toBe(false);
    const body = view.group.getObjectByName('rig') as THREE.SkinnedMesh;
    expect(body.visible).toBe(false);
    // Proportions are pose-independent bone lengths: legs about half the 1.7 m height
    // (the KayKit source has 27%), arm span about the height.
    view.group.updateMatrixWorld(true);
    const len = (a: string, b: string) => at(view, a).distanceTo(at(view, b));
    const leg = len('k04_upperlegl', 'k04_lowerlegl') + len('k04_lowerlegl', 'k04_footl') + 0.085;
    expect(leg / 1.7).toBeGreaterThan(0.48);
    expect(leg / 1.7).toBeLessThan(0.56);
    const arm = len('k04_upperarml', 'k04_lowerarml') + len('k04_lowerarml', 'k04_wristl');
    expect(arm).toBeCloseTo(HERO_BODY.upperArm + HERO_BODY.foreArm, 3);
    // The weapon hangs from the hero's hand, not the hidden KayKit hand.
    const w = view.group.getObjectByName('weapon_halberd');
    expect(w?.parent?.name).toBe('k04_handslotr');
  });
});

test('both coat tails keep their local pose after a turn and teleport at reset', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    view.update(sim, [], frame());
    const hero = new HeroSkeleton(view.group.getObjectByName('rig') as THREE.SkinnedMesh);
    try {
      const pose = () => {
        hero.resetCoat();
        hero.update(0);
        return hero.bones
          .filter((bone) => bone.name.startsWith('k04_coat'))
          .map((bone) => bone.quaternion.clone().normalize());
      };
      const initial = pose();
      expect(initial).toHaveLength(10);
      hero.root.position.set(12, 0, -8);
      hero.root.rotation.y = Math.PI / 2;
      const moved = pose();
      for (const [i, q] of moved.entries())
        expect(q.angleTo(initial[i] as THREE.Quaternion), `coat bone ${i}`).toBeLessThan(1e-6);
    } finally {
      hero.dispose();
    }
  });
});

test('K-04 stays grounded through all 12 stop frames after a full run', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world, 'halberd');
    p.set(Player, { state: 'move', speed: 7.8 });
    p.set(Velocity, { x: 0, z: 7.8 });
    for (let i = 0; i < 60; i++) {
      p.set(PrevPosition, { x: 0, z: (i * 7.8) / 60 });
      p.set(Position, { x: 0, z: ((i + 1) * 7.8) / 60 });
      view.update(sim, [], frame());
    }
    p.set(PrevPosition, { x: 0, z: 7.8 });
    p.set(Velocity, { x: 0, z: 0 });
    for (let i = 0; i < 12; i++) {
      p.set(Player, { state: 'idle', speed: 0, stateSteps: i });
      view.update(sim, [], frame());
      const height = soleHeight(view);
      expect.soft(height, `stop frame ${i}`).toBeGreaterThanOrEqual(-0.02);
      expect.soft(height, `stop frame ${i}`).toBeLessThanOrEqual(0.05);
    }
  });
});

test('K-04 keeps the soles on the floor in every state and never sinks', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world, 'halberd');
    const check = (label: string, frames: number, set: (i: number) => Parameters<typeof p.set>[1]) => {
      let lowest = Number.POSITIVE_INFINITY;
      for (let i = 0; i < frames; i++) {
        p.set(Player, set(i));
        view.update(sim, [], frame());
        const h = soleHeight(view);
        lowest = Math.min(lowest, h);
        expect(h, `${label} frame ${i}`).toBeGreaterThan(-0.03);
      }
      // Something touches the floor during the state (runs have short flight phases).
      expect(lowest, label).toBeLessThan(0.03);
    };
    check('idle', 40, () => ({ state: 'idle', speed: 0, stateSteps: 0 }));
    check('run', 60, () => ({ state: 'move', speed: 7.8, stateSteps: 0 }));
    check('walk', 60, () => ({ state: 'move', speed: 2, stateSteps: 0 }));
    for (const combo of [0, 1, 2])
      check(`attack ${combo}`, 34, (i) => ({ state: 'attack', combo, attackSteps: 34, stateSteps: i }));
    check('hit', 10, (i) => ({ state: 'hit', stateSteps: i }));
    check('dodge', 15, (i) => ({ state: 'dodge', stateSteps: i }));
  });
});

test('K-04 lies on the floor when dead: no body part below it, none left hanging high', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world, 'halberd');
    for (let i = 0; i < 160; i++) {
      p.set(Player, { state: 'dead', stateSteps: i });
      view.update(sim, [], frame());
    }
    view.group.updateMatrixWorld(true);
    const ys = ['k04_hips', 'k04_chest', 'k04_head', 'k04_lowerlegl', 'k04_lowerlegr'].map(
      (n) => at(view, n).y,
    );
    for (const y of ys) expect(y).toBeGreaterThan(0.02);
    expect(Math.min(...ys)).toBeLessThan(0.2);
    expect(at(view, 'k04_head').y).toBeLessThan(0.45);
  });
});

test('two-handed weapons keep the left hand on the fore-grip; one-handed ones let it go', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world, 'halberd');
    const gripGap = (key: 'halberd' | 'shotgun' | 'rifle') => {
      view.group.updateMatrixWorld(true);
      const slot = view.group.getObjectByName('k04_handslotr') as THREE.Object3D;
      const g = WEAPON_GRIP[key] as { axis: readonly [number, number, number]; dist: number };
      const q = slot.getWorldQuaternion(new THREE.Quaternion());
      const target = at(view, 'k04_handslotr').addScaledVector(
        new THREE.Vector3(...g.axis).applyQuaternion(q),
        g.dist,
      );
      return at(view, 'k04_handslotl').distanceTo(target);
    };
    for (const wc of ['halberd', 'shotgun', 'rifle'] as const) {
      p.set(Player, { state: 'idle', speed: 0, stateSteps: 0, weaponClass: wc });
      for (let i = 0; i < 30; i++) view.update(sim, [], frame());
      expect(gripGap(wc), wc).toBeLessThan(0.05);
    }
    // Hammer-class wind-up and impact frames of the first swing.
    p.set(Player, { weaponClass: 'halberd' });
    for (let i = 0; i <= 13; i++) {
      p.set(Player, { state: 'attack', combo: 0, attackSteps: 30, stateSteps: i });
      view.update(sim, [], frame());
    }
    expect(gripGap('halberd')).toBeLessThan(0.08);
  });
});

test('the coat-tails trail a run and swing on after a stop, inside the tether and above the floor', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world, 'halberd');
    const tipLocal = () => {
      view.group.updateMatrixWorld(true);
      const hips = view.group.getObjectByName('k04_hips') as THREE.Object3D;
      return hips.worldToLocal(at(view, 'k04_coatl4'));
    };
    p.set(Player, { state: 'idle', speed: 0 });
    for (let i = 0; i < 40; i++) view.update(sim, [], frame());
    const rest = tipLocal();
    // Run forward (+z) for a second: the root moves, the coat lags behind.
    for (let i = 0; i < 60; i++) {
      p.set(Player, { state: 'move', speed: 7.8 });
      p.set(Position, { x: 0, z: (i * 7.8) / 60 });
      p.set(PrevPosition, { x: 0, z: (i * 7.8) / 60 });
      p.set(Velocity, { x: 0, z: 7.8 });
      view.update(sim, [], frame());
      expect(at(view, 'k04_coatl4').y).toBeGreaterThan(0);
    }
    const root = at(view, 'k04_coatl0');
    const waist = at(view, 'k04_coatl1').sub(root);
    const hem = at(view, 'k04_coatl4').sub(at(view, 'k04_coatl3'));
    expect(waist.angleTo(hem), 'the panel bends along its length at speed').toBeGreaterThan(0.1);
    const running = tipLocal();
    expect(running.distanceTo(rest)).toBeGreaterThan(0.01);
    // Stop dead: the coat keeps moving for a few frames, then settles back near rest.
    p.set(Player, { state: 'idle', speed: 0 });
    p.set(Velocity, { x: 0, z: 0 });
    const trace: number[] = [];
    for (let i = 0; i < 90; i++) {
      view.update(sim, [], frame());
      trace.push(tipLocal().distanceTo(rest));
    }
    expect(Math.max(...trace.slice(0, 10))).toBeGreaterThan(0.01);
    expect(trace[trace.length - 1] as number).toBeLessThan(Math.max(...trace.slice(0, 10)));
    for (const d of trace) expect(Number.isFinite(d)).toBe(true);
  });
});

test('no medieval names: weapon class labels and item base names follow the industrial set', () => {
  for (const name of Object.values(WEAPON_CLASS_NAMES)) expect(name).not.toMatch(/halberd|sword|axe|spear/i);
  expect(WEAPON_CLASS_NAMES.halberd).toBe('Sonic Hammer');
  for (const b of BASES) expect(b.name).not.toMatch(/halberd/i);
});

test('mid tier afterimages of the hero are clones of K-04, not the KayKit figure', async () => {
  const world = createWorld();
  world.add(Run, PaintGrid);
  const sim = fakeSim(world);
  const view = createActorsView({ ...ctx, quality: QUALITY.mid }, sim);
  await view.ready;
  try {
    const p = spawnPlayer(world);
    p.set(Player, { state: 'dodge', stateSteps: 2 });
    for (let i = 0; i < 8; i++)
      view.update(sim, i === 0 ? [{ type: 'dodge', x: 0, z: 0, angle: 1 }] : [], frame());
    const ghosts = view.group.getObjectByName('afterimages') as THREE.Object3D;
    const visible: THREE.SkinnedMesh[] = [];
    ghosts.traverseVisible((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) visible.push(o as THREE.SkinnedMesh);
    });
    expect(visible.length).toBeGreaterThan(0);
    const hero = view.group.getObjectByName('k04_body') as THREE.SkinnedMesh;
    for (const g of visible) expect(g.geometry).toBe(hero.geometry);
    await render();
  } finally {
    view.dispose();
    world.destroy();
  }
});

test('low health pulses within the emissive cap and rendering preserves every ailment', async () => {
  const sim = createSim({ seed: 7, scene: 'tenement' });
  const view = createActorsView(ctx, sim);
  try {
    await view.ready;
    const player = sim.world.queryFirst(IsPlayer, Health);
    const health = player?.get(Health);
    if (!player || !health) throw new Error('Missing K-04 health');
    player.set(Position, { x: 0, z: 0 });
    player.set(PrevPosition, { x: 0, z: 0 });
    const pipeline = createPipeline(renderer, scene, camera, QUALITY.low);
    async function draw() {
      await new Promise(requestAnimationFrame);
      view.update(sim, [], frame());
      pipeline.render();
    }
    await draw();
    const light = view.group.getObjectByName(PLAYER_LIGHT_NAME) as THREE.PointLight;
    const hero = view.group.getObjectByName('k04_body') as THREE.SkinnedMesh;
    const glow = (hero.material as THREE.MeshPhysicalNodeMaterial).userData as HeroMaterialUserData;
    const cyan = light.color.clone();
    const baseline = glow.ailmentStrength.value;
    expect(cyan.b).toBeGreaterThan(cyan.r);
    player.set(Health, { ...health, hp: health.max / 4 });
    const strength = new Set<number>();
    for (let i = 0; i < 6; i++) {
      await draw();
      expect(light.color.r).toBeGreaterThan(cyan.r);
      expect(light.color.b).toBeLessThan(cyan.b);
      expect(glow.ailmentStrength.value).toBeGreaterThan(baseline);
      expect(glow.ailmentStrength.value).toBeLessThanOrEqual(HERO_MAX_AILMENT_EMISSIVE);
      strength.add(glow.ailmentStrength.value);
    }
    expect(strength.size).toBeGreaterThan(1);
    player.set(Health, health);
    for (const id of ['burn', 'poison', 'shock'] as const) {
      expect(applyAilmentBuildup(sim, id, 120, 'test')).toBe(true);
      const before = structuredClone(summarizeAilments(sim));
      await draw();
      expect(summarizeAilments(sim)).toEqual(before);
      cleanseAilment(sim, id, 'test');
    }
  } finally {
    view.dispose();
    destroySim(sim);
  }
});

test('K-04 dynamic player light and ailment emissive glow track live ailments and reducedMotion', async () => {
  const sim = createSim({ seed: 7, scene: 'tenement' });
  const view = createActorsView(ctx, sim);
  await view.ready;
  const prevReduced = ctx.reducedMotion;
  try {
    const p = sim.world.queryFirst(IsPlayer, Position);
    expect(p).toBeDefined();
    p?.set(Position, { x: 2.5, z: -1.5 });
    p?.set(PrevPosition, { x: 2.5, z: -1.5 });

    view.update(sim, [], frame());
    await render();

    const light = view.group.getObjectByName(PLAYER_LIGHT_NAME) as THREE.PointLight | undefined;
    expect(light).toBeInstanceOf(THREE.PointLight);
    expect(light?.castShadow).toBe(false);
    expect(light?.visible).toBe(true);
    expect(light?.position.x).toBeCloseTo(2.5);
    expect(light?.position.y).toBeCloseTo(PLAYER_LIGHT_HEIGHT);
    expect(light?.position.z).toBeCloseTo(-1.5);

    const hero = view.group.getObjectByName('k04_body') as THREE.SkinnedMesh;
    const mat = hero.material as THREE.MeshPhysicalNodeMaterial;
    const ud = mat.userData as HeroMaterialUserData;
    const initialColorRef = ud.ailmentColor.value;
    // Both glows pulse and burn flickers below the calm glow for moments: compare a second of each.
    const meanStrength = () => {
      let sum = 0;
      for (let k = 0; k < 60; k++) {
        view.update(sim, [], frame());
        sum += ud.ailmentStrength.value;
      }
      return sum / 60;
    };
    const baselineStrength = meanStrength();

    // Burn shifts light and emissive toward warm orange-red.
    expect(applyAilmentBuildup(sim, 'burn', 120, 'test')).toBe(true);
    view.update(sim, [], frame());
    expect(ud.ailmentColor.value).toBe(initialColorRef);
    expect(ud.ailmentColor.value.r).toBeGreaterThan(ud.ailmentColor.value.g);
    expect(ud.ailmentColor.value.g).toBeGreaterThan(ud.ailmentColor.value.b);
    expect(meanStrength()).toBeGreaterThan(baselineStrength);
    expect(ud.ailmentStrength.value).toBeLessThanOrEqual(HERO_MAX_AILMENT_EMISSIVE);
    if (!light) throw new Error('Missing K-04 light');
    const samples = Array.from({ length: 10 }, () => {
      view.update(sim, [], frame());
      expect(light.color.r).toBeGreaterThan(light.color.g);
      expect(light.color.g).toBeGreaterThan(light.color.b);
      expect(ud.ailmentStrength.value).toBeGreaterThan(0);
      expect(light.intensity).toBeGreaterThanOrEqual(MIN_LIGHT_INTENSITY);
      expect(light.intensity).toBeLessThanOrEqual(MAX_LIGHT_INTENSITY);
      return light.intensity;
    });
    expect(new Set(samples).size).toBeGreaterThan(1);

    // Poison shifts light and emissive toward green after burn is cleansed.
    cleanseAilment(sim, 'burn', 'test');
    expect(applyAilmentBuildup(sim, 'poison', 120, 'test')).toBe(true);
    view.update(sim, [], frame());
    expect(ud.ailmentColor.value.g).toBeGreaterThan(ud.ailmentColor.value.r);
    expect(ud.ailmentColor.value.g).toBeGreaterThan(ud.ailmentColor.value.b);
    expect(light?.color.g).toBeGreaterThan(light?.color.r ?? 1);

    expect(light.color.g).toBeGreaterThan(light.color.b);
    // Shock shifts toward ultraviolet-cyan with reducedMotion keeping intensity steady.
    cleanseAilment(sim, 'poison', 'test');
    expect(applyAilmentBuildup(sim, 'shock', 120, 'test')).toBe(true);
    ctx.reducedMotion = true;
    view.update(sim, [], frame());
    expect(light.color.b).toBeGreaterThanOrEqual(light.color.g);
    expect(light.color.g).toBeGreaterThan(light.color.r);
    const shockStrength1 = ud.ailmentStrength.value;
    const shockIntensity1 = light?.intensity ?? 0;
    expect(ud.ailmentColor.value.b).toBeGreaterThanOrEqual(ud.ailmentColor.value.g);
    expect(ud.ailmentColor.value.g).toBeGreaterThan(ud.ailmentColor.value.r);
    view.update(sim, [], frame());
    expect(ud.ailmentStrength.value).toBeCloseTo(shockStrength1, 5);
    expect(light?.intensity).toBeCloseTo(shockIntensity1, 5);

    await render();
  } finally {
    ctx.reducedMotion = prevReduced;
    view.dispose();
    expect(view.group.getObjectByName(PLAYER_LIGHT_NAME)).toBeUndefined();
    destroySim(sim);
  }
});

test('disposed actor views release player references and ignore repeated teardown', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    view.update(sim, [], frame());
    expect(view.debug().playerClip).not.toBe('');
    const batch = view.group.getObjectByName('act2_affix_rim_batch') as THREE.InstancedMesh;
    const dispose = vi.spyOn(batch, 'dispose');
    view.dispose();
    view.dispose();
    expect.soft(view.debug().playerClip).toBe('');
    expect(dispose).toHaveBeenCalledTimes(1);
    dispose.mockRestore();
  });
});

test.each([1.25, 1.5, 2, 2.5, 7.8])('K-04 keeps planted toes within 10 cm at %s m/s', async (speed) => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world);
    p.set(Player, { state: 'move', speed });
    p.set(Velocity, { x: 0, z: speed });
    const planted = new Map<string, THREE.Vector3>();
    let contacts = 0;
    let drift = 0;
    // Allow one second for the idle blend, then track four seconds in world space.
    for (let i = 0; i < 300; i++) {
      p.set(PrevPosition, { x: 0, z: (i * speed) / 60 });
      p.set(Position, { x: 0, z: ((i + 1) * speed) / 60 });
      view.update(sim, [], frame());
      if (i < 60) continue;
      for (const name of ['k04_toesl', 'k04_toesr']) {
        const toe = at(view, name);
        // Same rest offset as soleHeight, with a 3 cm contact band.
        if (toe.y - 0.013 > 0.03) {
          if (planted.delete(name)) contacts++;
          continue;
        }
        const start = planted.get(name);
        if (!start) planted.set(name, toe);
        else drift = Math.max(drift, Math.hypot(toe.x - start.x, toe.z - start.z));
      }
    }
    expect(contacts).toBeGreaterThan(3);
    expect(drift).toBeLessThan(0.1);
  });
});

const reviewShots = import.meta.env.VITE_REVIEW_SHOTS;
test.skipIf(!reviewShots).each(['walk', 'dodge'] as const)(
  'capture K-04 side view during %s',
  async (motion) => {
    await page.viewport(1024, 720);
    const sheet = document.createElement('canvas');
    sheet.width = 960;
    sheet.height = 320;
    const strip = sheet.getContext('2d');
    if (!strip) throw new Error('Missing capture canvas');
    document.body.append(sheet);
    const side = new THREE.PerspectiveCamera(42, 1, 0.1, 20);
    const light = new THREE.DirectionalLight(0xffefd7, 3);
    light.position.set(-4, 5, 2);
    const grid = new THREE.GridHelper(16, 32, 0x607583, 0x36434b);
    scene.add(light, grid);
    const background = scene.background;
    scene.background = new THREE.Color(0x26323b);
    renderer.setSize(320, 320, false);
    try {
      await withView(async (view, sim, world) => {
        const p = spawnPlayer(world, 'rifle');
        p.set(Player, { state: 'move', speed: 2 });
        p.set(Velocity, { x: 0, z: 2 });
        const samples: [number, number, number] = motion === 'walk' ? [60, 72, 84] : [63, 68, 73];
        let z = 0;
        for (let i = 1; i <= samples[2]; i++) {
          const rolling = motion === 'dodge' && i >= 60;
          const distance = rolling ? dodgeStepDistance(i - 60, 1) : 2 / 60;
          if (rolling) {
            p.set(Player, { state: 'dodge', stateSteps: i - 60 });
            p.set(Velocity, { x: 0, z: distance * 60 });
          }
          p.set(PrevPosition, { x: 0, z });
          z += distance;
          p.set(Position, { x: 0, z });
          view.update(sim, [], frame());
          const column = samples.indexOf(i);
          if (column < 0) continue;
          side.position.set(-3.2, 1.15, z);
          side.lookAt(0, 0.92, z);
          await new Promise(requestAnimationFrame);
          renderer.render(scene, side);
          strip.drawImage(renderer.domElement as HTMLCanvasElement, column * 320, 0);
        }
      });
      await page.screenshot({ element: sheet, path: `${reviewShots}/${motion}.png` });
    } finally {
      renderer.setSize(320, 180, false);
      scene.background = background;
      scene.remove(light, grid);
      grid.dispose();
      light.dispose();
      sheet.remove();
    }
  },
);

test('live inventory controls the hand and armor even with an animation fallback', async () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const view = createActorsView(ctx, sim);
  await view.ready;
  try {
    const equipped = sim.world.get(Inventory)?.equipped;
    if (!equipped?.weapon) throw new Error('Expected starter weapon');
    const original = equipped.weapon;
    equipped.weapon = null;
    view.update(sim, [], frame());
    const body = view.group.getObjectByName('k04_body') as THREE.SkinnedMesh;
    const tris = (body.geometry.index?.count ?? 0) / 3;
    expect(view.group.getObjectByName('k04_handslotr')?.children.length).toBe(0);
    expect(view.debug().playerClip).toBe('Unarmed_Idle');
    const gear = view.group.getObjectByName('k04_loadout') as THREE.SkinnedMesh;
    expect(gear.skeleton).toBe(body.skeleton);
    // Body with maps, equipment without: the two materials GAME.md allows, under one ailment light.
    expect(gear.material).not.toBe(body.material);
    const glowOf = (m: THREE.Mesh) =>
      ((m.material as THREE.Material).userData as HeroMaterialUserData).ailmentStrength;
    expect(glowOf(gear)).toBe(glowOf(body));
    for (const slot of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
      equipped[slot] = null;
      view.update(sim, [], frame());
      const before = gear.geometry.drawRange.count;
      equipped[slot] = { ...original, kind: slot, weaponClass: null };
      view.update(sim, [], frame());
      expect(gear.geometry.drawRange.count).toBeGreaterThan(before);
    }
    expect(tris + gear.geometry.drawRange.count / 3).toBeLessThanOrEqual(15000);
    for (const weaponClass of ['baton', 'rifle', 'shotgun', 'halberd', 'proptool'] as const) {
      equipped.weapon = { ...original, weaponClass };
      view.update(sim, [], frame());
      expect(view.group.getObjectByName('k04_handslotr')?.children.map((c) => c.name)).toEqual([
        `weapon_${weaponClass}`,
      ]);
    }
    await render();
  } finally {
    view.dispose();
    destroySim(sim);
  }
});

test.skipIf(!reviewShots)(
  'field and turntable show the same three chassis with and without equipment',
  async () => {
    await page.viewport(1120, 1050);
    const sheet = document.createElement('canvas');
    sheet.width = 1080;
    sheet.height = 1008;
    const strip = sheet.getContext('2d');
    if (!strip) throw new Error('Missing capture canvas');
    document.body.append(sheet);
    const preview = buildPreviewRig();
    preview.setFigure(await loadHero('portrait'));
    const mounts = createWeaponMountRig(preview.handSocketR);
    mounts.syncWeapon('shotgun');
    const turntable = createPreviewScene(createRigOrbitState({ reducedMotion: true }), 360, 320).scene;
    turntable.add(preview.rigGroup);
    const lens = new THREE.PerspectiveCamera(36, 360 / 320, 0.1, 20);
    const key = new THREE.DirectionalLight(0xfff0da, 3.8);
    key.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight(0x89d7ff, 2);
    rim.position.set(-4, 3, -4);
    const old = scene.background;
    renderer.setSize(360, 320, false);
    scene.background = new THREE.Color(0x1b2531);
    scene.add(key, rim);
    try {
      await withView(async (view, sim, world) => {
        const p = spawnPlayer(world, 'shotgun');
        p.set(Player, { state: 'idle', speed: 0 });
        world.add(Inventory);
        const equipped = world.get(Inventory)?.equipped;
        if (!equipped) throw new Error('Missing equipment');
        const profiles = ['vanguard_breacher', 'arc_technician', 'optic_marksman'] as const;
        const labels = ['VANGUARD BREACHER', 'ARC TECHNICIAN', 'OPTIC MARKSMAN'];
        for (let i = 0; i < 60; i++) view.update(sim, [], frame());
        for (const [row, mode] of (['Bare chassis', 'Equipped', 'Character sheet'] as const).entries()) {
          if (row === 1) {
            equipped.weapon = makeItem(1, { weaponClass: 'shotgun' });
            for (const [i, kind] of (['head', 'chest', 'gloves', 'boots', 'lanyard'] as const).entries())
              equipped[kind] = makeItem(i + 2, { kind, weaponClass: null, tier: 3 });
          }
          for (let i = 0; i < 30; i++) view.update(sim, [], frame());
          for (const [col, chassisProfileId] of profiles.entries()) {
            setActiveChassisProfile(sim, chassisProfileId);
            view.update(sim, [], { ...frame(), dt: 0 });
            const body = view.group.getObjectByName('k04_body') as THREE.SkinnedMesh;
            const gear = view.group.getObjectByName('k04_loadout') as THREE.SkinnedMesh;
            expect(
              ((body.geometry.index?.count ?? 0) + gear.geometry.drawRange.count) / 3,
            ).toBeLessThanOrEqual(15000);
            preview.loadout.sync(chassisProfileId, equipped);
            lens.position.set(0.95, 2.24, 3.2);
            lens.lookAt(0, 0.88, 0);
            await new Promise(requestAnimationFrame);
            renderer.render(row === 2 ? turntable : scene, lens);
            const x = col * 360,
              y = 48 + row * 320;
            strip.drawImage(renderer.domElement as HTMLCanvasElement, x, y);
            strip.fillStyle = '#0c131d';
            strip.fillRect(x, 0, 360, 48);
            strip.textAlign = 'center';
            strip.fillStyle = '#b8e4ef';
            strip.font = 'bold 16px monospace';
            strip.fillText(labels[col] ?? '', x + 180, 30);
            strip.textAlign = 'left';
            strip.font = '13px monospace';
            strip.fillText(mode, x + 12, y + 300);
          }
        }
      });
      await page.screenshot({ element: sheet, path: `${reviewShots}/chassis.png` });
    } finally {
      mounts.dispose();
      preview.dispose();
      renderer.setSize(320, 180, false);
      scene.background = old;
      scene.remove(key, rim);
      key.dispose();
      rim.dispose();
      sheet.remove();
    }
  },
);

test('dodge motion keeps the hips over the simulated body in every direction', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world, 'rifle');
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      let x = 0,
        z = 0;
      const offsets = [];
      for (let i = -12; i < DODGE.steps + 8; i++) {
        const rolling = i >= 0 && i < DODGE.steps;
        const distance = rolling ? dodgeStepDistance(i, 1) : 0;
        p.set(PrevPosition, { x, z });
        const dx = Math.sin(angle) * distance,
          dz = Math.cos(angle) * distance;
        x += dx;
        z += dz;
        p.set(Position, { x, z });
        p.set(Player, {
          state: rolling ? 'dodge' : 'idle',
          stateSteps: rolling ? i : 0,
          speed: distance * 60,
        });
        p.set(Velocity, { x: dx * 60, z: dz * 60 });
        view.update(sim, i === 0 ? [{ type: 'dodge', x, z, angle }] : [], frame());
        if (i < 0) continue;
        const hips = at(view, 'k04_hips');
        offsets.push(Math.hypot(hips.x - x, hips.z - z));
      }

      expect.soft(Math.max(...offsets), String(angle)).toBeLessThan(PLAYER.radius);
    }
  });
});

// openspec: hero-movement-and-locomotion-feel, "Turning and accelerating apply damped rig lean".
test('pressure into a wall without displacement does not rock the player', async () => {
  await withView(async (view, sim, world) => {
    const p = spawnPlayer(world);
    p.set(Player, { state: 'idle', speed: 0 });
    for (let i = 0; i < 15; i++) {
      p.set(Velocity, { x: i % 2 ? 7 : -7, z: 3 });
      view.update(sim, [], frame());
      const lean = must(must(view.group.getObjectByName('k04_body')).parent?.parent).rotation;
      expect(Math.hypot(lean.x, lean.z)).toBeLessThan(1e-6);
    }
  });
});

test('K-04 leans into a turn and into acceleration, not with reduced motion, and the state stays untouched', async () => {
  const leaned = async (reducedMotion: boolean) => {
    ctx.reducedMotion = reducedMotion;
    let most = { pitch: 0, roll: 0 };
    await withView(async (view, sim, world) => {
      const p = spawnPlayer(world);
      const drive = (yaw: number, speed: number) => {
        p.set(Player, { state: 'move', speed });
        const start = must(p.get(Position));
        p.set(PrevPosition, { x: start.x, z: start.z });
        p.set(Position, {
          x: start.x + (Math.sin(yaw) * speed) / 60,
          z: start.z + (Math.cos(yaw) * speed) / 60,
        });
        p.set(Velocity, { x: Math.sin(yaw) * speed, z: Math.cos(yaw) * speed });
        p.set(Facing, { angle: yaw, prev: yaw });
        const before = JSON.stringify([p.get(Player), p.get(Velocity), p.get(Facing), p.get(Position)]);
        view.update(sim, [], frame());
        expect(JSON.stringify([p.get(Player), p.get(Velocity), p.get(Facing), p.get(Position)])).toBe(before);
        const { x, z } = must(must(view.group.getObjectByName('k04_body')).parent?.parent).rotation;
        most = {
          pitch: Math.abs(x) > Math.abs(most.pitch) ? x : most.pitch,
          roll: Math.abs(z) > Math.abs(most.roll) ? z : most.roll,
        };
      };
      for (let i = 0; i < 5; i++) drive(0, 0);
      for (let i = 0; i < 10; i++) drive(0, 7.8);
      for (let i = 1; i <= 10; i++) drive(i * 0.15, 7.8);
    });
    return most;
  };
  try {
    const on = await leaned(false);
    expect(on.pitch).toBeGreaterThan(0.02);
    expect(on.roll).toBeLessThan(-0.01);
    expect(await leaned(true)).toEqual({ pitch: 0, roll: 0 });
  } finally {
    ctx.reducedMotion = false;
  }
});

// openspec: species-speed-and-size, "Drawn at the scale of the registry".
test('a species is drawn at its registry scale, as an elite and as a corpse too', async () => {
  await withView(async (view, sim, world) => {
    spawnPlayer(world);
    // The size of the helmet in the picture: a pose turns and moves it, only the scale of the figure sizes it.
    const height = () => {
      const body = must(view.group.getObjectByName('figures_chassis')).userData.batch as JointedBatch;
      const m = must(body.matrices('helm')[0]).elements;
      return Math.hypot(m[4], m[5], m[6]);
    };
    const plain = spawnEnemy(world, 'runner', 3, 0);
    view.update(sim, [], frame());
    const usual = height();
    plain.destroy();
    view.update(sim, [], frame());

    const e = spawnEnemy(world, 'runner', 3, 0);
    e.add(Body({ radius: 0.35 }));
    setSpecies(sim as SimInternal, e, 'Noir_mite');
    view.update(sim, [], frame());
    const { size } = speciesBody(speciesById('Noir_mite'));
    expect(height()).toBeCloseTo(usual * size, 6);

    e.set(Enemy, { elite: true });
    view.update(sim, [], frame());
    expect(height()).toBeCloseTo(usual * size * ELITE_SIZE, 6);

    e.remove(Enemy);
    e.add(Corpse({ kind: 'runner', steps: 200 }));
    view.update(sim, [], frame());
    expect(height()).toBeCloseTo(usual * size * ELITE_SIZE, 6);
  });
});
