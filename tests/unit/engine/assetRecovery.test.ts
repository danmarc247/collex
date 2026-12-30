import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vitest';
import {
  evictInactiveSectorAssets,
  getAssetMemoryStats,
  loadCharacter,
  loadPropModel,
  loadSurface,
} from '../../../src/engine/assets/loader';

// Node has no server to fetch from: the mocked loader serves the animation banks as well.
vi.mock('../../../src/engine/assets/packedGltf', () => ({
  loadPackedGltf: (loader: GLTFLoader, url: string) => loader.loadAsync(url),
}));

afterEach(() => {
  evictInactiveSectorAssets('core');
  vi.restoreAllMocks();
});

function model() {
  const geo = new THREE.BoxGeometry();
  const scene = new THREE.Group();
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial()));
  return { scene, animations: [] } as unknown as GLTF;
}

test('overlapping sector requests share one pending load and protect the latest consumer', async () => {
  const fetch = vi
    .spyOn(THREE.TextureLoader.prototype, 'loadAsync')
    .mockImplementation(async () => new THREE.Texture());
  const first = loadSurface('asphalt', 'sector-1');
  expect(loadSurface('asphalt', 'sector-2')).toBe(first);
  const surface = await first;
  const dispose = vi.spyOn(surface.color, 'dispose');
  evictInactiveSectorAssets('sector-2');
  expect(dispose).not.toHaveBeenCalled();
  expect(await loadSurface('asphalt', 'sector-2')).toBe(surface);
  expect(fetch).toHaveBeenCalledTimes(3);
  evictInactiveSectorAssets('sector-3');
  expect(dispose).toHaveBeenCalledOnce();
});

test('one failed texture releases its siblings and a later request retries the set', async () => {
  const baseline = getAssetMemoryStats().countsByKind.surface;
  const dispose = vi.spyOn(THREE.Texture.prototype, 'dispose');
  const fetch = vi
    .spyOn(THREE.TextureLoader.prototype, 'loadAsync')
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementation(async () => new THREE.Texture());
  await expect(loadSurface('asphalt', 'sector-1')).rejects.toThrow('offline');
  expect(dispose).toHaveBeenCalledTimes(2);
  expect(getAssetMemoryStats().countsByKind.surface).toBe(baseline);
  await expect(loadSurface('asphalt', 'sector-1')).resolves.toHaveProperty('color');
  expect(fetch).toHaveBeenCalledTimes(6);
});

test('an optional prop can recover from a failed fetch without a page reload', async () => {
  const fetch = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(model());
  expect(await loadPropModel('test_prop', 1, 'sector-1')).toBeNull();
  expect(await loadPropModel('test_prop', 1, 'sector-1')).not.toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('failed animation releases its paired mesh and both retry on demand', async () => {
  const first = model();
  const dispose = vi.spyOn((first.scene.children[0] as THREE.Mesh).geometry, 'dispose');
  let fail = true;
  const fetch = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (url) => {
    if (url.includes('rig_medium.glb')) return fail ? first : model();
    if (fail) throw new Error('animation unavailable');
    return model();
  });
  await expect(loadCharacter('enforcer', 'sector-1')).rejects.toThrow('animation unavailable');
  expect(dispose).toHaveBeenCalledOnce();
  fail = false;
  await expect(loadCharacter('enforcer', 'sector-1')).resolves.toHaveProperty('clips');
  expect(fetch).toHaveBeenCalledTimes(4);
});

test('a pending core request keeps shared maps pinned through subsequent sector requests', async () => {
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture());
  const first = loadSurface('plywood', 'sector-1');
  expect(loadSurface('plywood', 'core')).toBe(first);
  expect(loadSurface('plywood', 'sector-2')).toBe(first);
  const surface = await first;
  const dispose = vi.spyOn(surface.normal, 'dispose');
  evictInactiveSectorAssets('sector-5');
  expect(dispose).not.toHaveBeenCalled();
  expect(await loadSurface('plywood', 'sector-5')).toBe(surface);
});

test('late downloads cannot repopulate an evicted sector', async () => {
  const dispose = vi.spyOn(THREE.Texture.prototype, 'dispose');
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture());
  const pending = loadSurface('asphalt', 'sector-1');
  evictInactiveSectorAssets('sector-2');
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(dispose).toHaveBeenCalledTimes(3);
  expect(getAssetMemoryStats().bytesByScope['sector-1']).toBe(0);
});

test('the next sector can adopt a download after the eviction sweep', async () => {
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture());
  const pending = loadSurface('asphalt', 'sector-1');
  evictInactiveSectorAssets('sector-2');
  expect(loadSurface('asphalt', 'sector-2')).toBe(pending);
  await expect(pending).resolves.toHaveProperty('color');
  expect(getAssetMemoryStats().bytesByScope['sector-2']).toBeGreaterThan(0);
});

test('failed sets can retry before a delayed sibling finishes and dispose it on arrival', async () => {
  let finish!: (t: THREE.Texture<HTMLImageElement>) => void;
  const late = new Promise<THREE.Texture<HTMLImageElement>>((resolve) => {
    finish = resolve;
  });
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync')
    .mockRejectedValueOnce(new Error('offline'))
    .mockReturnValueOnce(late)
    .mockImplementation(async () => new THREE.Texture());
  const pending = loadSurface('asphalt', 'sector-1');
  const delayed = new THREE.Texture<HTMLImageElement>();
  const dispose = vi.spyOn(delayed, 'dispose');
  try {
    await expect(Promise.race([pending, new Promise((resolve) => setTimeout(resolve, 0))])).rejects.toThrow(
      'offline',
    );
    await expect(loadSurface('asphalt', 'sector-1')).resolves.toHaveProperty('color');
  } finally {
    finish(delayed);
    await late;
    await Promise.resolve();
  }
  expect(dispose).toHaveBeenCalledOnce();
});

test('an optional prop abandoned mid-download disposes its maps and keeps the null fallback', async () => {
  const prop = model();
  const mesh = prop.scene.children[0] as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  mesh.material.map = new THREE.Texture();
  const dispose = vi.spyOn(mesh.material.map, 'dispose');
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue(prop);
  const pending = loadPropModel('delayed_prop', 1, 'sector-1');
  evictInactiveSectorAssets('sector-2');
  await expect(pending).resolves.toBeNull();
  expect(dispose).toHaveBeenCalledOnce();
  expect(getAssetMemoryStats().bytesByScope['sector-1']).toBe(0);
});

test('kit preload and level creation share just three colour textures and retry a failed one', async () => {
  const { loadKitDetails } = await import('../../../src/engine/assets/loader');
  const fetch = vi
    .spyOn(THREE.TextureLoader.prototype, 'loadAsync')
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementation(async () => new THREE.Texture());
  await expect(loadKitDetails()).rejects.toThrow('offline');
  const [a, b] = await Promise.all([loadKitDetails(), loadKitDetails()]);
  expect(a.rust.color).toBe(b.rust.color);
  expect(a.plywood.color.colorSpace).toBe(THREE.SRGBColorSpace);
  expect(a.plastic.color.userData.meanColor).toHaveLength(3);
  expect(fetch.mock.calls.map(([url]) => url.split('/').pop()).sort()).toEqual([
    'plastic_dark_color.webp',
    'plywood_color.webp',
    'rust_color.webp',
    'rust_color.webp',
  ]);
});
