import { float, normalView, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest';
import { createHeroStudio, type HeroStudio, studioStreak } from '../../src/game/view/actors/heroStudio';
import { setWhiteFloor } from '../../src/game/view/actors/hitTone';
import { LAMP_BAR, type Lamp, lampBars, lampStreak, setLampBars } from '../../src/game/view/lampBars';

const SIZE = 48;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
});
afterAll(() => renderer.dispose());
afterEach(() => {
  setWhiteFloor(false);
  light();
});

const lamp = (x: number, z: number, intensity = 5): Lamp => ({ x, y: 2.4, z, intensity, color: 0xffffff });
const light = (...lamps: Lamp[]) => setLampBars(lamps, [], 0, 0);

/** A ball at (x, 1, 0), seen from above and in front as in play. Light, or the shade of the paint. */
async function ball(x: number, rough: number, part: 'light' | 'shade' = 'light', studio?: HeroStudio) {
  const material = new THREE.MeshBasicNodeMaterial();
  const normal = normalView as unknown as THREE.Node<'vec3'>;
  const streak = studio
    ? { light: studioStreak(studio, normal, float(rough)), shade: float(1) }
    : lampStreak(normal, float(rough), vec3(1));
  material.colorNode = part === 'light' ? streak.light : streak.shade;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32), material);
  mesh.position.set(x, 1, 0);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(part === 'light' ? 0 : 0xffffff);
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-0.4, 0.4, 0.4, -0.4, 0.1, 30);
  camera.position.set(x, 9, 9);
  camera.lookAt(x, 1, 0);
  const target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType });
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const pixels = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE)) as Float32Array;
  renderer.setRenderTarget(null);
  target.dispose();
  mesh.geometry.dispose();
  material.dispose();
  const all = Array.from({ length: SIZE * SIZE }, (_, i) => pixels[i * 4] as number);
  const sum = all.reduce((a, b) => a + b, 0);
  return {
    most: Math.max(...all),
    least: Math.min(...all),
    lit: all.filter((v) => v > 0.2).length / all.length,
    middle: all.reduce((a, v, i) => a + v * (i % SIZE), 0) / Math.max(sum, 1e-6),
  };
}

// Scenario: A lamp draws one streak on a polished part
test('polished parts mirror a lamp as a narrow streak, matt ones do not', async () => {
  light(lamp(1.5, 3));
  const polished = await ball(0, 0.14);
  expect(polished.most).toBeGreaterThan(0.6);
  expect(polished.most).toBeLessThanOrEqual(LAMP_BAR.most + 1e-3);
  expect(polished.lit).toBeGreaterThan(0.004);
  expect(polished.lit).toBeLessThan(0.15);
  expect((await ball(0, 0.6)).most).toBe(0);
});

// Scenario: The streak travels
test('the streak moves across the part while the figure passes the lamp', async () => {
  light(lamp(0, 3));
  const [before, beside, after] = [await ball(-2, 0.14), await ball(0, 0.14), await ball(2, 0.14)];
  expect(before.middle - beside.middle).toBeGreaterThan(3);
  expect(beside.middle - after.middle).toBeGreaterThan(3);
});

// Scenario: Lamps on a white floor
test('on a white floor a lamp is a soft dark bar, never light', async () => {
  light(lamp(1.5, 3));
  setWhiteFloor(true);
  expect((await ball(0, 0.14)).most).toBe(0);
  const { least } = await ball(0, 0.14, 'shade');
  expect(least).toBeLessThan(0.95);
  expect(least).toBeGreaterThanOrEqual(1 - LAMP_BAR.onWhite - 1e-3);
});

test('lamps that are out, far away or gone leave no streak', () => {
  light(lamp(0, 0), lamp(1, 1, 0), lamp(30, 0));
  expect(lampBars().filter((bar) => bar.z > 0)).toHaveLength(1);
  light();
  expect(lampBars().every((bar) => bar.z === 0)).toBe(true);
});

test('of many lamps the nearest count, and one that leaves is dark before another takes its place', () => {
  const row = Array.from({ length: 14 }, (_, i) => lamp(i * 1.3 - 9, 2));
  let last = new Map<number, number>();
  for (let x = -6; x < 6; x += 0.05) {
    setLampBars(row, [], x, 0);
    const now = new Map(lampBars().map((bar) => [bar.x, bar.z]));
    for (const at of new Set([...last.keys(), ...now.keys()]))
      if (last.size) expect(Math.abs((now.get(at) ?? 0) - (last.get(at) ?? 0))).toBeLessThan(0.12);
    last = now;
  }
});

// Scenario: The streak travels while the figure turns
test('the bar of the character screen draws one narrow streak that moves with it', async () => {
  const studio = createHeroStudio();
  const at = async (side: number, rough = 0.14) => {
    studio.bar.value.set(Math.sin(side), Math.cos(side));
    return ball(0, rough, 'light', studio);
  };
  const [left, right] = [await at(-1.2), await at(1.2)];
  for (const seen of [left, right]) {
    expect(seen.most).toBeGreaterThan(0.6);
    expect(seen.most).toBeLessThan(0.94);
    expect(seen.lit).toBeLessThan(0.15);
  }
  expect(right.middle - left.middle).toBeGreaterThan(8);
  expect((await at(0.4, 0.6)).most).toBe(0);
});
