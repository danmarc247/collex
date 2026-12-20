import { describe, expect, test, vi } from 'vitest';
import {
  createInstallmentLoader,
  findInstallmentForTileset,
  getInstallmentManifest,
  INSTALLMENT_MANIFESTS,
  type InstallmentId,
} from '../../../src/engine/sectors/registry';

describe('5-Installment manifest metadata', () => {
  test('all 5 Installments have valid manifests, distinct hubs, 3 zones each, and wet_room_finale on Installment 5', () => {
    expect(INSTALLMENT_MANIFESTS).toHaveLength(5);
    expect(INSTALLMENT_MANIFESTS.map((m) => m.id)).toEqual([1, 2, 3, 4, 5]);

    const hubs = new Set<string>();
    const allZones = new Set<string>();

    for (const manifest of INSTALLMENT_MANIFESTS) {
      expect(manifest.code.length).toBeGreaterThan(0);
      expect(manifest.name.length).toBeGreaterThan(0);
      expect(manifest.hubTileset.length).toBeGreaterThan(0);
      expect(hubs.has(manifest.hubTileset)).toBe(false);
      hubs.add(manifest.hubTileset);

      expect(manifest.zoneTilesets).toHaveLength(3);
      for (const zone of manifest.zoneTilesets) {
        expect(allZones.has(zone)).toBe(false);
        allZones.add(zone);
      }

      expect(manifest.estimatedDownloadMB).toBeGreaterThan(0);
      expect(manifest.estimatedVramMB).toBeGreaterThan(0);
      expect(manifest.surfacePrefixes.length).toBeGreaterThan(0);
      expect(manifest.propPrefixes.length).toBeGreaterThan(0);

      if (manifest.id === 5) {
        expect(manifest.finaleTileset).toBe('wet_room_finale');
      } else {
        expect(manifest.finaleTileset).toBeUndefined();
      }
    }

    expect(hubs.size).toBe(5);
    expect(allZones.size).toBe(15);
  });

  test('getInstallmentManifest returns the manifest for 1..5 and throws for invalid IDs', () => {
    for (const id of [1, 2, 3, 4, 5] as const satisfies readonly InstallmentId[]) {
      const m = getInstallmentManifest(id);
      expect(m.id).toBe(id);
    }
    expect(() => getInstallmentManifest(99 as InstallmentId)).toThrow(RangeError);
  });

  test('findInstallmentForTileset maps every hub, zone, and finale tileset to its owning Installment', () => {
    for (const manifest of INSTALLMENT_MANIFESTS) {
      expect(findInstallmentForTileset(manifest.hubTileset)?.id).toBe(manifest.id);
      for (const zone of manifest.zoneTilesets) {
        expect(findInstallmentForTileset(zone)?.id).toBe(manifest.id);
      }
      if (manifest.finaleTileset) {
        expect(findInstallmentForTileset(manifest.finaleTileset)?.id).toBe(manifest.id);
      }
    }

    expect(findInstallmentForTileset('wet_room_finale')?.id).toBe(5);
    expect(findInstallmentForTileset('corroded_noir')?.id).toBe(1);
    expect(findInstallmentForTileset('ferrofluid_forge')?.id).toBe(2);
    expect(findInstallmentForTileset('polarized_prism')?.id).toBe(3);
    expect(findInstallmentForTileset('white_void')?.id).toBe(4);
    expect(findInstallmentForTileset('nonexistent_tileset')).toBeNull();
  });
});

describe('createInstallmentLoader', () => {
  test('lazy loading loads only the requested Installment and leaves others unloaded', async () => {
    const loader = createInstallmentLoader();
    expect(loader.getLoadedIds()).toEqual([]);
    expect(loader.getActiveId()).toBeNull();

    const bundle2 = await loader.load(2);
    expect(bundle2.manifest.id).toBe(2);
    expect(bundle2.loadedAtOrder).toBe(1);
    expect(bundle2.rosterModule).toHaveProperty('ACT2_ENEMY_KINDS');
    expect(bundle2.hazardsModule).toHaveProperty('ACT2_FOUNDRY_ZONE_IDS');

    expect(loader.isLoaded(2)).toBe(true);
    expect(loader.isLoaded(1)).toBe(false);
    expect(loader.isLoaded(3)).toBe(false);
    expect(loader.isLoaded(4)).toBe(false);
    expect(loader.isLoaded(5)).toBe(false);
    expect(loader.getLoadedIds()).toEqual([2]);
    expect(loader.getActiveId()).toBe(2);
  });

  test('loads each Installment roster module on demand', async () => {
    const loader = createInstallmentLoader();

    const b1 = await loader.load(1);
    expect(b1.rosterModule).toHaveProperty('SECTOR1_ENEMY_KINDS');
    expect(b1.hazardsModule).toBeUndefined();

    const b3 = await loader.load(3);
    expect(b3.rosterModule).toHaveProperty('ACT3_ENEMY_KINDS');

    const b4 = await loader.load(4);
    expect(b4.rosterModule).toHaveProperty('ACT4_ENEMY_KINDS');

    const b5 = await loader.load(5);
    expect(b5.rosterModule).toHaveProperty('ACT5_ENEMY_KINDS');

    expect(loader.getLoadedIds()).toEqual([1, 3, 4, 5]);
    expect(loader.isLoaded(2)).toBe(false);
    expect(loader.getActiveId()).toBe(5);
  });

  test('concurrent load(id) calls share one in-flight promise', async () => {
    const loader = createInstallmentLoader();

    const p1 = loader.load(3);
    const p2 = loader.load(3);
    expect(p1).toBe(p2);

    const [b1, b2] = await Promise.all([p1, p2]);
    expect(b1).toBe(b2);
    expect(b1.loadedAtOrder).toBe(1);
    expect(loader.getLoadedIds()).toEqual([3]);

    // Subsequent cached load returns the same bundle without bumping load order
    const b3 = await loader.load(3);
    expect(b3).toBe(b1);
    expect(b3.loadedAtOrder).toBe(1);
  });

  test('preload loads without changing activeId', async () => {
    const loader = createInstallmentLoader();
    await loader.load(1);
    expect(loader.getActiveId()).toBe(1);

    await loader.preload(2);
    expect(loader.isLoaded(2)).toBe(true);
    expect(loader.getActiveId()).toBe(1);
    expect(loader.getLoadedIds()).toEqual([1, 2]);
  });

  test('unloadExcept(activeId) evicts inactive Installments and triggers onEvict', async () => {
    const onEvict = vi.fn<(evictedId: InstallmentId) => void>();
    const loader = createInstallmentLoader({ onEvict });

    await loader.load(1);
    await loader.load(2);
    await loader.load(4);
    expect(loader.getLoadedIds()).toEqual([1, 2, 4]);
    expect(loader.getActiveId()).toBe(4);

    const evicted = loader.unloadExcept(4);
    expect(evicted).toEqual([1, 2]);
    expect(onEvict).toHaveBeenCalledTimes(2);
    expect(onEvict).toHaveBeenNthCalledWith(1, 1);
    expect(onEvict).toHaveBeenNthCalledWith(2, 2);

    expect(loader.getLoadedIds()).toEqual([4]);
    expect(loader.isLoaded(1)).toBe(false);
    expect(loader.isLoaded(2)).toBe(false);
    expect(loader.isLoaded(4)).toBe(true);
    expect(loader.getActiveId()).toBe(4);

    // Explicit unload of the active installment clears activeId and fires onEvict
    expect(loader.unload(4)).toBe(true);
    expect(loader.unload(4)).toBe(false);
    expect(onEvict).toHaveBeenCalledTimes(3);
    expect(onEvict).toHaveBeenLastCalledWith(4);
    expect(loader.getActiveId()).toBeNull();
    expect(loader.getLoadedIds()).toEqual([]);

    // Re-loading an evicted installment loads cleanly with a higher loadedAtOrder
    const reloaded = await loader.load(1);
    expect(reloaded.loadedAtOrder).toBe(4);
    expect(loader.isLoaded(1)).toBe(true);
  });
});
