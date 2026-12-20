import { keys } from 'idb-keyval';
import { markUsed } from '../../engine/libraryRegistry';

/** Lists all keys in the default IndexedDB store (used by the Library Lab). */
export function listStorageKeys(): Promise<IDBValidKey[]> {
  markUsed('idb-keyval');
  return keys();
}
