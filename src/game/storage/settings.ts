/** The settings format, and the copy in localStorage that can be read before IndexedDB is open. */
import { z } from 'zod';
import { parseBindings, parsePadBindings } from '../../engine/bindings';
import { getDefaultLocalStorage } from '../contracts/browserStorage';
import { DEFAULT_SETTINGS, type Settings } from '../contracts/hudState';
import { resolveSkinId } from '../contracts/skinRegistry';
import { parseLootFilter } from '../lootFilter';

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
  screenBreak: z.enum(['full', 'half', 'off']).default(DEFAULT_SETTINGS.screenBreak),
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
  gameSpeed: z.number().default(DEFAULT_SETTINGS.gameSpeed),
  pausePanels: z.boolean().default(DEFAULT_SETTINGS.pausePanels),
  attackToggle: z.boolean().default(DEFAULT_SETTINGS.attackToggle),
  aimAssist: z.boolean().default(DEFAULT_SETTINGS.aimAssist),
  quality: z.enum(['auto', 'minimal', 'low', 'mid', 'high', 'ultra']).default(DEFAULT_SETTINGS.quality),
  bindings: z.unknown().optional(),
  keybinds: z.unknown().optional(),
  padBindings: z.unknown().optional().transform(parsePadBindings),
});

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function osPrefers(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false;
}
const osPrefersReducedMotion = () => osPrefers('(prefers-reduced-motion: reduce)');

export function defaultSettingsForEnv(): Settings {
  const reduced = osPrefersReducedMotion();
  const uiSkin = osPrefers('(prefers-contrast: more), (forced-colors: active)')
    ? 'high-contrast-telemetry'
    : DEFAULT_SETTINGS.uiSkin;
  return { ...DEFAULT_SETTINGS, uiSkin, reducedMotion: reduced, reduceFlashing: reduced };
}

export function normalizeParsedSettings(data: z.infer<typeof SettingsSchema>): Settings {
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
    screenBreak: data.screenBreak,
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
    gameSpeed: clamp(data.gameSpeed, 0.5, 1),
    pausePanels: data.pausePanels,
    attackToggle: data.attackToggle,
    aimAssist: data.aimAssist,
    quality: data.quality,
  };
  return base;
}

function resolveLocalStorage(
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): Pick<Storage, 'getItem' | 'setItem'> | null {
  return storage === undefined ? getDefaultLocalStorage() : storage;
}

export function readUiOptionsFromLocalStorage(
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
