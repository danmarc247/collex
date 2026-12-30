import { uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { arriving, crossfadeMask, leaving, shows } from '../../src/game/view/detail/crossfade';

const SIDE = 64;
let renderer: THREE.WebGPURenderer;

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
});
afterAll(() => renderer.dispose());

/** Draws both levels of a surface on top of each other and counts how often each pixel is drawn. */
async function layers(p: number, only?: 'new'): Promise<Uint8Array> {
  const target = new THREE.RenderTarget(SIDE, SIDE);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const made = (only ? [arriving(p)] : [arriving(p), leaving(p)]).map((state) => {
    const material = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false });
    material.blending = THREE.AdditiveBlending;
    material.transparent = true;
    material.colorNode = vec3(64 / 255, 0, 0);
    material.maskNode = crossfadeMask(uniform(state) as unknown as THREE.Node<'float'>);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(mesh);
    return mesh;
  });
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const pixels = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIDE, SIDE)) as Uint8Array;
  renderer.setRenderTarget(null);
  for (const m of made) {
    m.geometry.dispose();
    m.material.dispose();
  }
  target.dispose();
  return pixels.slice();
}

// Scenario: Standing in the band
test.each([0, 0.1, 0.25, 0.5, 0.75, 0.9, 1])(
  'at %s of the band the card draws each pixel once',
  async (p) => {
    const first = await layers(p);
    const counts = new Set<number>();
    for (let i = 0; i < first.length; i += 4) counts.add(Math.round((first[i] as number) / 64));
    expect([...counts]).toEqual([1]);
    expect(await layers(p), 'the pattern stands still').toEqual(first);
  },
);

test('the card and the plain numbers draw the same pixels', async () => {
  const target = await layers(0.5, 'new');
  let same = 0;
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const at = (y * SIDE + x) * 4;
      // Rows are read from the bottom, the pattern counts from the top.
      const plain = shows(arriving(0.5), x + 0.5, SIDE - 1 - y + 0.5);
      if ((target[at] as number) > 0 === plain) same++;
    }
  expect(same / SIDE ** 2).toBeGreaterThan(0.99);
});
