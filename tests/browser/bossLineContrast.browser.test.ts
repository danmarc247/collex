/**
 * The dashed lines of a boss attack read on every ground: measured in the finished picture, with the
 * tone mapping of the game, as the contrast between the dashes and the ground under them.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { LOOK } from '../../src/engine/look';
import { BOSS_TELEGRAPH_PATTERNS, createBossTelegraphRenderer } from '../../src/game/view/fx/bossTelegraphs';
import { PAL } from '../../src/game/view/fx/fx-tuning';

const W = 640;
const H = 640;
/** Pixels per metre; the play camera shows about as many. */
const SCALE = 40;
let renderer: THREE.WebGPURenderer;
let canvas: HTMLCanvasElement;
const half = W / 2 / SCALE;
const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 50);
camera.position.set(0, 20, 0);
camera.up.set(0, 0, -1);
camera.lookAt(0, 0, 0);

beforeAll(async () => {
  if (import.meta.env.VITE_REVIEW_SHOTS) await page.viewport(W + 32, H + 32);
  canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
});
afterAll(() => {
  renderer.dispose();
  canvas.remove();
});

const GROUNDS = {
  'red paint': PAL.crimson,
  'yellow paint': PAL.amber,
  'cyan paint': PAL.cyan,
  'white floor': 0xf0f0f2,
  'dark floor': 0x17191d,
} as const;

/** Relative luminance, 0 to 1, of every pixel. */
async function shoot(scene: THREE.Scene): Promise<Float32Array> {
  await new Promise(requestAnimationFrame);
  renderer.render(scene, camera);
  const copy = document.createElement('canvas');
  copy.width = W;
  copy.height = H;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(canvas, 0, 0);
  const px = g.getImageData(0, 0, W, H).data;
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return Float32Array.from({ length: W * H }, (_, i) => {
    const at = (k: number) => lin((px[i * 4 + k] ?? 0) / 255);
    return 0.2126 * at(0) + 0.7152 * at(1) + 0.0722 * at(2);
  });
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Every 5 cm along the lines shown, in pixels. */
function places(lines: readonly { line: THREE.Object3D; geometry: THREE.BufferGeometry }[]): number[][] {
  const out: number[][] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (const { line, geometry } of lines) {
    if (!line.visible) continue;
    line.updateWorldMatrix(true, false);
    const from = geometry.getAttribute('instanceStart');
    const to = geometry.getAttribute('instanceEnd');
    for (let i = 0; i < from.count; i++) {
      a.fromBufferAttribute(from, i).applyMatrix4(line.matrixWorld);
      b.fromBufferAttribute(to, i).applyMatrix4(line.matrixWorld);
      const steps = Math.ceil(a.distanceTo(b) / 0.05);
      for (let s = 0; s < steps; s++) {
        const p = a.clone().lerp(b, s / steps);
        out.push([W / 2 + p.x * SCALE, H / 2 + p.z * SCALE]);
      }
    }
  }
  return out.filter(([x = 0, y = 0]) => x > 8 && x < W - 8 && y > 8 && y < H - 8);
}

describe.each(BOSS_TELEGRAPH_PATTERNS)('%s', (pattern) => {
  test.each(Object.entries(GROUNDS))('its dashes stand out from %s at least 3 to 1', async (_name, hex) => {
    const telegraphs = createBossTelegraphRenderer();
    for (const light of [0.5, 1.6]) {
      const scene = new THREE.Scene();
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicNodeMaterial());
      ground.material.color.setHex(hex).multiplyScalar(light);
      ground.rotateX(-Math.PI / 2);
      scene.add(ground);
      const bare = await shoot(scene);
      scene.add(telegraphs.group);
      telegraphs.activate(pattern, { originX: 0, originZ: 0, angle: 0, rangeMeters: 6, progress: 1 });
      telegraphs.update(0.4);
      const marked = await shoot(scene);
      const shots = import.meta.env.VITE_REVIEW_SHOTS;
      if (
        shots &&
        _name === 'dark floor' &&
        light === 1.6 &&
        (pattern === 'cleave_sweep' || pattern === 'halo_charge')
      ) {
        await page.screenshot({ element: canvas, path: `${shots}/${pattern}.png` });
      }
      const best = places(telegraphs.lines).map(([x = 0, y = 0]) => {
        let top = 1;
        for (let dy = -4; dy <= 4; dy++)
          for (let dx = -4; dx <= 4; dx++) {
            const i = (Math.round(y) + dy) * W + Math.round(x) + dx;
            top = Math.max(top, contrast(marked[i] ?? 0, bare[i] ?? 0));
          }
        return top;
      });
      best.sort((a, b) => a - b);
      expect(best.length).toBeGreaterThan(50);
      // About every fourth place lies in a gap between two dashes.
      expect(best[Math.floor(best.length * 0.35)], `light ${light}`).toBeGreaterThanOrEqual(3);
      telegraphs.clear();
      ground.geometry.dispose();
      ground.material.dispose();
    }
    telegraphs.dispose();
  });
});

test('active halo rings survive a viewport change and release the uploaded geometry exactly once', async () => {
  const scene = new THREE.Scene();
  const telegraphs = createBossTelegraphRenderer({ resolution: [W, H] });
  const memory = renderer.info.memory;
  const before = memory.geometries;
  const attributesBefore = memory.attributesSize;
  scene.add(telegraphs.group);
  telegraphs.activate('halo_charge', { subCount: 3, rangeMeters: 6 });
  const rings = telegraphs.getPatternLines('halo_charge').filter((ml) => ml.line.visible);
  const disposed = { geometries: 0, materials: 0 };
  for (const ring of rings) {
    ring.geometry.addEventListener('dispose', () => disposed.geometries++);
    ring.material.addEventListener('dispose', () => disposed.materials++);
  }
  try {
    expect(rings).toHaveLength(3);
    await shoot(scene);
    expect(memory.geometries).toBe(before + 3);
    const attributes = rings.map((ml) => ml.geometry.getAttribute('instanceStart'));
    renderer.setSize(480, 270, false);
    telegraphs.resize(480, 270);
    telegraphs.update(1 / 60);
    await new Promise(requestAnimationFrame);
    renderer.render(scene, camera);
    for (const [i, ml] of rings.entries()) {
      expect(ml.resolution.toArray()).toEqual([480, 270]);
      expect(ml.geometry.getAttribute('instanceStart')).toBe(attributes[i]);
    }
    expect(memory.geometries).toBe(before + 3);
    telegraphs.dispose();
    telegraphs.dispose();
    expect(disposed).toEqual({ geometries: 3, materials: 3 });
    expect(memory.geometries).toBe(before);
    expect(memory.attributesSize).toBe(attributesBefore);
    expect(scene.children).toHaveLength(0);
  } finally {
    renderer.setSize(W, H, false);
    telegraphs.dispose();
  }
});
