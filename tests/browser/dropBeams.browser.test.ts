import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { createDropMaterial, createEnemyArsenalMaterial } from '../../src/game/view/actors/arsenal/material';
import { Fx } from '../../src/game/view/fx';
import { CameraBasis } from '../../src/game/view/fx/shared';
import type { Sim } from '../../src/sim/world/sim';
import { Drop, Position, PrevPosition } from '../../src/sim/world/traits';

const TIERS = [1, 2, 3, 4, 5, 6] as const;

let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 270;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
});

afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

/** Height and number of the beams of each drop, read from the mesh that is drawn. */
function beamsByDrop(fx: Fx): { height: number; count: number }[] {
  const mesh = fx.drops.group.children.find(
    (o) => (o as THREE.InstancedMesh).isInstancedMesh && !o.name.startsWith('drop_'),
  ) as THREE.InstancedMesh;
  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const rows = TIERS.map(() => ({ height: 0, count: 0 }));
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    m.decompose(at, new THREE.Quaternion(), size);
    const row = rows[Math.round(at.x / 3)];
    if (!row) throw new Error(`beam at ${at.x}`);
    row.height = Math.max(row.height, size.y);
    row.count++;
  }
  return rows;
}

test('WebGL 2 fallback renders escalating drop beams cleanly without mutating ECS state', async () => {
  const errors = vi.spyOn(console, 'error');
  const warnings = vi.spyOn(console, 'warn');
  const world = createWorld();
  for (const [i, tier] of TIERS.entries())
    world.spawn(
      Drop({ what: 'item', tier, age: 60 }),
      Position({ x: i * 3, z: 0 }),
      PrevPosition({ x: i * 3, z: 0 }),
    );
  const state = () => [...world.query(Drop, Position)].map((e) => ({ ...e.get(Drop), ...e.get(Position) }));
  const before = structuredClone(state());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  camera.position.set(7.5, 5, 20);
  camera.lookAt(7.5, 3, 0);
  const material = createEnemyArsenalMaterial();
  const fx = new Fx(QUALITY.low, material, (t) => createDropMaterial(t));
  scene.add(fx.group);
  const basis = new CameraBasis();
  basis.update(camera);
  for (let i = 0; i < 3; i++) {
    fx.update({ world, events: [] } as unknown as Sim, 0, 0.1 + i * 0.05, 1 / 60, basis);
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
  }

  const beams = beamsByDrop(fx);
  expect(beams.map((b) => b.count)).toEqual([0, 2, 2, 2, 2, 3]);
  for (let i = 1; i < beams.length; i++)
    expect(beams[i]?.height).toBeGreaterThan(beams[i - 1]?.height ?? Number.POSITIVE_INFINITY);
  expect(state()).toEqual(before);
  expect(errors.mock.calls).toEqual([]);
  expect(warnings.mock.calls.filter(([m]) => /shader|program|compil/i.test(String(m)))).toEqual([]);
  fx.dispose();
  material.dispose();
});
