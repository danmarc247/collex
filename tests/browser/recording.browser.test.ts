/**
 * The recorded apparition as `GaussianSplat` inside the game's `RenderPipeline`, on WebGL 2 and WebGPU
 * (`VITE_GRADE_WEBGPU=1`). Checks pipeline depth, warmup without late shader compiles, tier fallback,
 * reduced motion and memory release on completion or disposal.
 */
import * as THREE from 'three/webgpu';
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest';
import { gameBus } from '../../src/engine/bus';
import { createPipeline, type Pipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { revealForWarmup, setNeverDrawn } from '../../src/engine/warmup';
import { ZONE_PALETTES } from '../../src/game/view/level/harmony/zonePalettes';
import { createRecording, type RecordingPart } from '../../src/game/view/recording';
import { SCORE } from '../../src/game/view/recording/score';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';

const WEBGPU = import.meta.env.VITE_GRADE_WEBGPU === '1';
const W = 192;
const H = 192;

let renderer: THREE.WebGPURenderer;
let sim: SimInternal;
let part: RecordingPart | null = null;
let activePipeline: Pipeline | null = null;
let activeScene: THREE.Scene | null = null;

function buildHeroStandIn(): THREE.SkinnedMesh {
  const names = [
    'root',
    'hips',
    'chest',
    'head',
    'upperarml',
    'lowerarml',
    'handl',
    'upperarmr',
    'lowerarmr',
    'handr',
  ];
  const positions: [number, number, number][] = [
    [0, 0, 0],
    [0, 0.95, 0],
    [0, 1.35, 0],
    [0, 1.58, 0],
    [0.18, 1.42, 0],
    [0.42, 1.42, 0],
    [0.64, 1.42, 0],
    [-0.18, 1.42, 0],
    [-0.42, 1.42, 0],
    [-0.64, 1.42, 0],
  ];
  const root = new THREE.Group();
  const bones = names.map((n, i) => {
    const b = new THREE.Bone();
    b.name = `k04_${n}`;
    const [x, y, z] = positions[i] ?? [0, 0, 0];
    b.position.set(x, y, z);
    root.add(b);
    return b;
  });
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const cyl = new THREE.CylinderGeometry(0.22, 0.24, 1.7, 14, 12).toNonIndexed();
  cyl.translate(0, 0.85, 0);
  const n = cyl.getAttribute('position').count;
  const col = new Float32Array(n * 3).fill(0.8);
  const pbr = new Float32Array(n * 4);
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    skinIndex[i * 4] = 1;
    skinWeight[i * 4] = 1;
    pbr[i * 4 + 3] = 0.25;
  }
  cyl.setAttribute('color', new THREE.BufferAttribute(col, 3));
  cyl.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4));
  cyl.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  cyl.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  const mesh = new THREE.SkinnedMesh(cyl, new THREE.MeshBasicNodeMaterial());
  mesh.name = 'k04_body';
  setNeverDrawn(mesh, true);
  root.add(mesh);
  mesh.bind(skeleton, new THREE.Matrix4());
  return mesh;
}

const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

function pipelineKeys(): string[] {
  const caches = (
    renderer as unknown as {
      _pipelines?: {
        caches?: Map<string, { cacheKey?: string; usedTimes?: number }>;
      };
    }
  )._pipelines?.caches;
  if (caches) return [...caches.keys()];
  const keys: string[] = [];
  for (const r of renderer.info.resources) if (r.type === 'programs') keys.push(`${r.name}:${r.size}`);
  return keys;
}

function nonProgramBytes(): number {
  let sum = 0;
  for (const r of renderer.info.resources) if (r.type !== 'programs') sum += r.size;
  return sum;
}

async function captureCanvas(): Promise<Uint8ClampedArray> {
  await nextFrame();
  activePipeline?.render();
  if (WEBGPU) {
    // Headless WebGPU canvas readback via createImageBitmap -> 2D canvas.
    const bmp = await createImageBitmap(renderer.domElement);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx2d = c.getContext('2d');
    if (!ctx2d) throw Error('no 2d');
    ctx2d.drawImage(bmp, 0, 0, W, H);
    bmp.close();
    return ctx2d.getImageData(0, 0, W, H).data;
  }
  const gl = (renderer.backend as unknown as { gl: WebGL2RenderingContext }).gl;
  const raw = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, raw);
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) out.set(raw.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  return out;
}

beforeAll(async () => {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  document.body.append(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: !WEBGPU, antialias: false });
  renderer.setSize(W, H, false);
  await renderer.init();
  sim = createSim({ seed: 7, scene: 'hub', depth: 2, skipPrologue: true } as never) as SimInternal;
});

afterEach(() => {
  part?.dispose();
  part = null;
  activePipeline?.dispose();
  activePipeline = null;
  activeScene?.clear();
  activeScene = null;
});

afterAll(() => {
  destroySim(sim);
  renderer.dispose();
  renderer.domElement.remove();
});

test('low and mid tiers keep the present presentation and create no splats', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.2, 60);
  for (const tier of ['minimal', 'low', 'mid'] as const) {
    const res = createRecording(
      { renderer, scene, camera, quality: QUALITY[tier], testMode: false, reducedMotion: false },
      sim,
      ZONE_PALETTES.hub_gallery,
      { allowTestMode: true, count: 512 },
    );
    expect(res).toBeNull();
  }
});

// Scenario: Leaving the scene
test('warms without late shader compiles, obeys pipeline depth, and releases memory when it ends', async () => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  activeScene = scene;
  const hero = buildHeroStandIn();
  scene.add(hero.parent as THREE.Object3D);

  const camera = new THREE.PerspectiveCamera(46, 1, 0.2, 60);
  const quality = QUALITY.high;
  activePipeline = createPipeline(renderer, scene, camera, { ...quality, testMode: true });

  await activePipeline.warm();
  await nextFrame();
  activePipeline.render();
  const baseGeo = renderer.info.memory.geometries;
  const baseTex = renderer.info.memory.textures;
  const baseBytes = nonProgramBytes();

  part = createRecording(
    { renderer, scene, camera, quality, testMode: false, reducedMotion: false },
    sim,
    ZONE_PALETTES.hub_gallery,
    { allowTestMode: true, count: 768 },
  );
  if (!part) throw Error('Expected recording on high tier');
  scene.add(part.object);

  const spot = part.spot;
  camera.position.set(spot.x + 2.1, 2.2, spot.z + 2.1);
  camera.lookAt(spot.x, 0.9, spot.z);
  camera.updateMatrixWorld();

  // Warm behind the curtain as levelViews.ts does, then draw one ordinary Outpost frame before talking.
  const restore = revealForWarmup(scene);
  await activePipeline.warm();
  restore();
  await nextFrame();
  activePipeline.render();
  const warmedKeys = new Set(pipelineKeys());

  // Trigger via the real story conversation line of Chapter 12: zero pipelines may compile now.
  gameBus.emit('story:lines', [{ speaker: 'dubbing', line: 'Want to hear him laugh?' }]);
  part.update(4.5, false);
  const lit = await captureCanvas();
  const addedKeys = pipelineKeys().filter((k) => !warmedKeys.has(k));
  expect(addedKeys).toEqual([]);

  let bright = 0;
  for (let i = 0; i < lit.length; i += 4) {
    if ((lit[i] ?? 0) + (lit[i + 1] ?? 0) + (lit[i + 2] ?? 0) > 40) bright++;
  }
  expect(bright).toBeGreaterThan(80);

  // Depth check inside RenderPipeline: an opaque black wall closer than the apparition hides it.
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicNodeMaterial({ color: 0x000000, side: THREE.DoubleSide }),
  );
  wall.position.set(spot.x + 0.9, 1.0, spot.z + 0.9);
  wall.lookAt(camera.position);
  scene.add(wall);
  const occluded = await captureCanvas();
  let remaining = 0;
  for (let i = 0; i < occluded.length; i += 4) {
    if ((occluded[i] ?? 0) + (occluded[i + 1] ?? 0) + (occluded[i + 2] ?? 0) > 40) remaining++;
  }
  expect(remaining).toBe(0);
  scene.remove(wall);
  wall.geometry.dispose();
  (wall.material as THREE.Material).dispose();

  // Advance past SCORE.end: the apparition finishes on its own and releases its GPU memory.
  part.update(SCORE.end + 0.2, false);
  await nextFrame();
  activePipeline.render();
  expect(part.active).toBe(false);
  expect(renderer.info.memory.geometries).toBeLessThanOrEqual(baseGeo);
  expect(renderer.info.memory.textures).toBeLessThanOrEqual(baseTex);
  expect(nonProgramBytes()).toBeLessThanOrEqual(baseBytes + 4096);

  hero.geometry.dispose();
  (hero.material as THREE.Material).dispose();
});

// Scenario: Leaving the scene
test('leaving the Outpost mid-recording disposes the splat buffers immediately', async () => {
  const scene = new THREE.Scene();
  activeScene = scene;
  const hero = buildHeroStandIn();
  scene.add(hero.parent as THREE.Object3D);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.2, 60);
  const quality = QUALITY.ultra;
  activePipeline = createPipeline(renderer, scene, camera, { ...quality, testMode: true });
  await nextFrame();
  activePipeline.render();
  const baseGeo = renderer.info.memory.geometries;
  const baseTex = renderer.info.memory.textures;
  const baseBytes = nonProgramBytes();

  part = createRecording(
    { renderer, scene, camera, quality, testMode: false, reducedMotion: true },
    sim,
    ZONE_PALETTES.hub_bleach,
    { allowTestMode: true, autoplay: true, count: 512 },
  );
  if (!part) throw Error('Expected recording on ultra tier');
  scene.add(part.object);
  camera.position.set(part.spot.x + 2, 2.2, part.spot.z + 2);
  camera.lookAt(part.spot.x, 0.9, part.spot.z);
  part.update(3.0, true);
  await nextFrame();
  activePipeline.render();
  expect(nonProgramBytes()).toBeGreaterThan(baseBytes);

  part.dispose();
  part = null;
  await nextFrame();
  activePipeline.render();
  expect(renderer.info.memory.geometries).toBeLessThanOrEqual(baseGeo);
  expect(renderer.info.memory.textures).toBeLessThanOrEqual(baseTex);
  expect(nonProgramBytes()).toBeLessThanOrEqual(baseBytes + 4096);

  hero.geometry.dispose();
  (hero.material as THREE.Material).dispose();
});
