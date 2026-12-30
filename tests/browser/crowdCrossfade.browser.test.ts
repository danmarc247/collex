/** Sixty enemies span the detail band while the camera holds a stable view of the crowd. */
import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { type ActorsView, createActorsView } from '../../src/game/view/actors';
import { CROWD_DETAIL_BAND } from '../../src/game/view/detail/crowdDetail';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import type { EnemyKind } from '../../src/shared/worldVocab';
import type { Sim } from '../../src/sim/world/sim';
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
} from '../../src/sim/world/traits';

const KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const satisfies readonly EnemyKind[];
let renderer: THREE.WebGPURenderer;

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  renderer.setSize(320, 180, false);
  renderer.shadowMap.enabled = true;
  await renderer.init();
  renderer.info.autoReset = false;
});
afterAll(() => renderer.dispose());

interface Crowd {
  view: ActorsView;
  camera: THREE.PerspectiveCamera;
  update(steps?: number): void;
  setDetail(progress: number): void;
  /** Draws one frame and returns what the enemies cost in it, their shadows included. */
  cost(): Promise<{ draws: number; triangles: number }>;
}

/** Sixty enemies of five kinds on screen; the distance focus is independent of the test camera. */
async function crowd(tier: 'mid' | 'high' | 'ultra', run: (c: Crowd) => Promise<void>): Promise<void> {
  const world = createWorld();
  world.add(Run);
  const level = {
    v: 1,
    theme: 'foundry',
    seed: 7,
    depth: 0,
    w: 32,
    h: 32,
    tilesetId: 'corroded_noir',
    start: { x: 0, z: 0 },
    exit: { x: 0, z: 0 },
    ...Object.fromEntries(
      ['tiles', 'surface', 'rooms', 'links', 'props', 'lights', 'spawns', 'stations'].map((k) => [k, []]),
    ),
  } as unknown as Sim['level'];
  const nav = { w: 0, h: 0, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 };
  const sim = { world, level, nav, events: [] } as unknown as Sim;
  const at = (x: number, z: number) => [Position({ x, z }), PrevPosition({ x, z })] as const;
  world.spawn(IsPlayer, ...at(0, 0), Facing, Velocity, Player({ state: 'idle' }), Health);
  for (let i = 0; i < 60; i++) {
    const angle = i * 2.399963229728653;
    const x = Math.cos(angle) * 1.8;
    const z = Math.sin(angle) * 1.8;
    world.spawn(
      Enemy({ kind: KINDS[i % 5] as EnemyKind, state: 'chase', awake: true, speed: 2 }),
      ...at(x, z),
      Facing({ angle: Math.PI, prev: Math.PI }),
      Velocity,
      Health,
    );
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  camera.position.set(0, 17, 15);
  camera.lookAt(0, 0, -5);
  camera.updateMatrixWorld(true);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(10, 30, 10);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 80 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardNodeMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ctx: ViewContext = {
    renderer,
    scene,
    camera,
    quality: QUALITY[tier],
    testMode: true,
    reducedMotion: false,
  };
  const view = createActorsView(ctx, sim);
  await view.prepare(sim);
  let tick = 0;
  const update = (steps = 1) => {
    for (let i = 0; i < steps; i++) {
      tick++;
      const frame: FrameInfo = {
        tick,
        alpha: 1,
        time: tick / 60,
        dt: 1 / 60,
        focus: { x: (CROWD_DETAIL_BAND.start + CROWD_DETAIL_BAND.end) / 2, z: 0 },
        azimuth: 0,
      };
      view.update(sim, [], frame);
    }
  };
  const draw = async () => {
    await new Promise(requestAnimationFrame);
    renderer.info.reset();
    renderer.render(scene, camera);
    return { draws: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles };
  };
  try {
    update();
    await run({
      view,
      camera,
      update,
      setDetail(progress) {
        view.group.traverse((o) => {
          const batch = o.userData.batch as { count?: number; tableTexture?: THREE.DataTexture } | undefined;
          const texture = batch?.tableTexture;
          if (!texture) return;
          const image = texture.image as { data: Float32Array; width: number };
          for (let row = 0; row < (batch.count ?? 0); row++) {
            image.data[(row * image.width + image.width - 1) * 4] = progress;
          }
          texture.needsUpdate = true;
        });
      },
      async cost() {
        const all = await draw();
        const hidden: THREE.Object3D[] = [];
        view.group.traverse((o) => {
          if (o.name.startsWith('figures_') && o.visible) hidden.push(o);
        });
        for (const o of hidden) o.visible = false;
        const rest = await draw();
        for (const o of hidden) o.visible = true;
        return { draws: all.draws - rest.draws, triangles: all.triangles - rest.triangles };
      },
    });
  } finally {
    view.dispose();
    world.destroy();
    floor.geometry.dispose();
    floor.material.dispose();
    sun.dispose();
  }
}

// Scenario: Crowd in the band
test.each(['mid', 'high', 'ultra'] as const)(
  '%s keeps 60 bodies within the draw-call and triangle budgets',
  async (tier) => {
    await crowd(tier, async (c) => {
      c.update(30);
      const actual = await c.cost();
      const programs = renderer.info.memory.programs;
      expect(programs).toBeGreaterThan(0);
      const detailCounts = { full: 0, crowd: 0 };
      const progress: number[] = [];
      c.view.group.traverse((o) => {
        const batch = o.userData.batch as { count: number; tableTexture?: THREE.DataTexture } | undefined;
        const far = o.children.find((child) => child.name === `${o.name}_far`) as THREE.Mesh | undefined;
        if (!batch?.tableTexture || !far) return;
        const geometry = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry;
        const of = (g: THREE.BufferGeometry, level: 0 | 1) => {
          const index = g.getIndex() as THREE.BufferAttribute;
          for (let i = 0; i < index.count; i++)
            expect(g.getAttribute('aDetail').getX(index.getX(i))).toBe(level);
          return index.count / 3;
        };
        detailCounts.full += of(geometry, 0) * batch.count;
        detailCounts.crowd += of(far.geometry, 1) * batch.count;
        const image = batch.tableTexture.image as { data: Float32Array; width: number };
        const own: number[] = [];
        for (let row = 0; row < batch.count; row++) {
          own.push(image.data[(row * image.width + image.width - 1) * 4] as number);
        }
        progress.push(...own);
        // The full version is drawn up to the last figure that shows any of it, and no further.
        expect(geometry.instanceCount).toBe(Math.max(1, own.findLastIndex((value) => value < 1) + 1));
        expect(far.visible).toBe(own.some((value) => value > 0));
        expect((far.geometry as THREE.InstancedBufferGeometry).instanceCount).toBe(Math.max(1, batch.count));
      });
      expect(c.view.debug().enemies + c.view.debug().drones).toBe(60);
      c.setDetail(0);
      const fullOnly = await c.cost();
      c.setDetail(1);
      const crowdOnly = await c.cost();
      expect(actual.draws).toBeLessThanOrEqual(fullOnly.draws);
      expect(actual.draws).toBeLessThanOrEqual(crowdOnly.draws);
      expect(fullOnly.draws).toBe(crowdOnly.draws);
      expect(renderer.info.memory.programs).toBe(programs);
      expect(detailCounts.crowd).toBeGreaterThan(0);
      expect(detailCounts.crowd / detailCounts.full).toBeLessThanOrEqual(0.1);
      expect(progress.some((value) => value > 0 && value < 1)).toBe(true);
      expect(new Set(progress.filter((value) => value > 0 && value < 1)).size).toBeGreaterThan(1);
    });
  },
);
