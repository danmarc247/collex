/** Zod schemas and saved-item types shared by save serialization and stash persistence. */

import { z } from 'zod';
import { type EffectId, ITEM_SLOTS, type Item, STAT_KEYS, WEAPON_CLASSES } from './types';

export const DEFAULT_ITEM_LOCKED = false;
export const DEFAULT_ITEM_GRANTED_SKILLS: readonly string[] = [];

export interface SavedItem extends Item {
  locked?: boolean;
  grantedSkills?: string[];
}

export interface ResolvedSavedItem extends Item {
  locked: boolean;
  grantedSkills: string[];
}

const TierSchema = z.literal([1, 2, 3, 4, 5, 6]);
const StatsSchema = z.partialRecord(z.enum(STAT_KEYS), z.number().finite());
/** Unknown effect ids are kept (the sim ignores them, the HUD shows them as text). */
const EffectSchema = z.custom<EffectId>((v) => typeof v === 'string' && v.length > 0 && v.length < 64);

/** Items keep their name in the save. An item saved under an earlier name shows its present one. */
const RENAMED_ITEMS: ReadonlyMap<string, string> = new Map([
  ['Stand-In\u2019s Sneakers', 'Proxy Frame\u2019s Sneakers'],
]);
const NameSchema = z.string().transform((name) => RENAMED_ITEMS.get(name) ?? name);

const AffixSchema = z.object({
  id: z.string(),
  stat: z.enum(STAT_KEYS),
  value: z.number().finite(),
  paradox: z.boolean(),
});

export const ItemSchema: z.ZodType<SavedItem> = z.lazy(() =>
  z.object({
    id: z.number().int().positive(),
    kind: z.enum([...ITEM_SLOTS, 'lens', 'cue', 'prop']),
    base: z.string(),
    name: NameSchema,
    tier: TierSchema,
    level: z.number().int().min(0),
    weaponClass: z.enum(WEAPON_CLASSES).nullable(),
    stats: StatsSchema,
    affixes: z.array(AffixSchema),
    effects: z.array(EffectSchema),
    sockets: z.object({ lens: ItemSchema.nullable(), cue: ItemSchema.nullable() }).nullable(),
    calibration: z.number().int().min(0).max(15),
    flavor: z.string(),
    value: z.number().finite().min(0),
    resale: z
      .object({ scrip: z.number().int().nonnegative(), tape: z.number().int().nonnegative() })
      .optional(),
    locked: z.boolean().optional(),
    junk: z.boolean().optional(),
    grantedSkills: z.array(z.string().min(1)).optional(),
  }),
);

export const SavedItemWithDefaultsSchema: z.ZodType<ResolvedSavedItem> = z.lazy(() =>
  z.object({
    id: z.number().int().positive(),
    kind: z.enum([...ITEM_SLOTS, 'lens', 'cue', 'prop']),
    base: z.string(),
    name: NameSchema,
    tier: TierSchema,
    level: z.number().int().min(0),
    weaponClass: z.enum(WEAPON_CLASSES).nullable(),
    stats: StatsSchema,
    affixes: z.array(AffixSchema),
    effects: z.array(EffectSchema),
    sockets: z
      .object({
        lens: SavedItemWithDefaultsSchema.nullable(),
        cue: SavedItemWithDefaultsSchema.nullable(),
      })
      .nullable(),
    calibration: z.number().int().min(0).max(15),
    flavor: z.string(),
    value: z.number().finite().min(0),
    resale: z
      .object({ scrip: z.number().int().nonnegative(), tape: z.number().int().nonnegative() })
      .optional(),
    locked: z.boolean().default(DEFAULT_ITEM_LOCKED),
    junk: z.boolean().optional(),
    grantedSkills: z.array(z.string().min(1)).default(() => []),
  }),
);
