import { del, delMany, get, keys, set, setMany, type UseStore } from 'idb-keyval';
import { z } from 'zod';
import { parseBindings, parsePadBindings } from '../engine/bindings';
import { markUsed } from '../engine/libraryRegistry';
import { parseSave } from '../sim/save';
import { getDefaultLocalStorage } from './contracts/browserStorage';
import { activeReview } from './contracts/reviews';
import { registerStorageKeyLister } from './contracts/storageProbe';
import { applyReducedMotionAttr, applyUiSkin, resolveSkinId } from './hud/skinRegistry';
import { DEFAULT_SETTINGS, type Settings } from './hud/state';
import { effectiveScale, hudViewScale } from './hud/viewportScale';
import { parseLootFilter } from './lootFilter';
import {
  createCharacterInSlot,
  createEmptyRoster,
  getActiveRosterSlotIndex,
  isSlotFreshlyCreated,
  loadRoster,
  MAX_CHARACTER_SLOTS,
  markSlotFreshlyCreated,
  markSlotHasSave,
  ROSTER_STORAGE_KEY,
  type RosterStorageLike,
  rosterExists,
  saveRoster,
} from './rosterStorage';
import { copyKeys, copyRemovals, createSaveCopies } from './storage/copies';
import { type Recovery, unreadableSlot } from './storage/recovery';

/** Persistence in localStorage (synchronous UI options) + IndexedDB (saves, story, legacy settings). */
const SAVE_KEY = 'collex.save.v1';
const SETTINGS_KEY = 'collex.settings.v1';
const STORY_KEY = 'collex.story.v1';

export const UI_OPTIONS_STORAGE_KEY = 'collex.uiOptions.v1';

export const SettingsSchema = z.object({
  lootFilter: z.unknown().optional().transform(parseLootFilter),
  master: z.number().min(0).max(1).default(DEFAULT_SETTINGS.master),
  effects: z.number().min(0).max(1).default(DEFAULT_SETTINGS.effects),
  ambience: z.number().min(0).max(1).default(DEFAULT_SETTINGS.ambience),
  music: z.number().min(0).max(1).default(DEFAULT_SETTINGS.music),
  muted: z.boolean().default(DEFAULT_SETTINGS.muted),
  shakeScale: z.number().default(DEFAULT_SETTINGS.shakeScale),
  flashScale: z.number().default(DEFAULT_SETTINGS.flashScale),
  reducedMotion: z.boolean().default(DEFAULT_SETTINGS.reducedMotion),
  /** Missing in settings from before this option: then the OS preference decides, as on a first start. */
  reduceFlashing: z.boolean().optional(),
  subtitles: z.boolean().default(DEFAULT_SETTINGS.subtitles),
  combatText: z.boolean().default(DEFAULT_SETTINGS.combatText),
  paintDecay: z.enum(['off', 'slow', 'fast']).default(DEFAULT_SETTINGS.paintDecay),
  hubNameplates: z.enum(['always', 'contextual']).default(DEFAULT_SETTINGS.hubNameplates),
  enemyNameplates: z.boolean().default(DEFAULT_SETTINGS.enemyNameplates),
  uiScale: z.union([z.literal('auto'), z.number().min(0.8).max(2).multipleOf(0.1)]).default('auto'),
  textScale: z.number().min(0.5).max(2).default(DEFAULT_SETTINGS.textScale),
  hudScale: z.number().min(0.85).max(1.3).optional(),
  uiSkin: z.string().min(1).default(DEFAULT_SETTINGS.uiSkin),
  compactHud: z.boolean().default(DEFAULT_SETTINGS.compactHud),
  hudAutoFade: z.boolean().default(DEFAULT_SETTINGS.hudAutoFade),
  minimapOpacity: z.number().min(0.2).max(1).default(DEFAULT_SETTINGS.minimapOpacity),
  autoPickupScrip: z.boolean().default(DEFAULT_SETTINGS.autoPickupScrip),
  quality: z.enum(['auto', 'minimal', 'low', 'mid', 'high', 'ultra']).default(DEFAULT_SETTINGS.quality),
  bindings: z.unknown().optional(),
  keybinds: z.unknown().optional(),
  padBindings: z.unknown().optional().transform(parsePadBindings),
});

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function osPrefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

function defaultSettingsForEnv(): Settings {
  const reduced = osPrefersReducedMotion();
  return { ...DEFAULT_SETTINGS, reducedMotion: reduced, reduceFlashing: reduced };
}

function normalizeParsedSettings(data: z.infer<typeof SettingsSchema>): Settings {
  const hudScale = clamp(data.hudScale ?? data.textScale, 0.85, 1.3);
  const base: Settings = {
    bindings: parseBindings(data.bindings ?? data.keybinds),
    padBindings: data.padBindings,
    lootFilter: data.lootFilter,
    master: data.master,
    effects: data.effects,
    ambience: data.ambience,
    music: data.music,
    muted: data.muted,
    reducedMotion: data.reducedMotion,
    shakeScale: clamp(data.shakeScale, 0, 1),
    flashScale: clamp(data.flashScale, 0, 1),
    reduceFlashing: data.reduceFlashing ?? osPrefersReducedMotion(),
    subtitles: data.subtitles,
    combatText: data.combatText,
    paintDecay: data.paintDecay,
    hubNameplates: data.hubNameplates,
    enemyNameplates: data.enemyNameplates,
    uiScale: data.uiScale,
    textScale: hudScale,
    hudScale,
    uiSkin: resolveSkinId(data.uiSkin),
    compactHud: data.compactHud,
    hudAutoFade: data.hudAutoFade,
    minimapOpacity: clamp(data.minimapOpacity, 0.2, 1),
    autoPickupScrip: data.autoPickupScrip,
    quality: data.quality,
  };
  return base;
}

function resolveLocalStorage(
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): Pick<Storage, 'getItem' | 'setItem'> | null {
  return storage === undefined ? getDefaultLocalStorage() : storage;
}

function readUiOptionsFromLocalStorage(
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): Settings | null {
  const store = resolveLocalStorage(storage);
  if (!store) return null;
  try {
    const rawText = store.getItem(UI_OPTIONS_STORAGE_KEY);
    if (!rawText) return null;
    const raw: unknown = JSON.parse(rawText);
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    const parsed = SettingsSchema.safeParse(raw);
    return parsed.success ? normalizeParsedSettings(parsed.data) : null;
  } catch {
    return null;
  }
}

/**
 * Synchronously loads and validates UI options from `localStorage` (`collex.uiOptions.v1`).
 * Falls back safely to `DEFAULT_SETTINGS` when storage is missing, unavailable, or corrupted.
 */
export function loadUiOptionsSync(storage?: Pick<Storage, 'getItem' | 'setItem'> | null): Settings {
  return readUiOptionsFromLocalStorage(storage) ?? defaultSettingsForEnv();
}

/** Synchronously persists UI options to `localStorage` (`collex.uiOptions.v1`). */
export function storeUiOptionsSync(
  s: Settings,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): boolean {
  const store = resolveLocalStorage(storage);
  if (!store) return false;
  try {
    const parsed = SettingsSchema.safeParse(s);
    const normalized = parsed.success ? normalizeParsedSettings(parsed.data) : s;
    store.setItem(UI_OPTIONS_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads UI options synchronously and applies skin, scale, and reduced-motion attributes to
 * `document.documentElement` before the first rendered frame (zero theme flicker).
 */
export function applyBootUiOptions(
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
  doc?: Document,
): Settings {
  const opts = loadUiOptionsSync(storage);
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  applyUiSkin(opts.uiSkin, targetDoc);
  applyReducedMotionAttr(opts.reducedMotion, targetDoc);
  const style = targetDoc?.documentElement?.style;
  if (style && typeof style.setProperty === 'function') {
    const win = targetDoc?.defaultView;
    const view = win ? hudViewScale(win.innerWidth, win.innerHeight) : 1;
    const scale = String(effectiveScale(view, opts.uiScale, opts.hudScale));
    style.setProperty('--hud-scale', scale);
    style.setProperty('--ui-hud-scale', scale);
  }
  return opts;
}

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

/** Test mode keeps no copies. */
export function disableSaveCopies(): void {
  copiesOn = false;
}

/** Names the character in a slot, so that its copies never reach another one. */
function copyOwner(slotIndex: number, rosterStorage?: RosterStorageLike | null): string | null {
  const slot = copiesOn ? loadRoster(rosterStorage).slots[slotIndex] : null;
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

/** Persists a raw save under a specific operative slot (0..5) and clears its freshly-created flag. */
export async function storeSaveForSlot(
  slotIndex: number,
  data: unknown,
  rosterStorage?: RosterStorageLike | null,
): Promise<boolean> {
  const key = saveKeyForSlot(slotIndex);
  const owner = copyOwner(slotIndex, rosterStorage);
  const fresh = isSlotFreshlyCreated(slotIndex, rosterStorage);
  // Asked for before the write below, so it still gets the old save. Nothing waits for it: a write
  // that starts while the page closes must not come second.
  const before = owner && !fresh ? quiet<unknown>(() => get(key), undefined) : undefined;
  const stored = await quiet(async () => {
    await set(key, data);
    return true;
  }, false);
  // A deleted character may have been replaced while IndexedDB was writing.
  if (!stored || owner !== copyOwner(slotIndex, rosterStorage)) return false;
  markSlotHasSave(slotIndex, rosterStorage);
  if (!owner) return true;
  const written = { slotKey: key, owner, previous: await before, current: data, savedAt: Date.now() };
  await quiet(() => copies.afterSave(written), undefined);
  return true;
}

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
  const owner = copyOwner(slotIndex, rosterStorage);
  if (!owner) return stored;
  const key = saveKeyForSlot(slotIndex);
  const copy = await quiet(() => copies.newest(key, owner), null);
  if (copy) {
    const restored = parseSave(copy.save);
    if (restored) notify?.({ kind: 'restored', level: restored.run.level, savedAt: copy.savedAt });
    return copy.save;
  }
  if (stored !== undefined) {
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
  let slotSave = await quiet<unknown>(() => get(saveKeyForSlot(activeSlot)), undefined);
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
  const activeSlot = getActiveRosterSlotIndex(rosterStorage);
  if (activeSlot !== null) {
    return storeSaveForSlot(activeSlot, save, rosterStorage);
  }
  return quiet(() => set(SAVE_KEY, save).then(() => true), false);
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
  const createdAt = Date.parse(loadRoster(rosterStorage).slots[slotIndex]?.lastPlayedAt ?? '');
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

/** Replaces what all slots hold, in one transaction: either every slot is written or none. */
export function writeStoredCharacters(characters: readonly (StoredCharacter | null)[]): Promise<void> {
  markUsed('idb-keyval');
  if (activeReview) return Promise.reject(new Error('Review cannot restore backups'));
  return setMany(
    characters.flatMap((c, slot): [string, unknown][] => [
      [saveKeyForSlot(slot), c?.save ?? undefined],
      [storyKeyForSlot(slot), c ? (c.story ?? NEW_STORY) : undefined],
      ...copyRemovals(saveKeyForSlot(slot)),
    ]),
  );
}

/** Lists all keys in the default IndexedDB store (used by the Library Lab). */
export function listStorageKeys(): Promise<IDBValidKey[]> {
  markUsed('idb-keyval');
  if (activeReview) return Promise.resolve([]);
  return keys();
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
