/**
 * Writes one character: save, story and revision in one transaction, so none of them is ever stored alone.
 * The revision names the page that wrote last. A page that loaded an older save is refused, whichever tab
 * is faster. IndexedDB runs writing transactions one after the other, also those of different tabs, so
 * the check cannot be overtaken and overlapping saves of one page end in the order they were asked for.
 */

/** What `createStore` of idb-keyval returns. */
export type SlotStore = <T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => T | PromiseLike<T>,
) => Promise<T>;

interface Revision {
  owner: string;
  /** The page that wrote it. */
  page: string;
  /** Different for every write. */
  token: string;
}

export interface SlotWrite {
  slotKey: string;
  /** The character that is saved; null where characters have no slots. */
  owner: string | null;
  /** Asked right before the write: a character can be deleted while its save waits. */
  isOwner(): boolean;
  save: unknown;
  story?: { key: string; state: string } | undefined;
}

export type WriteResult =
  /** `previous`: what the slot held before. */
  | { kind: 'stored'; previous: unknown }
  /** Another page has saved this character since; `newer` is its save. */
  | { kind: 'conflict'; newer: unknown }
  /** The character no longer exists. */
  | { kind: 'gone' };

export interface SlotWriter {
  /** Reads the save to load. From here on this page may replace exactly this save. */
  read(slotKey: string): Promise<unknown>;
  write(job: SlotWrite): Promise<WriteResult>;
}

export const revisionKey = (slotKey: string) => `${slotKey}.rev`;

export function createSlotWriter(open: () => SlotStore): SlotWriter {
  const page = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const loaded = new Map<string, string | undefined>();
  let writes = 0;

  const isNewer = (rev: Revision | undefined, slotKey: string, owner: string) =>
    rev?.owner === owner && rev.page !== page && rev.token !== loaded.get(slotKey);

  return {
    read: (slotKey) =>
      open()(
        'readonly',
        (store) =>
          new Promise<unknown>((resolve, reject) => {
            const revision = store.get(revisionKey(slotKey));
            const save = store.get(slotKey);
            revision.onerror = () => reject(revision.error);
            save.onerror = () => reject(save.error);
            save.onsuccess = () => {
              loaded.set(slotKey, (revision.result as Revision | undefined)?.token);
              resolve(save.result);
            };
          }),
      ),

    write: ({ slotKey, owner, isOwner, save, story }) =>
      open()(
        'readwrite',
        (store) =>
          new Promise<WriteResult>((resolve, reject) => {
            const tx = store.transaction;
            let result: WriteResult = { kind: 'gone' };
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(tx.error);
            const revision = store.get(revisionKey(slotKey));
            const current = store.get(slotKey);
            current.onsuccess = () => {
              if (!isOwner()) return;
              if (owner && isNewer(revision.result, slotKey, owner)) {
                result = { kind: 'conflict', newer: current.result };
                return;
              }
              try {
                store.put(save, slotKey);
                if (story) store.put(story.state, story.key);
                if (owner) {
                  const next: Revision = { owner, page, token: `${page}:${++writes}` };
                  store.put(next, revisionKey(slotKey));
                }
                result = { kind: 'stored', previous: current.result };
              } catch (reason) {
                // One value was refused: take back the others.
                reject(reason);
                tx.abort();
              }
            };
          }),
      ),
  };
}
