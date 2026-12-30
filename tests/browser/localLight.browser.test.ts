/** A figure takes on the colour of the neon beside it, from light baked once when the Zone loads. */
import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { zoneLights } from '../../src/game/view/level/harmony/zoneLights';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';
import { createLocalLight, NO_LOCAL_LIGHT } from '../../src/game/view/level/lights/localLight';
import { hexWorldBounds } from '../../src/sim/core';
import { buildLevel, type Level, Tile } from '../../src/sim/level';

const SIZE = 128;
let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  renderer.setSize(SIZE, SIZE, false);
  document.body.appendChild(renderer.domElement);
  await renderer.init();
});
afterAll(() => {
  renderer.domElement.remove();
  renderer.dispose();
});

const PALETTE = ZONE_PALETTES.corroded_noir;
/** An open hall with a tube (hue `light`) on the left and a sign (hue `accent`) on the right. */
function hall(): Level {
  const [w, h] = [40, 24];
  const { worldW, worldH } = hexWorldBounds(w, h);
  const lamp = (kind: string, x: number) => ({
    kind,
    x,
    y: 1.2,
    z: worldH / 2,
    color: 0xffffff,
    intensity: 1,
    radius: 7,
  });
  const level = {
    w,
    h,
    tiles: new Uint8Array(w * h).fill(Tile.FLOOR),
    lights: [lamp('tube', worldW * 0.25), lamp('sign', worldW * 0.75)],
  };
  return zoneLights(level as unknown as Level, PALETTE);
}

/** Mean colour of the half of a grey ball that faces the lamp, seen from the front. */
async function ball(at: 0 | 1, flagged = false): Promise<THREE.Color> {
  const level = hall();
  const lamp = level.lights[at];
  if (!lamp) throw new Error('no lamp');
  const scene = new THREE.Scene();
  const local = createLocalLight(level, 1);
  scene.add(local.mesh);
  const material = new THREE.MeshStandardNodeMaterial({ color: 0x808080, roughness: 1 });
  if (flagged) material.userData[NO_LOCAL_LIGHT] = true;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16), material);
  mesh.position.set(lamp.x + 1.5, 1, lamp.z);
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
  camera.position.set(lamp.x + 1.5, 1, lamp.z + 4);
  const target = new THREE.RenderTarget(SIZE, SIZE, { type: THREE.FloatType });
  renderer.setRenderTarget(target);
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  const px = (await renderer.readRenderTargetPixelsAsync(
    target,
    SIZE * 0.15,
    SIZE * 0.4,
    20,
    20,
  )) as Float32Array;
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i++) if (i % 4 < 3) sum[i % 4] = (sum[i % 4] ?? 0) + (px[i] ?? 0) / 400;
  target.dispose();
  local.dispose();
  return new THREE.Color(...(sum as [number, number, number]));
}
const hue = (c: THREE.Color) => c.getHSL({ h: 0, s: 0, l: 0 }).h;
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

// Scenario: Two hues in one Zone
test('the same figure leans towards the hue of the neon beside it, and to no other hue', async () => {
  const [left, right] = [await ball(0), await ball(1)];
  const [light, accent] = [new THREE.Color(PALETTE.light), new THREE.Color(PALETTE.accent)];
  expect(apart(hue(light), hue(accent))).toBeGreaterThan(0.05);
  expect(Math.max(left.r, left.g, left.b)).toBeGreaterThan(0.01);
  expect(apart(hue(left), hue(light))).toBeLessThan(0.02);
  expect(apart(hue(right), hue(accent))).toBeLessThan(0.02);
});

test('floors and walls of the Zone keep their own colour', async () => {
  const c = await ball(0, true);
  expect(Math.max(c.r, c.g, c.b)).toBe(0);
});

test('builds a Three.js r188 LightProbeGrid within the 33 ms hitch budget on a full Zone', () => {
  const level = zoneLights(buildLevel('tenement', 7, 1), PALETTE);
  const t0 = performance.now();
  const local = createLocalLight(level, 1);
  const elapsed = performance.now() - t0;
  expect(local.mesh).toBeInstanceOf(LightProbeGrid);
  expect(local.mesh.isLightProbeGrid).toBe(true);
  expect(elapsed).toBeLessThan(20);
  local.dispose();
});
