import { createWorld, type World } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createActorsView } from '../../src/game/view/actors';
import { createEffectPreview } from '../../src/game/view/actors/effectPreview';
import { PLAYER_LIGHT_NAME } from '../../src/game/view/actors/playerGlow';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import type { Level } from '../../src/sim/level/schema';
import type { Sim } from '../../src/sim/world/sim';
import {
  Facing,
  Health,
  IsPlayer,
  Player,
  Position,
  PrevPosition,
  Run,
  Velocity,
} from '../../src/sim/world/traits';

/** Change debug-menu-vfx-catalog-and-triggers: previews run through the real effects of the figures. */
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
  ctx = { renderer, scene, camera, quality: QUALITY.mid, testMode: true, reducedMotion: false };
});

afterAll(() => {
  renderer.dispose();
});

test('glows, warnings, ghosts and a boss death play on the hero and leave the world alone', async () => {
  const world = createWorld();
  world.add(Run);
  const sim = fakeSim(world);
  const preview = createEffectPreview();
  const view = createActorsView({ ...ctx, effectPreview: preview }, sim);
  await view.ready;
  try {
    const hero = world.spawn(
      IsPlayer,
      Position({ x: 0, z: 0 }),
      PrevPosition({ x: 0, z: 0 }),
      Facing({ angle: 0, prev: 0 }),
      Velocity,
      Player({ state: 'idle', speed: 0, weaponClass: 'halberd' }),
      Health({ hp: 100, max: 100 }),
    );
    const run = (n: number) => {
      for (let i = 0; i < n; i++) view.update(sim, [], frame(0, 0));
    };
    run(2);
    const light = view.group.getObjectByName(PLAYER_LIGHT_NAME) as THREE.PointLight;
    const calm = light.color.getHex();
    for (const id of ['burn', 'poison', 'shock', 'low_hp'] as const) {
      preview.glow(id, true);
      run(1);
      expect(light.color.getHex(), id).not.toBe(calm);
      preview.glow(id, false);
      run(1);
    }
    expect(light.color.getHex()).toBe(calm);

    for (const pattern of ['halo_charge', 'cleave_sweep', 'piercing_lance', 'ground_fissure'] as const) {
      const group = view.group.getObjectByName(`boss-telegraph-${pattern}`) as THREE.Group;
      preview.warning(pattern, true, { x: 0, z: 0 });
      run(2);
      expect(group.visible, pattern).toBe(true);
      preview.warning(pattern, false);
      run(1);
      expect(group.visible, pattern).toBe(false);
    }

    preview.ghosts();
    run(20);
    expect(view.debug().afterimages).toBeGreaterThan(0);
    preview.play({ type: 'death', entity: -1, kind: 'understudy', x: 0, z: 0, elite: false });
    run(1);
    expect(view.debug().activeDeaths).toBe(1);
    await renderer.renderAsync(scene, camera);

    expect(hero.get(Health)).toMatchObject({ hp: 100, max: 100 });
    expect(hero.get(Player)?.state).toBe('idle');
  } finally {
    view.dispose();
    world.destroy();
  }
});
