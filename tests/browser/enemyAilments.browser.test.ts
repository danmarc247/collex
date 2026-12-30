/** Spec ailment-effects on WebGL 2: bodies, combos, slag mark, shader errors and draw calls. */
import type { Entity } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { applyLook } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createActorsView } from '../../src/game/view/actors';
import { ailmentTime } from '../../src/game/view/actors/ailmentSurface';
import { addChassisBatches } from '../../src/game/view/actors/enemyMesh';
import { FigureBatches, type FigurePart } from '../../src/game/view/actors/figureBatches';
import { createLevelView } from '../../src/game/view/level';
import type { ViewContext } from '../../src/game/view/types';
import { AILMENT_BIT, type EnemyAilmentId } from '../../src/shared/ailments';
import type { EnemyKind } from '../../src/shared/worldVocab';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import {
  applyEnemyAilmentBuildup,
  applyEnemyImpact,
  getVolatileSlagClouds,
  resetEnemyAilments,
} from '../../src/sim/systems/ailmentCombos';
import { spawnEnemy } from '../../src/sim/systems/combat';
import type { SimEvent } from '../../src/sim/world/events';
import { Health } from '../../src/sim/world/traits';

const W = 960;
const H = 540;
const IDS = ['burn', 'poison', 'shock', 'cryo'] as const;
let renderer: THREE.WebGPURenderer;
let target: THREE.RenderTarget;
const faults: unknown[] = [];

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: true });
  renderer.onError = (info) => faults.push(info);
  renderer.onDeviceLost = (info) => faults.push(info);
  renderer.setSize(W, H, false);
  await renderer.init();
  applyLook(renderer);
  target = new THREE.RenderTarget(W, H);
});
afterAll(() => {
  target.dispose();
  renderer.dispose();
});

async function shot(scene: THREE.Scene, camera: THREE.Camera): Promise<{ px: Uint8Array; draws: number }> {
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const draws = renderer.info.render.drawCalls;
  const px = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H)) as Uint8Array;
  renderer.setRenderTarget(null);
  return { px, draws };
}

/** Number of pixels that differ by more than `by` of 255 in the measure `of`. */
function changed(a: Uint8Array, b: Uint8Array, of: 'colour' | 'grey', by = 8): number {
  const at = (p: Uint8Array, i: number, c: number) => p[i + c] as number;
  const grey = (p: Uint8Array, i: number) => at(p, i, 0) * 0.21 + at(p, i, 1) * 0.72 + at(p, i, 2) * 0.07;
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d =
      of === 'grey'
        ? Math.abs(grey(a, i) - grey(b, i))
        : Math.max(...[0, 1, 2].map((c) => Math.abs(at(a, i, c) - at(b, i, c))));
    if (d > by) n++;
  }
  return n;
}

/** One plain figure close to the camera. */
function figureStage() {
  const batches = new FigureBatches();
  const { dispose: disposeChassis } = addChassisBatches(batches, 4);
  const node = new THREE.Object3D();
  node.updateMatrixWorld(true);
  const part = (key: string, y: number, x = 0): FigurePart => ({
    key,
    node,
    local: new THREE.Matrix4().makeTranslation(x, y, 0),
    color: new THREE.Color(0x2a303a),
  });
  const parts = [
    part('shin', 0.4, -0.12),
    part('shin', 0.4, 0.12),
    part('torso', 1.1),
    part('breast', 1.15),
    part('forearm', 1.05, -0.32),
    part('forearm', 1.05, 0.32),
    part('helm', 1.6),
  ];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x15181c);
  const sun = new THREE.DirectionalLight(0xffe0b8, 2);
  sun.position.set(2, 5, 4);
  scene.add(sun, new THREE.HemisphereLight(0x8899bb, 0x443322, 1), batches.group);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 20);
  camera.position.set(0, 1.4, 4.2);
  camera.lookAt(0, 0.95, 0);
  return {
    async draw(ailments: number, time = 0) {
      ailmentTime.value = time;
      batches.begin();
      batches.pushFigure(parts, 0, 0.3, 0, ailments);
      batches.end();
      return (await shot(scene, camera)).px;
    },
    dispose() {
      batches.dispose();
      disposeChassis();
      ailmentTime.value = 0;
    },
  };
}

test('the four ailments differ from a clean body and from each other, also in shades of grey', async () => {
  const stage = figureStage();
  try {
    const looks = [await stage.draw(0)];
    for (const id of IDS) looks.push(await stage.draw(AILMENT_BIT[id], 0.4));
    for (let a = 0; a < looks.length; a++)
      for (let b = a + 1; b < looks.length; b++) {
        const [one, two] = [looks[a] as Uint8Array, looks[b] as Uint8Array];
        const pair = `${IDS[a - 1] ?? 'clean'} and ${IDS[b - 1]}`;
        expect(changed(one, two, 'colour'), pair).toBeGreaterThan(400);
        expect(changed(one, two, 'grey'), `${pair} in grey`).toBeGreaterThan(300);
      }
  } finally {
    stage.dispose();
  }
});

test('burn, poison and shock move, cold lies still', async () => {
  const stage = figureStage();
  try {
    for (const id of IDS) {
      const moved = changed(
        await stage.draw(AILMENT_BIT[id], 1),
        await stage.draw(AILMENT_BIT[id], 1.3),
        'colour',
      );
      if (id === 'cryo') expect(moved).toBe(0);
      else expect(moved, id).toBeGreaterThan(100);
    }
  } finally {
    stage.dispose();
  }
});

interface Live {
  sim: SimInternal;
  ctx: ViewContext;
  enemy(kind: EnemyKind, x: number, z: number): Entity;
  /** Draws the present state at `time` seconds without a step of the simulation. */
  draw(time: number, events?: readonly SimEvent[]): Promise<{ px: Uint8Array; draws: number }>;
  fxDebug(): ReturnType<ReturnType<typeof createActorsView>['debug']>;
}

async function live(run: (l: Live) => Promise<void>): Promise<void> {
  const scene = new THREE.Scene();
  const rig = createCameraRig(W / H, { testMode: true });
  const ctx: ViewContext = {
    scene,
    renderer,
    quality: QUALITY.low,
    camera: rig.camera,
    testMode: true,
    reducedMotion: false,
  };
  const sim = createSim({ scene: 'reference', seed: 7 }) as SimInternal;
  sim.level.tilesetId = 'corroded_noir';
  const level = createLevelView(ctx, sim);
  const actors = createActorsView(ctx, sim);
  const focus = { x: 12, z: 12 };
  const errors = vi.spyOn(console, 'error');
  try {
    await Promise.all([level.ready, actors.ready, actors.prepareBoss(sim), actors.prepare(sim)]);
    rig.snap(focus.x, focus.z);
    let last = 0;
    await run({
      sim,
      ctx,
      enemy(kind, x, z) {
        const e = spawnEnemy(sim, kind, x, z, { pack: 5, elite: false, level: 1, awake: true, guard: false });
        e.set(Health, { hp: 1e6, max: 1e6 });
        return e;
      },
      async draw(time, events = []) {
        const frame = { focus, alpha: 1, time, tick: 60, dt: Math.max(0, time - last), azimuth: rig.azimuth };
        last = time;
        level.update(sim, events, frame);
        actors.update(sim, events, frame);
        await new Promise(requestAnimationFrame);
        return shot(scene, rig.camera);
      },
      fxDebug: () => actors.debug(),
    });
    expect(faults).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
  } finally {
    errors.mockRestore();
    actors.dispose();
    level.dispose();
    destroySim(sim);
    rig.dispose();
  }
}

const ail = (sim: SimInternal, e: Entity, id: EnemyAilmentId) =>
  applyEnemyAilmentBuildup(sim, e, id, 100, undefined, { allowCombo: false });

test('chassis, drone and boss carry each ailment, and a crowd of them costs no draw call', async () => {
  await live(async ({ sim, enemy, draw }) => {
    const bodies = {
      standin: enemy('standin', 9, 12),
      drone: enemy('drone', 12, 9),
      understudy: enemy('understudy', 15.5, 12),
    };
    for (let i = 0; i < 9; i++)
      enemy((['standin', 'runner', 'enforcer'] as const)[i % 3] ?? 'standin', 8 + i, 15);
    await draw(1);
    const clean = await draw(1);
    for (const [name, body] of Object.entries(bodies))
      for (const id of IDS) {
        ail(sim, body, id);
        const ailing = await draw(1);
        expect(changed(clean.px, ailing.px, 'colour'), `${id} on ${name}`).toBeGreaterThan(60);
        expect(ailing.draws, `${id} on ${name}`).toBe(clean.draws);
        resetEnemyAilments(sim);
      }
    for (const e of sim.world.query(Health)) if (e !== sim.player) for (const id of IDS) ail(sim, e, id);
    expect((await draw(1)).draws).toBe(clean.draws);
    resetEnemyAilments(sim);
    expect(changed(clean.px, (await draw(1)).px, 'colour')).toBe(0);
  });
});

test.each(['reducedMotion', 'reduceFlashing'] as const)(
  'with %s the patterns stand still',
  async (setting) => {
    await live(async ({ sim, ctx, enemy, draw }) => {
      ail(sim, enemy('standin', 9, 12), 'burn');
      await draw(1);
      expect(ailmentTime.value).toBe(1);
      Object.assign(ctx, { [setting]: true });
      await draw(2);
      expect(ailmentTime.value).toBe(0);
    });
  },
);

test('all five combos and the slag cloud are drawn', async () => {
  await live(async ({ sim, enemy, draw, fxDebug }) => {
    const pairs = [
      ['burn', 'shock'],
      ['poison', 'burn'],
      ['burn', 'cryo'],
      ['poison', 'shock'],
    ] as const;
    const hosts = [...pairs, ['cryo'] as const].map((_, i) => enemy('standin', 7 + i * 2.5, 13));
    await draw(1);
    const before = await draw(1);
    sim.events.length = 0;
    pairs.forEach(([first, second], i) => {
      applyEnemyAilmentBuildup(sim, hosts[i] as Entity, first, 100);
      applyEnemyAilmentBuildup(sim, hosts[i] as Entity, second, 100);
    });
    ail(sim, hosts[4] as Entity, 'cryo');
    applyEnemyImpact(sim, hosts[4] as Entity, 100);
    const combos = sim.events.flatMap((e) => (e.type === 'ailmentCombo' ? [e] : []));
    expect(new Set(combos.map((c) => c.combo)).size).toBe(5);
    await draw(1, combos);
    expect(fxDebug().trails).toBe(5);
    expect(fxDebug().particles).toBeGreaterThan(0);
    expect(changed(before.px, (await draw(1.15)).px, 'colour')).toBeGreaterThan(1000);

    // Long after the rings only the cloud is left. Without it the same picture has no mark.
    await draw(6);
    expect(getVolatileSlagClouds(sim)).toHaveLength(1);
    const marked = await draw(6);
    resetEnemyAilments(sim);
    const bare = await draw(6);
    expect(changed(marked.px, bare.px, 'colour')).toBeGreaterThan(800);
  });
});
