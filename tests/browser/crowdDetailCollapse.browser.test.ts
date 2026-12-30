/**
 * A figure holds its full and its crowd body in one geometry. The one that is not shown must cost no pixels: its
 * corners meet in one point. Here the mask that would throw its pixels away is taken off, so whatever is drawn shows.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createFinishes } from '../../src/game/view/actors/enemyMesh';
import { JointedBatch } from '../../src/game/view/actors/jointedBatch';

const SIZE = 64;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: true });
  renderer.setSize(SIZE, SIZE, false);
  await renderer.init();
});
afterAll(() => renderer.dispose());

/** Pixels that a figure covers. Its full body is a wide low box, its crowd body a narrow high one. */
async function covered(progress: number): Promise<number> {
  const batch = new JointedBatch(
    'test',
    [
      {
        key: 'body',
        geometry: new THREE.BoxGeometry(1.6, 0.4, 0.1),
        crowdGeometry: new THREE.BoxGeometry(0.2, 1.6, 0.1),
        finish: 'plate',
        copies: 1,
        castShadow: false,
      },
    ],
    createFinishes(),
    1,
  );
  batch.mesh.material.maskNode = null;
  // The contour hangs below the body and has a mask of its own.
  for (const line of batch.mesh.children) line.visible = false;
  batch.begin();
  batch.open(0, 0, false, null, progress);
  batch.place('body', new THREE.Matrix4(), new THREE.Color(0xffffff));
  batch.end();
  const scene = new THREE.Scene();
  scene.add(batch.mesh, new THREE.AmbientLight(0xffffff, 5));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 5;
  const target = new THREE.RenderTarget(SIZE, SIZE);
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, camera);
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE);
  renderer.setRenderTarget(null);
  target.dispose();
  batch.dispose();
  let n = 0;
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) n++;
  return n / (SIZE * SIZE);
}

const FULL = (1.6 * 0.4) / 4;
const CROWD = (0.2 * 1.6) / 4;

test('only the body that is shown is drawn', async () => {
  const [near, between, far] = [await covered(0), await covered(0.5), await covered(1)];
  expect(near).toBeCloseTo(FULL, 1);
  expect(far).toBeCloseTo(CROWD, 1);
  expect(Math.abs(near - FULL)).toBeLessThan(0.02);
  expect(Math.abs(far - CROWD)).toBeLessThan(0.02);
  // While it changes, both are there: more than either alone.
  expect(between).toBeGreaterThan(near + 0.03);
});
