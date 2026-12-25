/** Stash, loadouts, skill slots and weapon rack of a character. */
import { z } from 'zod';
import type { LoadoutPreset, StashState } from '../../economy';
import {
  collectItemTreeIds,
  ItemSchema,
  type SavedItem,
  WeaponRackSchema,
  type WeaponRackState,
} from '../../items';

const STASH_TABS = 3;
const STASH_SLOTS_PER_TAB = 40;
const LOADOUT_PRESET_COUNT = 3;

function createEmptyStashTabs(): (SavedItem | null)[][] {
  return Array.from({ length: STASH_TABS }, () => Array.from({ length: STASH_SLOTS_PER_TAB }, () => null));
}

export function createDefaultStash(): StashState {
  return { activeTab: 0, tabs: createEmptyStashTabs() };
}

export function createDefaultLoadouts(): (LoadoutPreset | null)[] {
  return Array.from({ length: LOADOUT_PRESET_COUNT }, () => null);
}

/** Collects all item and socketed gem IDs across every stash tab and slot. */
export function collectStashIds(tabs: readonly (readonly (SavedItem | null)[])[]): number[] {
  const ids: number[] = [];
  for (const tab of tabs) {
    for (const slot of tab) {
      collectItemTreeIds(slot, ids);
    }
  }
  return ids;
}

const StashTabSaveSchema = z.array(ItemSchema.nullable()).length(STASH_SLOTS_PER_TAB);

// Mirrors StashDataSchema without a runtime import cycle back through economy/stash.ts.
export const StashSaveSchema: z.ZodType<StashState> = z
  .object({
    activeTab: z
      .number()
      .int()
      .min(0)
      .max(STASH_TABS - 1)
      .default(0),
    tabs: z.array(StashTabSaveSchema).length(STASH_TABS).default(createEmptyStashTabs),
  })
  .refine(
    (s) => {
      const ids = collectStashIds(s.tabs);
      return new Set(ids).size === ids.length;
    },
    { error: 'stashed item ids must be unique across all tabs' },
  );

export const SkillSlotBindingsSaveSchema = z.tuple([
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
]);

const EquippedItemIdsSaveSchema = z.object({
  weapon: z.number().int().positive().nullable(),
  head: z.number().int().positive().nullable(),
  chest: z.number().int().positive().nullable(),
  gloves: z.number().int().positive().nullable(),
  boots: z.number().int().positive().nullable(),
  lanyard: z.number().int().positive().nullable(),
});

const LoadoutPresetSaveSchema: z.ZodType<LoadoutPreset> = z.object({
  slot: z
    .number()
    .int()
    .min(0)
    .max(LOADOUT_PRESET_COUNT - 1),
  name: z.string().trim().min(1).max(32),
  equipped: EquippedItemIdsSaveSchema,
  skills: SkillSlotBindingsSaveSchema,
});

// Mirrors LoadoutPresetsSchema without importing economy/loadouts.ts -> economy/stash.ts -> save.ts.
export const LoadoutsSaveSchema: z.ZodType<(LoadoutPreset | null)[]> = z
  .array(LoadoutPresetSaveSchema.nullable())
  .length(LOADOUT_PRESET_COUNT);

// Wraps WeaponRackSchema so an omitted `weaponRack` key stays absent while provided objects still prefault.
export const WeaponRackSaveSchema: z.ZodType<WeaponRackState> = z.unknown().transform((v, ctx) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    ctx.addIssue({ code: 'custom', message: 'Expected weaponRack object' });
    return z.NEVER;
  }
  const parsed = WeaponRackSchema.safeParse(v);
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
    return z.NEVER;
  }
  return parsed.data;
});
