import { createStore, del, delMany, get, keys, set, setMany, type UseStore } from 'idb-keyval';
import { markUsed } from '../../engine/libraryRegistry';
import { parseSave, salvageSave } from '../../sim/save';
import type { Settings } from '../contracts/hudState';
import { activeReview } from '../contracts/reviews';
import {
  createCharacterInSlot,
  createEmptyRoster,
  getActiveRosterSlotIndex,
  isSlotFreshlyCreated,
  MAX_CHARACTER_SLOTS,
  markSlotFreshlyCreated,
  markSlotHasSave,
  ROSTER_STORAGE_KEY,
  type RosterStorageLike,
  readRosterReadonly,
  rosterExists,
  saveRoster,
} from '../contracts/rosterStorage';
import { applyReducedMotionAttr, applyUiSkin } from '../contracts/skinRegistry';
import { registerStorageKeyLister } from '../contracts/storageProbe';
import { copyKeys, copyRemovals, createSaveCopies } from './copies';
import { type Recovery, unreadableSlot } from './recovery';
import {
  defaultSettingsForEnv,
  normalizeParsedSettings,
  readUiOptionsFromLocalStorage,
  SettingsSchema,
  storeUiOptionsSync,
} from './settings';
import { createSlotWriter } from './slotWriter';

export { saveOnLeave } from './leaveSave';
export type { Recovery } from './recovery';
export {
  loadUiOptionsSync,
  SettingsSchema,
  storeUiOptionsSync,
  UI_OPTIONS_STORAGE_KEY,
} from './settings';
export { claimSlot, type SlotClaim } from './slotClaim';
export { createTabNotice } from './tabNotice';

/** Persistence in localStorage (synchronous UI options) + IndexedDB (saves, story, legacy settings). */
const SAVE_KEY = 'collex.save.v1';
const SETTINGS_KEY = 'collex.settings.v1';
const STORY_KEY = 'collex.story.v1';

const quiet = async <T>(run: () => Promise<T>, fallback: T): Promise<T> => {
  if (activeReview) return fallback;
  markUsed('idb-keyval');
  try {
    return await run();
  } catch {
    return fallback; // private mode or blocked storage: play without saves
  }
};

export async function loadSettings(): Promise<Settings> {
  const fromLocal = readUiOptionsFromLocalStorage();
  if (fromLocal) {
    applyUiSkin(fromLocal.uiSkin);
    applyReducedMotionAttr(fromLocal.reducedMotion);
    return fromLocal;
  }
  const raw = await quiet(() => get(SETTINGS_KEY), undefined);
  const parsed = SettingsSchema.safeParse(raw);
  const resolved = parsed.success ? normalizeParsedSettings(parsed.data) : defaultSettingsForEnv();
  applyUiSkin(resolved.uiSkin);
  applyReducedMotionAttr(resolved.reducedMotion);
  return resolved;
}

/** True once settings were ever written: the first-start notice was confirmed, or the game was played before it. */
export async function hasStoredSettings(): Promise<boolean> {
  return (
    readUiOptionsFromLocalStorage() !== null ||
    (await quiet(() => get(SETTINGS_KEY), undefined)) !== undefined
  );
}

export const storeSettings = (s: Settings) => {
  storeUiOptionsSync(s);
  return quiet(() => set(SETTINGS_KEY, s), undefined);
};

/** Computes the IndexedDB save key for a roster slot (0..5), or the legacy single-slot key when null. */
export function saveKeyForSlot(slotIndex: number | null): string {
  if (slotIndex === null) {
    return SAVE_KEY;
  }
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_CHARACTER_SLOTS) {
    throw new RangeError(`slotIndex must be an integer between 0 and ${MAX_CHARACTER_SLOTS - 1}`);
  }
  return `collex:save:slot:${slotIndex}`;
}

const copies = createSaveCopies({ get: (key) => get<unknown>(key), setMany: (entries) => setMany(entries) });
let copiesOn = true;

let slotStore: UseStore | undefined;
/** The store that the functions of idb-keyval use, for transactions over several keys. */
const writer = createSlotWriter(() => {
  slotStore ??= createStore('keyval-store', 'keyval');
  return slotStore;
});

/** Test mode keeps no copies. */
export function disableSaveCopies(): void {
  copiesOn = false;
}

/** Names the character in a slot, so that its save and copies never reach another one. */
function slotOwner(slotIndex: number, rosterStorage?: RosterStorageLike | null): string | null {
  const slot = readRosterReadonly(rosterStorage).slots[slotIndex];
  return slot ? `${slot.id}|${slot.lastPlayedAt}` : null;
}

/** Forgets the copies of a slot. Call when its character is created or deleted. */
export const removeSaveCopies = (slotIndex: number): Promise<void> =>
  quiet(() => copies.remove(saveKeyForSlot(slotIndex)), undefined);

const storyKeyForSlot = (slotIndex: number | null) =>
  slotIndex === null ? STORY_KEY : `collex:story:slot:${slotIndex}`;

/** Loads the raw save stored for a specific operative slot (0..5). Freshly created slots always return undefined. */
export async function loadRawSaveForSlot(
  slotIndex: number,
  rosterStorage?: RosterStorageLike | null,
): Promise<unknown> {
  const key = saveKeyForSlot(slotIndex);
  if (isSlotFreshlyCreated(slotIndex, rosterStorage)) {
    return undefined;
  }
  return quiet<unknown>(() => get(key), undefined);
}

/** `gone`: the character was deleted. `newer`: another tab has saved it since; this save was refused. */
export type StoreResult = 'stored' | 'failed' | 'gone' | { newer: unknown };

/**
 * Writes the save of a slot (null: the key from before slots) and, when given, its story: both or none.
 * The write is asked for before this function returns, because the page may be closing.
 */
export async function storeCharacter(
  slotIndex: number | null,
  save: unknown,
  story?: string | null,
  rosterStorage?: RosterStorageLike | null,
): Promise<StoreResult> {
  const slotKey = saveKeyForSlot(slotIndex);
  const owned = () => (slotIndex === null ? null : slotOwner(slotIndex, rosterStorage));
  const owner = owned();
  const fresh = slotIndex !== null && isSlotFreshlyCreated(slotIndex, rosterStorage);
  const result = await quiet(
    () =>
      writer.write({
        slotKey,
        owner,
        isOwner: () => owned() === owner,
        save,
        story: story ? { key: storyKeyForSlot(slotIndex), state: story } : undefined,
      }),
    null,
  );
  if (!result) return 'failed';
  if (result.kind === 'conflict') return { newer: result.newer };
  // Once more: it may have been replaced while the transaction was closing.
  if (result.kind === 'gone' || owned() !== owner) return 'gone';
  if (slotIndex === null) return 'stored';
  markSlotHasSave(slotIndex, rosterStorage);
  if (!owner || !copiesOn) return 'stored';
  const previous = fresh ? undefined : result.previous;
  const written = { slotKey, owner, previous, current: save, savedAt: Date.now() };
  await quiet(() => copies.afterSave(written), undefined);
  return 'stored';
}

/** Persists a raw save under a specific operative slot (0..5) and clears its freshly-created flag. */
export const storeSaveForSlot = async (
  slotIndex: number,
  data: unknown,
  rosterStorage?: RosterStorageLike | null,
): Promise<boolean> => (await storeCharacter(slotIndex, data, null, rosterStorage)) === 'stored';

/** Deletes the raw save stored for a specific operative slot (0..5) and marks any occupied slot fresh. */
export async function clearSaveForSlot(
  slotIndex: number,
  rosterStorage?: RosterStorageLike | null,
): Promise<void> {
  const key = saveKeyForSlot(slotIndex);
  await quiet(() => del(key), undefined);
  await removeSaveCopies(slotIndex);
  markSlotFreshlyCreated(slotIndex, rosterStorage);
}

/**
 * A save from before the roster existed becomes the character in slot 1. Without this it had no slot,
 * so the title screen offered NEW GAME and started the tutorial with that save's items.
 */
export async function adoptLegacySave(rosterStorage?: RosterStorageLike | null): Promise<void> {
  if (rosterExists(rosterStorage)) return;
  const save = parseSave(await quiet<unknown>(() => get(SAVE_KEY), undefined));
  if (!save) return;
  saveRoster(
    createCharacterInSlot(createEmptyRoster(), 0, {
      unitLevel: save.run.level,
      sectorClearedCount: save.run.sectorsCleared,
      ...(save.chassisProfile ? { chassisProfile: save.chassisProfile } : {}),
      fresh: false,
    }),
    rosterStorage,
  );
}

/**
 * The save to load in place of one that is missing or cannot be read: the newest good copy. Without one
 * the unreadable data is put aside, because the new run that starts now will write to the slot.
 */
async function recoverSave(
  slotIndex: number,
  stored: unknown,
  notify: ((notice: Recovery) => void) | undefined,
  rosterStorage?: RosterStorageLike | null,
): Promise<unknown> {
  const owner = copiesOn ? slotOwner(slotIndex, rosterStorage) : null;
  if (!owner) return stored;
  const key = saveKeyForSlot(slotIndex);
  const copy = await quiet(() => copies.newest(key, owner), null);
  if (copy) {
    const restored = parseSave(copy.save);
    if (restored) notify?.({ kind: 'restored', level: restored.run.level, savedAt: copy.savedAt });
    return copy.save;
  }
  if (stored !== undefined) {
    const salvaged = salvageSave(stored);
    if (salvaged) {
      notify?.({ kind: 'restored', level: salvaged.run.level, savedAt: Date.now() });
      return salvaged;
    }
    if (notify) {
      const backups = await Promise.all(copyKeys(key).map((k) => quiet(() => get(k), undefined)));
      const raw = { current: stored, copies: backups.map((c) => (c?.owner && c.owner !== owner ? null : c)) };
      notify(unreadableSlot(slotIndex, owner, raw, () => removeSaveCopies(slotIndex), rosterStorage));
    } else await quiet(() => set(`${key}.unreadable`, stored), undefined);
  }
  return stored;
}

/** Raw save; routes to the active roster slot when one exists, with legacy fallback only for non-fresh slot 0. */
export async function loadRawSave(
  rosterStorage?: RosterStorageLike | null,
  notify?: (notice: Recovery) => void,
): Promise<unknown> {
  const activeSlot = getActiveRosterSlotIndex(rosterStorage);
  if (activeSlot === null) {
    return quiet<unknown>(() => get(SAVE_KEY), undefined);
  }
  if (isSlotFreshlyCreated(activeSlot, rosterStorage)) {
    return undefined;
  }
  let slotSave = await quiet<unknown>(() => writer.read(saveKeyForSlot(activeSlot)), undefined);
  if (!parseSave(slotSave)) slotSave = await recoverSave(activeSlot, slotSave, notify, rosterStorage);
  if (slotSave !== undefined) {
    return slotSave;
  }
  if (activeSlot === 0) {
    return quiet<unknown>(() => get(SAVE_KEY), undefined);
  }
  return undefined;
}

/** Stores a raw save under the active roster slot when one exists, or the legacy key otherwise. */
export async function storeSave(save: unknown, rosterStorage?: RosterStorageLike | null): Promise<boolean> {
  const slot = getActiveRosterSlotIndex(rosterStorage);
  return (await storeCharacter(slot, save, null, rosterStorage)) === 'stored';
}

/** Stored for a character that has not reached any story yet, so it gets nobody else's. */
export const NEW_STORY = 'new';

/** Slots created from this moment on never used the story that all slots once shared. */
const OWN_STORY_SINCE = Date.parse('2026-12-21T22:00:00Z');

/**
 * For a few hours on 21 Dec 2026 an autosave could replace a slot's story with ''. The story from before
 * is still under the shared key: give it back, unless the character was created after the shared key.
 */
async function ownsSharedStory(
  slotIndex: number,
  rosterStorage?: RosterStorageLike | null,
): Promise<boolean> {
  const createdAt = Date.parse(readRosterReadonly(rosterStorage).slots[slotIndex]?.lastPlayedAt ?? '');
  if (createdAt < OWN_STORY_SINCE) return true;
  if (slotIndex !== 0) return false;
  // The save from before the roster was moved to slot 1 that day; its character carries on its counters.
  const before = parseSave(await quiet<unknown>(() => get(SAVE_KEY), undefined))?.run;
  const now = parseSave(await quiet<unknown>(() => get(saveKeyForSlot(0)), undefined))?.run;
  return before !== undefined && now !== undefined && before.kills > 0 && now.kills >= before.kills;
}

async function loadStoryOfSlot(
  slot: number | null,
  rosterStorage?: RosterStorageLike | null,
): Promise<string | null> {
  if (slot !== null && isSlotFreshlyCreated(slot, rosterStorage)) return null;
  let raw = await quiet<unknown>(() => get(storyKeyForSlot(slot)), undefined);
  if (slot !== null && (raw === undefined || (raw === '' && (await ownsSharedStory(slot, rosterStorage))))) {
    raw = await quiet<unknown>(() => get(STORY_KEY), undefined);
  }
  return typeof raw === 'string' && raw !== '' && raw !== NEW_STORY ? raw : null;
}

/** Story progress of the active character. A new character has none; older slots shared one story. */
export const loadStory = (rosterStorage?: RosterStorageLike | null): Promise<string | null> =>
  loadStoryOfSlot(getActiveRosterSlotIndex(rosterStorage), rosterStorage);

export const storeStory = (state: string, slotIndex: number | null = null) =>
  quiet(() => set(storyKeyForSlot(slotIndex), state).then(() => true), false);

/** What IndexedDB holds for one character. */
export interface StoredCharacter {
  save: unknown;
  story: string | null;
}

/** Reads one slot for a backup. Rejects when the storage cannot be read, so no backup lacks a save unnoticed. */
export async function readStoredCharacter(
  slotIndex: number,
  rosterStorage?: RosterStorageLike | null,
): Promise<StoredCharacter> {
  if (activeReview || isSlotFreshlyCreated(slotIndex, rosterStorage)) return { save: null, story: null };
  let save = await get<unknown>(saveKeyForSlot(slotIndex));
  if (save === undefined && slotIndex === 0) save = await get<unknown>(SAVE_KEY);
  return { save: save ?? null, story: await loadStoryOfSlot(slotIndex, rosterStorage) };
}

/**
 * Replaces what all slots hold, in one transaction: either every slot is written or none. Returns the way
 * back, for a restore that fails later on.
 */
export async function writeStoredCharacters(
  characters: readonly (StoredCharacter | null)[],
): Promise<() => Promise<void>> {
  markUsed('idb-keyval');
  if (activeReview) throw new Error('Review cannot restore backups');
  const entries = characters.flatMap((c, slot): [string, unknown][] => [
    [saveKeyForSlot(slot), c?.save ?? undefined],
    [storyKeyForSlot(slot), c ? (c.story ?? NEW_STORY) : undefined],
    ...copyRemovals(saveKeyForSlot(slot)),
  ]);
  const before = await Promise.all(
    entries.map(async ([key]): Promise<[string, unknown]> => [key, await get<unknown>(key)]),
  );
  await setMany(entries);
  return () => setMany(before);
}

/** Lists all keys in the default IndexedDB store (used by the Library Lab); none when storage is blocked. */
export function listStorageKeys(): Promise<IDBValidKey[]> {
  return quiet<IDBValidKey[]>(() => keys(), []);
}

registerStorageKeyLister(listStorageKeys);

export const RESET_MARKER = 'collex.characterReset.2026-12-22';

/** Retire the pre-class-start roster once, before the old single save can be adopted. */
export async function resetOldCharacters(storage?: RosterStorageLike, db?: UseStore): Promise<void> {
  try {
    if (activeReview) return;
    const local = storage ?? window.localStorage;
    if (local.getItem(RESET_MARKER) === '1' || !local.removeItem) return;
    // Reserve room for the marker before deleting anything. A failed transaction can retry.
    local.setItem(RESET_MARKER, 'pending');
    const keys = [saveKeyForSlot(null), storyKeyForSlot(null)];
    for (let i = 0; i < MAX_CHARACTER_SLOTS; i++) {
      const save = saveKeyForSlot(i);
      keys.push(save, storyKeyForSlot(i), ...copyRemovals(save).map(([key]) => key));
    }
    await delMany(keys, db);
    local.removeItem(ROSTER_STORAGE_KEY);
    local.setItem(RESET_MARKER, '1');
  } catch {
    // Blocked browser storage must not prevent a session without saves.
  }
}
