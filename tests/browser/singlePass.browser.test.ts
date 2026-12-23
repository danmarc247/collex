/** Flat see-through effects (rain, dust, light pools, particles) cost one draw call and are seen from both sides. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createAdditiveMaterial } from '../../src/engine/materials/additive';
import { SpriteBatch } from '../../src/game/view/fx/sprites';

const SIZE = 64;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
});
afterAll(() => renderer.dispose());

const quad = (material: THREE.Material) => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
const sprites = (additive: boolean) => {
  const batch = new SpriteBatch(1, additive, 'test');
  const basis = {
    right: new THREE.Vector3(1, 0, 0),
    up: new THREE.Vector3(0, 1, 0),
    back: new THREE.Vector3(0, 0, 1),
  };
  batch.begin();
  batch.billboard(basis as Parameters<SpriteBatch['billboard']>[0], 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1);
  batch.end();
  return batch.mesh;
};

async function look(mesh: THREE.Mesh, from: number): Promise<{ draws: number; middle: number }> {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.add(mesh);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 10);
  camera.position.set(0, 0, from);
  camera.lookAt(0, 0, 0);
  const target = new THREE.RenderTarget(SIZE, SIZE);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const draws = renderer.info.render.drawCalls;
  const px = await renderer.readRenderTargetPixelsAsync(target, SIZE / 2, SIZE / 2, 1, 1);
  renderer.setRenderTarget(null);
  target.dispose();
  return { draws, middle: px[1] as number };
}

test.each([
  ['light', () => quad(createAdditiveMaterial('test'))],
  ['glowing particles', () => sprites(true)],
  ['dark particles', () => sprites(false)],
] as const)('%s', async (_name, make) => {
  const mesh = make();
  const empty = await look(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicNodeMaterial()), 2);
  for (const from of [2, -2]) {
    const seen = await look(mesh, from);
    expect(seen.middle, `seen from ${from}`).toBeGreaterThan(100);
    expect(seen.draws - empty.draws, `draw calls from ${from}`).toBe(1);
  }
});
