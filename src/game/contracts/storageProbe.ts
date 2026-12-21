/** Pure read-only storage probe contract (used by the Library Lab via `src/game/storage.ts`). */
export type StorageKeyListFn = () => Promise<IDBValidKey[]>;

let storageKeyLister: StorageKeyListFn | null = null;

/** Registers the concrete IndexedDB key lister from `src/game/storage.ts` without introducing a `game <-> game/hud` cycle. */
export function registerStorageKeyLister(fn: StorageKeyListFn): void {
  storageKeyLister = fn;
}

/** Lists all keys in the default IndexedDB store via the registered probe. */
export function listStorageKeys(): Promise<IDBValidKey[]> {
  if (!storageKeyLister) {
    return Promise.reject(new Error('Storage key lister has not been registered.'));
  }
  return storageKeyLister();
}
