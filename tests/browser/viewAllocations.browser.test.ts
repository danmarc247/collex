import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createHudSync } from '../../src/game/hudSync';
import { createActorsView } from '../../src/game/view/actors';
import { WeaponLibrary } from '../../src/game/view/actors/weapons';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import { step } from '../../src/sim/step';
import { inventory } from '../../src/sim/systems/internal';
import { spawnDrops } from '../../src/sim/systems/loot';
import { noActions } from '../../src/sim/world/actions';
import { Enemy } from '../../src/sim/world/traits';

// Count constructors imported by game modules. Three's own internals are outside this boundary.
const counts = vi.hoisted(() => ({ Vector2: 0, Vector3: 0, Matrix4: 0, Quaternion: 0, Color: 0 }));
vi.mock('three/webgpu', async (original) => {
  const three = await original<typeof import('three/webgpu')>();
  const result = { ...three };
  for (const name of Object.keys(counts) as (keyof typeof counts)[]) {
    Object.assign(result, {
      [name]: new Proxy(three[name], {
        construct(target, args, ctor) {
          counts[name]++;
          return Reflect.construct(target, args, ctor);
        },
      }),
    });
  }
  return result;
});

test('mounting a cached weapon reuses decomposition scratch space', () => {
  const material = new THREE.MeshBasicNodeMaterial();
  const weapons = new WeaponLibrary(material);
  try {
    const slot = new THREE.Group();
    slot.scale.setScalar(2);
    weapons.geometry('enemy:runner');
    const before = { ...counts };
    expect(weapons.attachNode('enemy:runner', slot)?.scale.x).toBe(0.5);
    expect(counts).toEqual(before);
  } finally {
    weapons.dispose();
    material.dispose();
  }
});

test('60 steady actor and HUD updates reuse output arrays and Three math objects', async () => {
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  const sim = createSim({ scene: 'tenement', seed: 7, skipPrologue: true }) as SimInternal;
  const rig = createCameraRig(16 / 9, { testMode: true });
  const focus = sim.level.start;
  rig.snap(focus.x, focus.z);
  const input = noActions();
  input.commands.push({ type: 'spawn_enemy', kind: 'runner', count: 2, radius: 2 });
  step(sim, input);
  const target = sim.world.queryFirst(Enemy);
  if (!target) throw new Error('enemy missing');
  const item = generateItem(sim.rng.loot, inventory(sim.world), { tier: 3, level: 1, kind: 'boots' });
  spawnDrops(sim, focus.x, focus.z, [{ what: 'item', tier: 3, amount: 1, item }]);
  const hud = createHudSync(new THREE.Vector3());
  const actors = createActorsView(
    {
      renderer,
      scene: new THREE.Scene(),
      camera: rig.camera,
      quality: QUALITY.mid,
      testMode: true,
      reducedMotion: false,
    },
    sim,
  );
  try {
    await actors.ready;
    await actors.prepare(sim);
    const frame = { focus, time: 0, dt: 1 / 120, alpha: 1, tick: 1, azimuth: rig.azimuth };
    const vp = { w: 640, h: 360 };
    const hit = {
      type: 'hit',
      target,
      x: focus.x,
      z: focus.z,
      amount: 12,
      crit: true,
      player: false,
      killed: false,
    } as const;
    actors.update(sim, [hit], frame);
    hud.build(sim, [hit], rig, focus, vp, frame.dt);
    const floats = actors.floats();
    const loot = actors.loot();
    expect(floats).toHaveLength(1);
    expect(loot).toHaveLength(1);
    expect(counts.Vector3).toBeGreaterThan(1);
    const before = { ...counts };
    const clones = [
      vi.spyOn(THREE.Vector3.prototype, 'clone'),
      vi.spyOn(THREE.Quaternion.prototype, 'clone'),
      vi.spyOn(THREE.Matrix4.prototype, 'clone'),
      vi.spyOn(THREE.Color.prototype, 'clone'),
    ];
    for (let i = 1; i <= 60; i++) {
      frame.time = i / 120;
      actors.update(sim, [], frame);
      hud.build(sim, [], rig, focus, vp, frame.dt);
      expect(actors.floats()).toBe(floats);
      expect(actors.loot()).toBe(loot);
    }
    expect(floats).toHaveLength(1);
    expect(loot).toHaveLength(1);
    expect(counts).toEqual(before);
    for (const clone of clones) expect(clone).not.toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
    actors.dispose();
    rig.dispose();
    destroySim(sim);
    renderer.dispose();
  }
});
