/** Live text on the terminals of the Outposts, drawn by a real browser. VITE_GRADE_WEBGPU=1 runs it on WebGPU. */
import * as THREE from 'three/webgpu';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import '../../src/game/hud/fonts.css';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';
import { createLiveScreens, type LiveScreens } from '../../src/game/view/level/liveScreens';
import { canDrawPage } from '../../src/game/view/level/liveScreens/support';
import { createLevelUniforms } from '../../src/game/view/level/uniforms';
import { createSim, type SimInternal } from '../../src/sim/create';
import { VendorStock } from '../../src/sim/world/traits';

const WEBGPU = import.meta.env.VITE_GRADE_WEBGPU === '1';
const W = 268;
const H = 184;
const palette = ZONE_PALETTES.projection_sanctuary;
let renderer: THREE.WebGPURenderer;
const target = new THREE.RenderTarget(W, H);
const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true }) as SimInternal;
const sign = sim.level.lights.find((l) => l.kind === 'sign' && l.rot === 0);
if (!sign) throw Error('Missing sign');
let part: LiveScreens | null = null;

beforeAll(async () => {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: !WEBGPU });
  await renderer.init();
  // WebGPU takes page content only once the canvas has been drawn to. In the game that is the title.
  renderer.render(new THREE.Scene(), new THREE.PerspectiveCamera());
});
afterEach(() => {
  part?.dispose();
  part = null;
});
afterAll(() => {
  target.dispose();
  renderer.dispose();
  renderer.domElement.remove();
});

const wait = (frames: number) =>
  new Promise<void>((done) => {
    const next = (n: number) => (n ? requestAnimationFrame(() => next(n - 1)) : done());
    next(frames);
  });

/** The sign as seen from straight ahead: brightness of its pixels, 0 to 1, from the top line down. */
async function shoot(shown: LiveScreens): Promise<Float32Array> {
  const scene = new THREE.Scene();
  if (shown.mesh) scene.add(shown.mesh);
  const camera = new THREE.OrthographicCamera(-0.67, 0.67, 0.46, -0.46, 0.1, 3);
  camera.position.set(sign?.x ?? 0, 2.34, (sign?.z ?? 0) + 1);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const px = await renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H);
  renderer.setRenderTarget(null);
  // A copy from WebGPU may pad its lines to 256 bytes.
  const line = px.length >= H * W * 4 + 256 ? Math.ceil((W * 4) / 256) * 256 : W * 4;
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (WEBGPU ? y : H - 1 - y) * line + x * 4;
      out[y * W + x] = Math.max(px[i] as number, px[i + 1] as number, px[i + 2] as number) / 255;
    }
  return out;
}

const share = (px: Float32Array, from: number, to: number) => {
  const part = px.subarray(Math.floor(from * H) * W, Math.floor(to * H) * W);
  return part.filter((v) => v > 0.35).length / part.length;
};
const make = () => createLiveScreens({ renderer, testMode: false }, sim, createLevelUniforms(), palette);

// Scenario: Browser without the feature
test('without the browser method there is no live text, no element in the page and no error', () => {
  const errors = vi.spyOn(console, 'error');
  const bare = { domElement: document.createElement('canvas'), backend: renderer.backend };
  Object.defineProperty(bare.domElement, 'requestPaint', { value: undefined });
  part = createLiveScreens({ renderer: bare as never, testMode: false }, sim, createLevelUniforms(), palette);
  expect(part).toBeNull();
  expect(bare.domElement.childElementCount).toBe(0);
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
});

test('the reference pictures of the tests keep the picture of the fixtures', () => {
  expect(createLiveScreens({ renderer, testMode: true }, sim, createLevelUniforms(), palette)).toBeNull();
});

test('where the browser can, the sign shows the text upright, and new text only after a fact changed', async (t) => {
  if (!canDrawPage(renderer)) t.skip();
  part = make();
  if (!part) throw Error('Missing screens');
  await part.ready;
  await shoot(part);
  await wait(4);
  const first = await shoot(part);
  // The letters stand below the hood; the strip above them has only faint strokes.
  expect(share(first, 0, 0.2)).toBeLessThan(0.02);
  expect(share(first, 0.27, 0.95)).toBeGreaterThan(0.08);
  // The label is a full bar on the left: turned over or mirrored it would be elsewhere.
  const row = first.subarray(Math.floor(0.3 * H) * W, Math.floor(0.3 * H) * W + W);
  expect(row.subarray(12, 40).filter((v) => v > 0.35).length).toBeGreaterThan(
    row.subarray(W - 40).filter((v) => v > 0.35).length,
  );

  const element = renderer.domElement.querySelector('[data-testid=live-screens]') as HTMLElement;
  expect([element.offsetWidth, element.offsetHeight]).toEqual([1920, 1056]);
  const watch = vi.fn();
  const observer = new MutationObserver(watch);
  observer.observe(element, { subtree: true, childList: true, characterData: true });
  for (let i = 0; i < 90; i++) part.update(new Float32Array());
  await wait(2);
  expect(watch).not.toHaveBeenCalled();
  sim.world.get(VendorStock)?.merchant.pop();
  for (let i = 0; i < 30; i++) part.update(new Float32Array());
  await wait(4);
  expect(watch).toHaveBeenCalledTimes(1);
  observer.disconnect();
  expect(element.textContent).toContain('5 ITEMS');
});

test('new text reaches the picture', async (t) => {
  if (!canDrawPage(renderer)) t.skip();
  part = make();
  await part?.ready;
  if (!part) throw Error('Missing screens');
  await shoot(part);
  await wait(4);
  const before = await shoot(part);
  for (const row of renderer.domElement.querySelectorAll('[data-testid=live-screens] > div > div:last-child'))
    row.textContent = 'WWWW';
  await wait(4);
  const after = await shoot(part);
  expect(after.some((v, i) => Math.abs(v - (before[i] as number)) > 0.3)).toBe(true);
});

test('nothing can focus the sheet, a screen reader skips it, and it goes with the Outpost', async (t) => {
  if (!canDrawPage(renderer)) t.skip();
  part = make();
  await part?.ready;
  const element = renderer.domElement.querySelector('[data-testid=live-screens]') as HTMLElement;
  expect(element.getAttribute('aria-hidden')).toBe('true');
  expect(element.inert).toBe(true);
  expect(element.querySelector('a,button,input,[tabindex]')).toBeNull();
  if (part) await shoot(part);
  const before = renderer.info.memory.textures;
  part?.dispose();
  expect(renderer.domElement.childElementCount).toBe(0);
  expect(renderer.info.memory.textures).toBe(before - 1);
});
