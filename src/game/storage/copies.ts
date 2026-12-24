import { parseSave } from '../../sim/save';
import { revisionKey } from './slotWriter';

/**
 * Rolling copies of the save of one character slot. Each copy names the character it belongs to, so it
 * can never be loaded into another one, whatever happened to the slot since.
 */

/** Play time between two copies, in seconds. */
export const COPY_INTERVAL = 300;
/** Time between two saves counts as play up to this; a longer gap means that the game was closed or paused. */
const MAX_GAP = 15;

export interface KeyStore {
  get(key: string): Promise<unknown>;
  /** Writes all entries in one transaction. */
  setMany(entries: [string, unknown][]): Promise<void>;
}

export interface SaveCopy {
  owner: string;
  /** Milliseconds since 1970. */
  savedAt: number;
  save: unknown;
}

interface PlayRecord {
  owner: string;
  savedAt: number;
  /** Seconds played since the newest copy. */
  sinceCopy: number;
}

export interface WrittenSave {
  slotKey: string;
  owner: string;
  /** What the slot held before; undefined when that was nothing or another character's save. */
  previous: unknown;
  current: unknown;
  savedAt: number;
}

export interface SaveCopies {
  /** Call after a save was written: takes a copy when one is due. */
  afterSave(written: WrittenSave): Promise<void>;
  /** The newest copy of this character that can be loaded. */
  newest(slotKey: string, owner: string): Promise<SaveCopy | null>;
  /** Removes the copies of a slot. */
  remove(slotKey: string): Promise<void>;
}

export const copyKeys = (slotKey: string) => [`${slotKey}.bak1`, `${slotKey}.bak2`] as const;
const playKey = (slotKey: string) => `${slotKey}.play`;

/** Entries that remove the copies of a slot and its revision, for a write that replaces the slot as well. */
export const copyRemovals = (slotKey: string): [string, unknown][] =>
  [...copyKeys(slotKey), playKey(slotKey), revisionKey(slotKey)].map((key) => [key, undefined]);

const ownedBy = <T extends { owner: string }>(raw: unknown, owner: string): T | null =>
  typeof raw === 'object' && raw !== null && (raw as T).owner === owner ? (raw as T) : null;

export function createSaveCopies(store: KeyStore): SaveCopies {
  // One job after the other: two saves in a row must not both take a copy.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const result = queue.then(job);
    queue = result.catch(() => {});
    return result;
  };

  /** Valid copies of this character, newest first. */
  const validCopies = async (slotKey: string, owner: string): Promise<SaveCopy[]> => {
    const raw = await Promise.all(copyKeys(slotKey).map((key) => store.get(key)));
    return raw
      .map((r) => ownedBy<SaveCopy>(r, owner))
      .filter((copy): copy is SaveCopy => copy !== null && parseSave(copy.save) !== null);
  };

  return {
    afterSave: ({ slotKey, owner, previous, current, savedAt }) =>
      enqueue(async () => {
        const last = ownedBy<PlayRecord>(await store.get(playKey(slotKey)), owner);
        const gap = last ? Math.min(MAX_GAP, Math.max(0, (savedAt - last.savedAt) / 1000)) : 0;
        const sinceCopy = (last?.sinceCopy ?? 0) + gap;
        const play = (seconds: number): [string, unknown] => [
          playKey(slotKey),
          { owner, savedAt, sinceCopy: seconds } satisfies PlayRecord,
        ];

        let copy: SaveCopy | null = null;
        if (!last || sinceCopy >= COPY_INTERVAL) {
          if (parseSave(previous)) copy = { owner, savedAt: last?.savedAt ?? savedAt, save: previous };
          // A character without any copy gets one at once.
          else if (!last && parseSave(current)) copy = { owner, savedAt, save: current };
        }
        if (!copy) {
          // Without a record the next save tries again.
          if (last) await store.setMany([play(sinceCopy)]);
          return;
        }
        // A copy that got damaged must not push out a good one.
        const [newest, oldest] = copyKeys(slotKey);
        const [kept] = await validCopies(slotKey, owner);
        await store.setMany([[newest, copy], [oldest, kept], play(0)]);
      }),
    newest: (slotKey, owner) => enqueue(async () => (await validCopies(slotKey, owner))[0] ?? null),
    remove: (slotKey) => enqueue(() => store.setMany(copyRemovals(slotKey))),
  };
}
