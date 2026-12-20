import { get, keys, set } from 'idb-keyval';
import { z } from 'zod';
import { markUsed } from '../engine/libraryRegistry';
import { DEFAULT_SETTINGS, type Settings } from './hud/state';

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

/** Raw save; the caller validates it with the simulation's parseSave(). */
export const loadRawSave = () => quiet<unknown>(() => get(SAVE_KEY), undefined);
export const storeSave = (save: unknown) => quiet(() => set(SAVE_KEY, save), undefined);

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
