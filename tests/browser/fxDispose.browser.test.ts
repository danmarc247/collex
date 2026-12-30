import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { gameBus } from '../../src/engine/bus';
import { QUALITY } from '../../src/engine/quality';
import { createDropMaterial, createEnemyArsenalMaterial } from '../../src/game/view/actors/arsenal/material';
import { type ActorLookup, Fx } from '../../src/game/view/fx';
import { CameraBasis } from '../../src/game/view/fx/shared';
import type { SimEvent } from '../../src/sim/world/events';
import type { Sim } from '../../src/sim/world/sim';
import { Drop, Position, PrevPosition, Projectile, Velocity } from '../../src/sim/world/traits';

let renderer: THREE.WebGPURenderer;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let canvas: HTMLCanvasElement;

const look: ActorLookup = {
  position: () => false,
  kind: () => null,
  canStrike: () => false,
  player: { x: 0, z: 0, ok: false },
};

const events: SimEvent[] = [
  { type: 'propBreak', kind: 'telescreen#0', x: 0, z: 0 },
  { type: 'hit', target: 1, x: 0, z: 0, amount: 42, crit: true, player: false, killed: true },
  { type: 'hit', target: 1, x: 1, z: 0, amount: 7, crit: false, player: true, killed: false },
  { type: 'death', entity: 2, kind: 'understudy', x: 1, z: 0, elite: true },
  { type: 'death', entity: 3, kind: 'drone', x: -1, z: 0, elite: false },
  { type: 'explosion', x: 0, z: 2, radius: 2 },
  { type: 'static', x: 2, z: 2, radius: 2 },
  { type: 'dodge', x: 0, z: 0, angle: 0 },
  { type: 'shot', entity: 1, weapon: 'pistol', x: 0, z: 0, angle: 0 },
  { type: 'drop', entity: 4, x: 1, z: 1, tier: 4 } as unknown as SimEvent,
  { type: 'exitOpen', x: 3, z: 3 },
];

const world = createWorld();
for (const kind of ['zap', 'pellet', 'round', 'canister', 'slug'] as const)
  world.spawn(
    Projectile({ kind, ttl: 30 }),
    Position({ x: 0, z: 0 }),
    PrevPosition({ x: 0, z: 0 }),
    Velocity({ x: 1, z: 1 }),
  );
for (const tier of [0, 2, 4, 6] as const)
  world.spawn(
    Drop({ what: 'item', tier, age: 30 }),
    Position({ x: tier, z: 1 }),
    PrevPosition({ x: tier, z: 1 }),
  );
world.spawn(
  Drop({ what: 'scrip', amount: 5, age: 30 }),
  Position({ x: 2, z: 2 }),
  PrevPosition({ x: 2, z: 2 }),
);
const sim = { world, events: [] } as unknown as Sim;

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  camera.position.set(0, 3, 9);
  camera.lookAt(0, 1.5, 0);
});

afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

async function cycle(): Promise<void> {
  const propMaterial = createEnemyArsenalMaterial();
  const tinted: THREE.Material[] = [];
  const fx = new Fx(QUALITY.low, propMaterial, (t) => {
    const m = createDropMaterial(t);
    tinted.push(m);
    return m;
  });
  scene.add(fx.group);
  const cam = new CameraBasis();
  cam.update(camera);
  let sparks = 0;
  const offBurst = gameBus.on('combat:burst', (payload) => {
    sparks = Math.max(sparks, payload.count ?? 0);
  });
  try {
    fx.onEvents(events, 0, look);
    for (let i = 0; i < 4; i++) {
      fx.update(sim, 0, 0.1 + i * 0.05, 1 / 60, cam);
      await new Promise(requestAnimationFrame);
      renderer.render(scene, camera);
    }
  } finally {
    offBurst();
  }
  fx.dispose();
  expect(sparks).toBe(10);
  propMaterial.dispose();
  for (const m of tinted) m.dispose();
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
}

test('Fx.dispose returns renderer geometries and textures to the baseline, and repeated cycles do not grow', async () => {
  // The renderer itself creates one texture the first time a lit pass with a point light renders
  // (measured: a bare lit mesh plus PointLight, no Fx, goes 2 -> 3 and stays). That is renderer
  // state, not an Fx leak, so warm it up with a control scene before taking the baseline.
  const warmMesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardNodeMaterial());
  const warmLight = new THREE.PointLight(0xffffff, 1, 5);
  scene.add(warmMesh, warmLight);
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
  scene.remove(warmMesh, warmLight);
  warmMesh.geometry.dispose();
  (warmMesh.material as THREE.Material).dispose();
  warmLight.dispose();
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
  const base = { ...renderer.info.memory };
  for (let i = 0; i < 2; i++) {
    await cycle();
    expect(renderer.info.memory.textures, `textures after cycle ${i}`).toBe(base.textures);
    expect(renderer.info.memory.geometries, `geometries after cycle ${i}`).toBe(base.geometries);
  }
});
