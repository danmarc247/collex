import { del, get, keys, set } from 'idb-keyval';
import { z } from 'zod';
import { markUsed } from '../engine/libraryRegistry';
import { DEFAULT_SETTINGS, type Settings } from './hud/state';
import {
  getActiveRosterSlotIndex,
  isSlotFreshlyCreated,
  MAX_CHARACTER_SLOTS,
  markSlotFreshlyCreated,
  markSlotHasSave,
  type RosterStorageLike,
} from './rosterStorage';

/** Persistence in IndexedDB. Everything read back is validated before use. */
const SAVE_KEY = 'collex.save.v1';
const SETTINGS_KEY = 'collex.settings.v1';
const STORY_KEY = 'collex.story.v1';

const SettingsSchema = z.object({
  master: z.number().min(0).max(1),
  effects: z.number().min(0).max(1),
  ambience: z.number().min(0).max(1),
  reducedMotion: z.boolean(),
  subtitles: z.boolean(),
  combatText: z.boolean().default(true),
  enemyNameplates: z.boolean().default(true),
  textScale: z.number().min(0.5).max(2),
  quality: z.enum(['auto', 'minimal', 'low', 'mid', 'high', 'ultra']),
});

const quiet = async <T>(run: () => Promise<T>, fallback: T): Promise<T> => {
  markUsed('idb-keyval');
  try {
    return await run();
  } catch {
    return fallback; // private mode or blocked storage: play without saves
  }
};

export async function loadSettings(): Promise<Settings> {
  const raw = await quiet(() => get(SETTINGS_KEY), undefined);
  const parsed = SettingsSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return { ...DEFAULT_SETTINGS, reducedMotion: reduced };
}
export const storeSettings = (s: Settings) => quiet(() => set(SETTINGS_KEY, s), undefined);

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

/** Persists a raw save under a specific operative slot (0..5) and clears its freshly-created flag. */
export async function storeSaveForSlot(
  slotIndex: number,
  data: unknown,
  rosterStorage?: RosterStorageLike | null,
): Promise<void> {
  const key = saveKeyForSlot(slotIndex);
  const stored = await quiet(async () => {
    await set(key, data);
    return true;
  }, false);
  if (stored) {
    markSlotHasSave(slotIndex, rosterStorage);
  }
}

/** Deletes the raw save stored for a specific operative slot (0..5) and marks any occupied slot fresh. */
export async function clearSaveForSlot(
  slotIndex: number,
  rosterStorage?: RosterStorageLike | null,
): Promise<void> {
  const key = saveKeyForSlot(slotIndex);
  await quiet(() => del(key), undefined);
  markSlotFreshlyCreated(slotIndex, rosterStorage);
}

/** Raw save; routes to the active roster slot when one exists, with legacy fallback only for non-fresh slot 0. */
export async function loadRawSave(rosterStorage?: RosterStorageLike | null): Promise<unknown> {
  const activeSlot = getActiveRosterSlotIndex(rosterStorage);
  if (activeSlot === null) {
    return quiet<unknown>(() => get(SAVE_KEY), undefined);
  }
  if (isSlotFreshlyCreated(activeSlot, rosterStorage)) {
    return undefined;
  }
  const slotSave = await quiet<unknown>(() => get(saveKeyForSlot(activeSlot)), undefined);
  if (slotSave !== undefined) {
    return slotSave;
  }
  if (activeSlot === 0) {
    return quiet<unknown>(() => get(SAVE_KEY), undefined);
  }
  return undefined;
}

/** Stores a raw save under the active roster slot when one exists, or the legacy key otherwise. */
export async function storeSave(save: unknown, rosterStorage?: RosterStorageLike | null): Promise<void> {
  const activeSlot = getActiveRosterSlotIndex(rosterStorage);
  if (activeSlot !== null) {
    await storeSaveForSlot(activeSlot, save, rosterStorage);
    return;
  }
  await quiet(() => set(SAVE_KEY, save), undefined);
}

export const loadStory = async (): Promise<string | null> => {
  const raw = await quiet<unknown>(() => get(STORY_KEY), undefined);
  return typeof raw === 'string' ? raw : null;
};
export const storeStory = (state: string) => quiet(() => set(STORY_KEY, state), undefined);

/** Lists all keys in the default IndexedDB store (used by the Library Lab). */
export function listStorageKeys(): Promise<IDBValidKey[]> {
  markUsed('idb-keyval');
  return keys();
}
