import { findSectorForTileset, getSectorManifest, SECTOR_MANIFESTS } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle, SectorId, SectorLoader, SectorLoaderOptions } from './types';

export type {
  LoadedSectorBundle,
  SectorId,
  SectorLoader,
  SectorLoaderOptions,
  SectorManifest,
} from './types';
export { findSectorForTileset, getSectorManifest, SECTOR_MANIFESTS };

interface SectorChunkModule {
  readonly props: LoadedSectorBundle['props'];
  loadSectorBundle(loadedAtOrder?: number): Promise<LoadedSectorBundle>;
}

/**
 * Explicit switch-based dynamic import so Vite statically splits all 5 Sector chunks
 * (`sector1-*.js` .. `sector5-*.js`) without pulling Sectors II-V into boot.
 */
export function importSectorChunk(id: SectorId): Promise<SectorChunkModule> {
  switch (id) {
    case 1:
      return import('./sector1');
    case 2:
      return import('./sector2');
    case 3:
      return import('./sector3');
    case 4:
      return import('./sector4');
    case 5:
      return import('./sector5');
  }
}

/**
 * Creates a lazy-loading registry/loader for the 5 Sectors with in-flight deduplication
 * and explicit eviction hooks so inactive Sector bundles can be GC'd.
 */
export function createSectorLoader(options?: SectorLoaderOptions): SectorLoader {
  const loaded = new Map<SectorId, LoadedSectorBundle>();
  const inFlight = new Map<SectorId, Promise<LoadedSectorBundle>>();
  const epochs = new Map<SectorId, number>();
  let activeId: SectorId | null = null;
  let loadOrderCounter = 0;

  const loadInternal = (id: SectorId, markActive: boolean): Promise<LoadedSectorBundle> => {
    // Validate ID against the static manifest table before attempting a chunk import.
    getSectorManifest(id);
    if (markActive) {
      activeId = id;
    }

    const cached = loaded.get(id);
    if (cached) {
      return Promise.resolve(cached);
    }

    const pending = inFlight.get(id);
    if (pending) {
      return pending;
    }

    const requestEpoch = (epochs.get(id) ?? 0) + 1;
    epochs.set(id, requestEpoch);

    const promise = importSectorChunk(id)
      .then((chunk) => chunk.loadSectorBundle(++loadOrderCounter))
      .then((bundle) => {
        if (inFlight.get(id) === promise) {
          inFlight.delete(id);
        }
        if (epochs.get(id) === requestEpoch) {
          loaded.set(id, bundle);
        }
        return bundle;
      })
      .catch((err: unknown) => {
        if (inFlight.get(id) === promise) {
          inFlight.delete(id);
        }
        throw err;
      });

    inFlight.set(id, promise);
    return promise;
  };

  const unload = (id: SectorId): boolean => {
    const wasLoaded = loaded.delete(id);
    const wasInFlight = inFlight.delete(id);
    if (wasLoaded || wasInFlight) {
      epochs.set(id, (epochs.get(id) ?? 0) + 1);
    }
    if (activeId === id) {
      activeId = null;
    }
    if (wasLoaded) {
      options?.onEvict?.(id);
    }
    return wasLoaded;
  };

  const unloadExcept = (keepId: SectorId): SectorId[] => {
    getSectorManifest(keepId);
    const toEvict = new Set<SectorId>();
    for (const id of loaded.keys()) {
      if (id !== keepId) toEvict.add(id);
    }
    for (const id of inFlight.keys()) {
      if (id !== keepId) toEvict.add(id);
    }

    const evicted: SectorId[] = [];
    const sortedIds = Array.from(toEvict).sort((a, b) => a - b);
    for (const id of sortedIds) {
      if (unload(id)) {
        evicted.push(id);
      }
    }
    return evicted;
  };

  return {
    load(id: SectorId): Promise<LoadedSectorBundle> {
      return loadInternal(id, true);
    },
    async preload(id: SectorId): Promise<void> {
      await loadInternal(id, false);
    },
    unload,
    unloadExcept,
    getLoadedIds(): SectorId[] {
      return Array.from(loaded.keys()).sort((a, b) => a - b);
    },
    isLoaded(id: SectorId): boolean {
      return loaded.has(id);
    },
    getActiveId(): SectorId | null {
      return activeId;
    },
  };
}
