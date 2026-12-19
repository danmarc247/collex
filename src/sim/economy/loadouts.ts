import { z } from 'zod';
import { equip, unequip } from '../items/inventory';
import { INVENTORY_CAPACITY, type InventoryState, ITEM_SLOTS, type ItemSlot } from '../items/types';
import { findInStash, type StashState } from './stash';

/** Number of quick-swap loadout preset slots at the Calibration Bench. */
export const LOADOUT_PRESET_COUNT = 3;
/** Number of active skill bar slots (1-2-3-4). */
export const SKILL_SLOT_COUNT = 4;

export type SkillSlotBindings = [string | null, string | null, string | null, string | null];
export type EquippedItemIds = Record<ItemSlot, number | null>;

export interface LoadoutPreset {
  slot: number;
  name: string;
  equipped: EquippedItemIds;
  skills: SkillSlotBindings;
}

export const SkillSlotBindingsSchema = z.tuple([
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
]);

export const EquippedItemIdsSchema: z.ZodType<EquippedItemIds> = z.object({
  weapon: z.number().int().positive().nullable(),
  head: z.number().int().positive().nullable(),
  chest: z.number().int().positive().nullable(),
  gloves: z.number().int().positive().nullable(),
  boots: z.number().int().positive().nullable(),
  lanyard: z.number().int().positive().nullable(),
});

export const LoadoutPresetSchema: z.ZodType<LoadoutPreset> = z.object({
  slot: z
    .number()
    .int()
    .min(0)
    .max(LOADOUT_PRESET_COUNT - 1),
  name: z.string().trim().min(1).max(32),
  equipped: EquippedItemIdsSchema,
  skills: SkillSlotBindingsSchema,
});

export function createEmptyLoadouts(): (LoadoutPreset | null)[] {
  return Array.from({ length: LOADOUT_PRESET_COUNT }, () => null);
}

export const LoadoutPresetsSchema: z.ZodType<(LoadoutPreset | null)[]> = z
  .array(LoadoutPresetSchema.nullable())
  .length(LOADOUT_PRESET_COUNT)
  .default(createEmptyLoadouts);

export function parseLoadoutPresets(raw: unknown): (LoadoutPreset | null)[] {
  if (raw === undefined || raw === null) return createEmptyLoadouts();
  const parsed = LoadoutPresetsSchema.safeParse(raw);
  return parsed.success ? parsed.data : createEmptyLoadouts();
}

export function normalizeSkillBindings(skills?: readonly (string | null)[]): SkillSlotBindings {
  const s = skills ?? [];
  const norm = (idx: number): string | null => {
    const val = s[idx];
    return typeof val === 'string' && val.trim().length > 0 ? val : null;
  };
  return [norm(0), norm(1), norm(2), norm(3)];
}

function isValidPresetSlot(slot: number): boolean {
  return Number.isInteger(slot) && slot >= 0 && slot < LOADOUT_PRESET_COUNT;
}

export interface SaveLoadoutOptions {
  name?: string;
  skills?: readonly (string | null)[];
}

export type SaveLoadoutResult = { ok: true; preset: LoadoutPreset } | { ok: false; reason: 'invalid_slot' };

/**
 * Records the currently equipped gear IDs and 1-2-3-4 skill slot assignments
 * into one of the 3 named preset slots.
 */
export function saveLoadoutPreset(
  presets: (LoadoutPreset | null)[],
  slot: number,
  inv: InventoryState,
  opts: SaveLoadoutOptions = {},
): SaveLoadoutResult {
  if (!isValidPresetSlot(slot)) return { ok: false, reason: 'invalid_slot' };

  const existing = presets[slot];
  const rawName = opts.name?.trim();
  const name = (rawName && rawName.length > 0 ? rawName : (existing?.name ?? `Preset ${slot + 1}`)).slice(
    0,
    32,
  );

  const equipped: EquippedItemIds = {
    weapon: inv.equipped.weapon?.id ?? null,
    head: inv.equipped.head?.id ?? null,
    chest: inv.equipped.chest?.id ?? null,
    gloves: inv.equipped.gloves?.id ?? null,
    boots: inv.equipped.boots?.id ?? null,
    lanyard: inv.equipped.lanyard?.id ?? null,
  };

  const preset: LoadoutPreset = {
    slot,
    name,
    equipped,
    skills: normalizeSkillBindings(opts.skills),
  };
  presets[slot] = preset;
  return { ok: true, preset };
}

export interface MissingLoadoutItem {
  slot: ItemSlot;
  itemId: number;
  status: 'stashed' | 'missing';
  stashLocation?: { tab: number; slot: number };
}

export interface ApplyLoadoutOptions {
  stash?: StashState;
}

export interface ApplyLoadoutResult {
  ok: boolean;
  reason?: 'invalid_slot' | 'empty_preset';
  equippedSlots: ItemSlot[];
  unequippedSlots: ItemSlot[];
  missingItems: MissingLoadoutItem[];
  warnings: string[];
  skills: SkillSlotBindings;
}

function emptyApplyResult(reason: 'invalid_slot' | 'empty_preset', warning: string): ApplyLoadoutResult {
  return {
    ok: false,
    reason,
    equippedSlots: [],
    unequippedSlots: [],
    missingItems: [],
    warnings: [warning],
    skills: [null, null, null, null],
  };
}

function applyPresetObject(
  preset: LoadoutPreset | null | undefined,
  inv: InventoryState,
  opts: ApplyLoadoutOptions = {},
): ApplyLoadoutResult {
  if (!preset) return emptyApplyResult('empty_preset', 'Loadout preset slot is empty');

  const equippedSlots: ItemSlot[] = [];
  const unequippedSlots: ItemSlot[] = [];
  const missingItems: MissingLoadoutItem[] = [];
  const warnings: string[] = [];

  for (const slot of ITEM_SLOTS) {
    const targetId = preset.equipped[slot];
    const current = inv.equipped[slot];

    if (targetId === null) {
      if (current !== null) {
        if (inv.items.length >= INVENTORY_CAPACITY) {
          warnings.push(`Cannot unequip ${slot} (#${current.id}): inventory is full`);
        } else if (unequip(inv, slot)) {
          unequippedSlots.push(slot);
        }
      }
      continue;
    }

    if (current?.id === targetId) {
      equippedSlots.push(slot);
      continue;
    }

    const bagItem = inv.items.find((it) => it.id === targetId);
    if (bagItem) {
      if (bagItem.kind !== slot) {
        missingItems.push({ slot, itemId: targetId, status: 'missing' });
        warnings.push(`Item #${targetId} has incompatible kind '${bagItem.kind}' for ${slot}`);
      } else if (equip(inv, targetId)) {
        equippedSlots.push(slot);
      }
      continue;
    }

    const stashed = opts.stash ? findInStash(opts.stash, targetId) : null;
    if (stashed) {
      missingItems.push({
        slot,
        itemId: targetId,
        status: 'stashed',
        stashLocation: { tab: stashed.tab, slot: stashed.slot },
      });
      warnings.push(
        `Item #${targetId} for ${slot} is currently in stash (tab ${stashed.tab + 1}, slot ${stashed.slot + 1})`,
      );
    } else {
      missingItems.push({ slot, itemId: targetId, status: 'missing' });
      warnings.push(`Item #${targetId} for ${slot} is missing (scrapped or sold)`);
    }
  }

  return {
    ok: true,
    equippedSlots,
    unequippedSlots,
    missingItems,
    warnings,
    skills: normalizeSkillBindings(preset.skills),
  };
}

/**
 * Applies a saved loadout preset by slot index (in a presets array) or directly from a LoadoutPreset object.
 * Equips all available items, updates skill bindings, and reports missing/stashed items without throwing.
 */
export function applyLoadoutPreset(
  presets: readonly (LoadoutPreset | null)[],
  slot: number,
  inv: InventoryState,
  opts?: ApplyLoadoutOptions,
): ApplyLoadoutResult;
export function applyLoadoutPreset(
  preset: LoadoutPreset | null | undefined,
  inv: InventoryState,
  opts?: ApplyLoadoutOptions,
): ApplyLoadoutResult;
export function applyLoadoutPreset(
  presetOrPresets: readonly (LoadoutPreset | null)[] | LoadoutPreset | null | undefined,
  slotOrInv: number | InventoryState,
  invOrOpts?: InventoryState | ApplyLoadoutOptions,
  maybeOpts?: ApplyLoadoutOptions,
): ApplyLoadoutResult {
  if (Array.isArray(presetOrPresets)) {
    const slot = slotOrInv as number;
    const inv = invOrOpts as InventoryState;
    if (!isValidPresetSlot(slot)) {
      return emptyApplyResult('invalid_slot', `Invalid loadout preset slot: ${String(slot)}`);
    }
    return applyPresetObject(presetOrPresets[slot], inv, maybeOpts);
  }
  const inv = slotOrInv as InventoryState;
  const opts = invOrOpts as ApplyLoadoutOptions | undefined;
  return applyPresetObject(presetOrPresets as LoadoutPreset | null | undefined, inv, opts);
}
