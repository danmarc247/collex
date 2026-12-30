/**
 * Slow gradients in dark places show no bands. A ramp is drawn through the real post stack with and
 * without dithering, and the longest run of equal pixels is compared.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { applyLook, createPipeline, type PostQuality } from '../../src/engine/look';

const W = 640;
const H = 32;
let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;
/** One unit is one pixel. */
const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 10);
camera.position.set(0, 0, 5);

beforeAll(async () => {
  canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
});
afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

type Rgb = readonly [number, number, number];
/** A plane whose colour goes in linear light from the left colour to the right one. */
function ramp(left: Rgb, right: Rgb): THREE.Scene {
  const scene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(W, H);
  const corners = [left, right, left, right].flat();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(corners, 3));
  scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicNodeMaterial({ vertexColors: true })));
  return scene;
}

async function shoot(
  scene: THREE.Scene,
  quality: PostQuality,
  dithering: boolean,
): Promise<Uint8ClampedArray> {
  applyLook(renderer);
  if (!dithering) renderer.dithering = false;
  // No grade: the edge darkening would add a second gradient of its own.
  const pipeline = createPipeline(renderer, scene, camera, { ...quality, grade: false });
  for (let i = 0; i < 2; i++) {
    await new Promise(requestAnimationFrame);
    pipeline.render();
  }
  const copy = document.createElement('canvas');
  copy.width = W;
  copy.height = H;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(canvas, 0, 0);
  pipeline.dispose();
  return g.getImageData(0, 0, W, H).data;
}

/** Longest run of equal pixels along the ramp, over all rows. */
function longestRun(px: Uint8ClampedArray): number {
  let longest = 0;
  for (let y = 0; y < H; y++) {
    let run = 1;
    for (let x = 1; x < W; x++) {
      const i = (y * W + x) * 4;
      run = [0, 1, 2].every((k) => px[i + k] === px[i - 4 + k]) ? run + 1 : 1;
      longest = Math.max(longest, run);
    }
  }
  return longest;
}

const TIERS = [
  ['without edge smoothing (minimal, high, ultra)', { bloom: true }],
  ['with edge smoothing as last step (low, mid)', { bloom: true, fxaa: true }],
] as const satisfies readonly (readonly [string, PostQuality])[];
const RAMPS = [
  ['grey', [0.004, 0.004, 0.004], [0.012, 0.012, 0.012]],
  ['blue of a night Zone', [0.002, 0.004, 0.008], [0.004, 0.009, 0.02]],
] as const satisfies readonly (readonly [string, Rgb, Rgb])[];

// Scenario: Dark ramp
test.each(TIERS.flatMap(([tier, q]) => RAMPS.map(([name, l, r]) => [name, tier, q, l, r] as const)))(
  'a dark ramp in %s shows no bands %s',
  async (_name, _tier, quality, left, right) => {
    const banded = longestRun(await shoot(ramp(left, right), quality, false));
    const smooth = longestRun(await shoot(ramp(left, right), quality, true));
    console.info(`longest run ${banded} -> ${smooth}`);
    expect(banded).toBeGreaterThan(20);
    expect(smooth).toBeLessThanOrEqual(banded / 3);
  },
);

test.each(TIERS)('the pattern stands still and black stays black %s', async (_tier, quality) => {
  const scene = ramp([0.004, 0.004, 0.004], [0.012, 0.012, 0.012]);
  const off = await shoot(scene, quality, false);
  const on = await shoot(scene, quality, true);
  expect(on).toEqual(await shoot(scene, quality, true));
  // Dithering shifts 8-bit channels by at most 1 level (well inside the 0.05 golden tolerance), and composes with film grain.
  let maxDelta = 0;
  for (let i = 0; i < on.length; i++)
    if (i % 4 !== 3) maxDelta = Math.max(maxDelta, Math.abs((on[i] ?? 0) - (off[i] ?? 0)));
  expect(maxDelta).toBeLessThanOrEqual(2);
  const grained = longestRun(await shoot(scene, { ...quality, grain: true }, true));
  expect(grained).toBeLessThanOrEqual(longestRun(off) / 3);
  const black = await shoot(ramp([0, 0, 0], [0, 0, 0]), quality, true);
  expect(black.filter((v, i) => i % 4 !== 3 && v !== 0)).toHaveLength(0);
});
