/**
 * The glow belongs to lamps: a small dark thing on a wide bright floor stays dark, and a lamp still
 * has its halo. Measured in the finished picture of the post stack.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';

const W = 640;
const H = 360;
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
  applyLook(renderer);
});
afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

type Light = number | readonly [number, number, number];
function box(scene: THREE.Scene, w: number, h: number, light: Light, z = 0): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial());
  const [r, g, b] = typeof light === 'number' ? [light, light, light] : light;
  m.material.color.setRGB(r, g, b);
  m.position.z = z;
  scene.add(m);
}

/** Relative luminance, 0 to 1, at a place counted in pixels from the middle. */
async function shoot(scene: THREE.Scene): Promise<(x: number, y: number) => number> {
  const pipeline = createPipeline(renderer, scene, camera, { bloom: true });
  for (let i = 0; i < 2; i++) {
    await new Promise(requestAnimationFrame);
    pipeline.render();
  }
  const copy = document.createElement('canvas');
  copy.width = W;
  copy.height = H;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(canvas, 0, 0);
  const px = g.getImageData(0, 0, W, H).data;
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return (x, y) => {
    const i = (Math.round(H / 2 - y) * W + Math.round(W / 2 + x)) * 4;
    const at = (k: number) => lin((px[i + k] ?? 0) / 255);
    return 0.2126 * at(0) + 0.7152 * at(1) + 0.0722 * at(2);
  };
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

test.each([1.1, 1.6, 2.4])('a thin dark line on a wide floor of brightness %s stays dark', async (light) => {
  const scene = new THREE.Scene();
  box(scene, W * 2, H * 2, light);
  box(scene, 200, 4, 0.002, 1);
  const at = await shoot(scene);
  expect(contrast(at(0, 60), at(0, 0))).toBeGreaterThanOrEqual(6);
});

test.each([
  ['white', 8, 1.5],
  ['cyan', [1.6, 7.2, 8], 1.2],
  ['red', [8, 0.8, 0.8], 1.2],
] as const)('a %s lamp keeps its halo', async (_name, light, least) => {
  const scene = new THREE.Scene();
  box(scene, W * 2, H * 2, 0.002);
  box(scene, 24, 24, light, 1);
  const at = await shoot(scene);
  // Eight pixels outside the lamp, against a far corner of the picture.
  expect(contrast(at(20, 0), at(280, 150))).toBeGreaterThanOrEqual(least);
});
