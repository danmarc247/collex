/** What the black sphere of the white Sector mirrors, on a real renderer. */
import { float, normalView } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest';
import { hallMirror } from '../../src/game/view/actors/hallMirror';
import { setWhiteFloor } from '../../src/game/view/actors/hitTone';

const SIZE = 48;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
});
afterAll(() => renderer.dispose());
afterEach(() => setWhiteFloor(false));

/** Light of a ball seen from above and in front, as in play: every pixel on it. */
async function ball(rough: number): Promise<number[]> {
  const material = new THREE.MeshBasicNodeMaterial();
  material.colorNode = hallMirror(normalView as unknown as THREE.Node<'vec3'>, float(rough));
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32), material);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0, 0, 0);
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-0.4, 0.4, 0.4, -0.4, 0.1, 30);
  camera.position.set(0, 9, 9);
  camera.lookAt(0, 0, 0);
  const target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType });
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const pixels = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE)) as Float32Array;
  renderer.setRenderTarget(null);
  target.dispose();
  mesh.geometry.dispose();
  material.dispose();
  const on = (i: number) =>
    Math.hypot((i % SIZE) + 0.5 - SIZE / 2, Math.floor(i / SIZE) + 0.5 - SIZE / 2) < 23;
  return Array.from({ length: SIZE * SIZE }, (_, i) => i)
    .filter(on)
    .map((i) => pixels[i * 4 + 1] as number);
}

// Scenario: On a white floor
test('a polished black ball stays mostly black and shows a bright hall, below the bloom', async () => {
  setWhiteFloor(true);
  const seen = await ball(0.08);
  expect(seen.filter((v) => v < 1 / 6).length / seen.length).toBeGreaterThan(0.5);
  expect(Math.max(...seen)).toBeGreaterThan(0.2);
  expect(Math.max(...seen)).toBeLessThan(0.8);
});

test('matt paint and dark floors show nothing of it', async () => {
  expect(Math.max(...(await ball(0.08)))).toBe(0);
  setWhiteFloor(true);
  expect(Math.max(...(await ball(0.5)))).toBe(0);
});
