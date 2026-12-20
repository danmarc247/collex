import { findInstallmentForTileset, getInstallmentManifest, INSTALLMENT_MANIFESTS } from './manifests';
import type {
  InstallmentId,
  InstallmentLoader,
  InstallmentLoaderOptions,
  LoadedInstallmentBundle,
} from './types';

export type {
  InstallmentId,
  InstallmentLoader,
  InstallmentLoaderOptions,
  InstallmentManifest,
  LoadedInstallmentBundle,
} from './types';
export { findInstallmentForTileset, getInstallmentManifest, INSTALLMENT_MANIFESTS };

interface InstallmentChunkModule {
  loadInstallmentBundle(loadedAtOrder?: number): Promise<LoadedInstallmentBundle>;
}

/**
 * Explicit switch-based dynamic import so Vite statically splits all 5 Installment chunks
 * (`installment1-*.js` .. `installment5-*.js`) without pulling Installments II-V into boot.
 */
function importInstallmentChunk(id: InstallmentId): Promise<InstallmentChunkModule> {
  switch (id) {
    case 1:
      return import('./installment1');
    case 2:
      return import('./installment2');
    case 3:
      return import('./installment3');
    case 4:
      return import('./installment4');
    case 5:
      return import('./installment5');
  }
}

/**
 * Creates a lazy-loading registry/loader for the 5 Installments with in-flight deduplication
 * and explicit eviction hooks so inactive Installment bundles can be GC'd.
 */
export function createInstallmentLoader(options?: InstallmentLoaderOptions): InstallmentLoader {
  const loaded = new Map<InstallmentId, LoadedInstallmentBundle>();
  const inFlight = new Map<InstallmentId, Promise<LoadedInstallmentBundle>>();
  const epochs = new Map<InstallmentId, number>();
  let activeId: InstallmentId | null = null;
  let loadOrderCounter = 0;

  const loadInternal = (id: InstallmentId, markActive: boolean): Promise<LoadedInstallmentBundle> => {
    // Validate ID against the static manifest table before attempting a chunk import.
    getInstallmentManifest(id);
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

    const promise = importInstallmentChunk(id)
      .then((chunk) => chunk.loadInstallmentBundle(++loadOrderCounter))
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

  const unload = (id: InstallmentId): boolean => {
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

  const unloadExcept = (keepId: InstallmentId): InstallmentId[] => {
    getInstallmentManifest(keepId);
    const toEvict = new Set<InstallmentId>();
    for (const id of loaded.keys()) {
      if (id !== keepId) toEvict.add(id);
    }
    for (const id of inFlight.keys()) {
      if (id !== keepId) toEvict.add(id);
    }

    const evicted: InstallmentId[] = [];
    const sortedIds = Array.from(toEvict).sort((a, b) => a - b);
    for (const id of sortedIds) {
      if (unload(id)) {
        evicted.push(id);
      }
    }
    return evicted;
  };

  return {
    load(id: InstallmentId): Promise<LoadedInstallmentBundle> {
      return loadInternal(id, true);
    },
    async preload(id: InstallmentId): Promise<void> {
      await loadInternal(id, false);
    },
    unload,
    unloadExcept,
    getLoadedIds(): InstallmentId[] {
      return Array.from(loaded.keys()).sort((a, b) => a - b);
    },
    isLoaded(id: InstallmentId): boolean {
      return loaded.has(id);
    },
    getActiveId(): InstallmentId | null {
      return activeId;
    },
  };
}
