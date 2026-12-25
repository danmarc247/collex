import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  evictInactiveSectorAssets,
  getAssetMemoryStats,
  setActiveAssetScope,
} from '../../../src/engine/assets/loader';
import { residencyTracker } from '../../../src/engine/assets/residency';
import { createTemplateCache } from '../../../src/engine/assets/templateCache';

interface TestTemplate {
  geometry: THREE.BufferGeometry;
  textures: (THREE.Texture | null)[];
  materials: THREE.Material[];
}

function deferred<T>() {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolvePromise = res;
    rejectPromise = rej;
  });
  return { promise, resolve: resolvePromise, reject: rejectPromise };
}

function makeTemplate() {
  const geometry = new THREE.BoxGeometry(1, 2, 1);
  const colorMap = new THREE.Texture();
  colorMap.image = { width: 256, height: 256 };
  const normalMap = new THREE.Texture();
  normalMap.image = { width: 256, height: 256 };
  const material = new THREE.MeshStandardMaterial({ map: colorMap, normalMap });
  return {
    template: {
      geometry,
      textures: [colorMap, normalMap, null],
      materials: [material],
    } satisfies TestTemplate,
    spies: {
      geometry: vi.spyOn(geometry, 'dispose'),
      colorMap: vi.spyOn(colorMap, 'dispose'),
      normalMap: vi.spyOn(normalMap, 'dispose'),
      material: vi.spyOn(material, 'dispose'),
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  setActiveAssetScope('core');
  evictInactiveSectorAssets('core');
});

describe('createTemplateCache sector abandonment', () => {
  test('abandoned in-flight template disposes geometry, textures, and materials without repopulating evicted scope', async () => {
    const firstLoad = deferred<TestTemplate | null>();
    const secondAsset = makeTemplate();
    const build = vi
      .fn<(id: string) => Promise<TestTemplate | null>>()
      .mockReturnValueOnce(firstLoad.promise)
      .mockResolvedValueOnce(secondAsset.template);

    const loadTemplate = createTemplateCache('landmark_test', build, (t) => ({
      geometry: t.geometry,
      textures: t.textures,
      materials: t.materials,
    }));

    setActiveAssetScope('sector-1');
    const pending = loadTemplate('pylon');

    // Switch away to sector-2 while the sector-1 load is still in flight.
    setActiveAssetScope('sector-2');
    evictInactiveSectorAssets('sector-2');

    // The stale sector-1 load resolves after sector-2 is already active.
    const staleAsset = makeTemplate();
    firstLoad.resolve(staleAsset.template);

    await expect(pending).resolves.toBeNull();
    expect(staleAsset.spies.geometry).toHaveBeenCalledOnce();
    expect(staleAsset.spies.colorMap).toHaveBeenCalledOnce();
    expect(staleAsset.spies.normalMap).toHaveBeenCalledOnce();
    expect(staleAsset.spies.material).toHaveBeenCalledOnce();

    // Evicted scope must not be repopulated in residency accounting.
    expect(residencyTracker.has('prop:landmark_test:pylon')).toBe(false);
    expect(getAssetMemoryStats().bytesByScope['sector-1']).toBe(0);

    // Active-scope load of the same id must not see a stale cached entry and succeeds normally.
    const loaded = await loadTemplate('pylon');
    expect(loaded).toBe(secondAsset.template);
    expect(build).toHaveBeenCalledTimes(2);
    expect(secondAsset.spies.geometry).not.toHaveBeenCalled();
    expect(secondAsset.spies.colorMap).not.toHaveBeenCalled();
    expect(secondAsset.spies.normalMap).not.toHaveBeenCalled();
    expect(secondAsset.spies.material).not.toHaveBeenCalled();
    expect(residencyTracker.has('prop:landmark_test:pylon')).toBe(true);
    expect(getAssetMemoryStats().bytesByScope['sector-1']).toBe(0);
    expect(getAssetMemoryStats().bytesByScope['sector-2']).toBeGreaterThan(0);

    // Cached entry is reused on subsequent active-scope calls.
    expect(await loadTemplate('pylon')).toBe(secondAsset.template);
    expect(build).toHaveBeenCalledTimes(2);
  });

  test('active-scope loads started before or after eviction succeed while inactive-scope loads are abandoned', async () => {
    const sector1Deferred = deferred<TestTemplate | null>();
    const sector2Deferred = deferred<TestTemplate | null>();
    const build = vi.fn<(id: string) => Promise<TestTemplate | null>>((id) =>
      id === 's1_only' ? sector1Deferred.promise : sector2Deferred.promise,
    );

    const loadTemplate = createTemplateCache('station_test', build, (t) => ({
      geometry: t.geometry,
      textures: t.textures,
      materials: t.materials,
    }));

    setActiveAssetScope('sector-1');
    const pendingSector1 = loadTemplate('s1_only');

    setActiveAssetScope('sector-2');
    const pendingSector2 = loadTemplate('s2_active');

    evictInactiveSectorAssets('sector-2');

    const stale = makeTemplate();
    const active = makeTemplate();
    sector1Deferred.resolve(stale.template);
    sector2Deferred.resolve(active.template);

    await expect(pendingSector1).resolves.toBeNull();
    await expect(pendingSector2).resolves.toBe(active.template);

    expect(stale.spies.geometry).toHaveBeenCalledOnce();
    expect(stale.spies.colorMap).toHaveBeenCalledOnce();
    expect(stale.spies.normalMap).toHaveBeenCalledOnce();
    expect(stale.spies.material).toHaveBeenCalledOnce();

    expect(active.spies.geometry).not.toHaveBeenCalled();
    expect(active.spies.colorMap).not.toHaveBeenCalled();
    expect(active.spies.normalMap).not.toHaveBeenCalled();
    expect(active.spies.material).not.toHaveBeenCalled();

    expect(residencyTracker.has('prop:station_test:s1_only')).toBe(false);
    expect(residencyTracker.has('prop:station_test:s2_active')).toBe(true);
    expect(getAssetMemoryStats().bytesByScope['sector-1']).toBe(0);
    expect(getAssetMemoryStats().bytesByScope['sector-2']).toBeGreaterThan(0);
  });

  test('remains registered across multiple sector switches', async () => {
    const first = deferred<TestTemplate | null>();
    const second = deferred<TestTemplate | null>();
    const build = vi
      .fn<(id: string) => Promise<TestTemplate | null>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const loadTemplate = createTemplateCache('operator_test', build, (t) => ({
      geometry: t.geometry,
      textures: t.textures,
      materials: t.materials,
    }));

    setActiveAssetScope('sector-1');
    const pending1 = loadTemplate('op_a');
    setActiveAssetScope('sector-2');
    evictInactiveSectorAssets('sector-2');
    const asset1 = makeTemplate();
    first.resolve(asset1.template);
    await expect(pending1).resolves.toBeNull();
    expect(asset1.spies.geometry).toHaveBeenCalledOnce();

    // Second switch: sector-2 -> sector-3 must still abandon new in-flight loads.
    const pending2 = loadTemplate('op_b');
    setActiveAssetScope('sector-3');
    evictInactiveSectorAssets('sector-3');
    const asset2 = makeTemplate();
    second.resolve(asset2.template);
    await expect(pending2).resolves.toBeNull();
    expect(asset2.spies.geometry).toHaveBeenCalledOnce();
    expect(asset2.spies.colorMap).toHaveBeenCalledOnce();
    expect(asset2.spies.material).toHaveBeenCalledOnce();
    expect(residencyTracker.has('prop:operator_test:op_b')).toBe(false);
    expect(getAssetMemoryStats().bytesByScope['sector-2']).toBe(0);
  });

  test('next sector can adopt an abandoned in-flight template before it settles', async () => {
    const shared = deferred<TestTemplate | null>();
    const build = vi.fn<(id: string) => Promise<TestTemplate | null>>(() => shared.promise);

    const loadTemplate = createTemplateCache('adopt_test', build, (t) => ({
      geometry: t.geometry,
      textures: t.textures,
      materials: t.materials,
    }));

    setActiveAssetScope('sector-1');
    const pending1 = loadTemplate('shared_anchor');

    setActiveAssetScope('sector-2');
    evictInactiveSectorAssets('sector-2');

    // Sector-2 requests the same template while the download is still in flight.
    const pending2 = loadTemplate('shared_anchor');
    expect(build).toHaveBeenCalledTimes(1);

    const asset = makeTemplate();
    shared.resolve(asset.template);

    await expect(pending1).resolves.toBe(asset.template);
    await expect(pending2).resolves.toBe(asset.template);
    expect(asset.spies.geometry).not.toHaveBeenCalled();
    expect(asset.spies.colorMap).not.toHaveBeenCalled();
    expect(asset.spies.material).not.toHaveBeenCalled();
    expect(residencyTracker.has('prop:adopt_test:shared_anchor')).toBe(true);
    expect(getAssetMemoryStats().bytesByScope['sector-1']).toBe(0);
    expect(getAssetMemoryStats().bytesByScope['sector-2']).toBeGreaterThan(0);
  });

  test('residencyTracker.registerAbandoner notifies on eviction and supports unregistration', () => {
    const abandon = vi.fn();
    const unregister = residencyTracker.registerAbandoner(abandon);

    evictInactiveSectorAssets('sector-2');
    expect(abandon).toHaveBeenCalledTimes(1);
    expect(abandon).toHaveBeenCalledWith('sector-2');

    unregister();
    evictInactiveSectorAssets('sector-3');
    expect(abandon).toHaveBeenCalledTimes(1);
  });

  test('residency.ts stays pre-Three with zero three or GLTFLoader imports', () => {
    const source = readFileSync(
      resolve(import.meta.dirname, '../../../src/engine/assets/residency.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/from\s+['"]three(?:\/|['"])/);
    expect(source).not.toMatch(/\bGLTFLoader\b/);
  });
});
