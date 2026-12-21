/** Pure read-only storage probe contract (used by the Library Lab via `src/game/storage.ts`). */
export type StorageKeyListFn = () => Promise<IDBValidKey[]>;
