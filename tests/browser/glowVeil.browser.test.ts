/**
 * The glow belongs to lamps: a small dark thing on a wide bright floor stays dark, and a lamp still
 * has its halo. Measured in the finished picture of the post stack.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { glowsLikeALamp } from '../../src/engine/glow';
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

/** A sign of moderate brightness, as in Outpost I, on a dark wall. */
async function sign(marked: boolean, over?: (scene: THREE.Scene) => void) {
  const scene = new THREE.Scene();
  box(scene, W * 2, H * 2, 0.002);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardNodeMaterial());
  m.material.color.setRGB(0, 0, 0);
  m.material.emissive.setRGB(0.4, 1.8, 2);
  if (marked) glowsLikeALamp(m.material);
  m.position.z = 1;
  scene.add(m);
  over?.(scene);
  const at = await shoot(scene);
  return { halo: contrast(at(38, 0), at(280, 150)), at };
}

test('a sign of moderate brightness glows only when it is marked as a lamp', async () => {
  const plain = await sign(false);
  const lamp = await sign(true);
  expect(plain.halo).toBeLessThan(1.02);
  expect(lamp.halo).toBeGreaterThanOrEqual(1.15);
  // The mark is not light: the sign itself is no brighter than before, apart from its own glow.
  expect(lamp.at(0, 0) - plain.at(0, 0)).toBeLessThan(0.15);
});

test('a marked material glows where it shines, not where a lamp lights it', async () => {
  const scene = new THREE.Scene();
  const housing = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H * 2), new THREE.MeshStandardNodeMaterial());
  glowsLikeALamp(housing.material);
  scene.add(housing, new THREE.AmbientLight(0xffffff, 1.6 * Math.PI));
  box(scene, 200, 4, 0.002, 1);
  const at = await shoot(scene);
  expect(contrast(at(0, 60), at(0, 0))).toBeGreaterThanOrEqual(6);
});

test('sparks and light pools over a bright floor do not turn it into a lamp', async () => {
  const scene = new THREE.Scene();
  box(scene, W * 2, H * 2, 1.4);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H * 2), new THREE.MeshBasicNodeMaterial());
    m.material.color.setRGB(0.05, 0.05, 0.05);
    m.material.transparent = true;
    m.material.blending = THREE.AdditiveBlending;
    m.position.z = 0.5 + i * 0.01;
    scene.add(m);
  }
  box(scene, 200, 4, 0.002, 1);
  const at = await shoot(scene);
  expect(contrast(at(0, 60), at(0, 0))).toBeGreaterThanOrEqual(6);
});
