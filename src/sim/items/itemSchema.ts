/** Zod schemas and saved-item types shared by save serialization and stash persistence. */

import { z } from 'zod';
import { presentItemName } from './renamedItems';
import { type EffectId, ITEM_SLOTS, type Item, STAT_KEYS, WEAPON_CLASSES } from './types';

export const DEFAULT_ITEM_LOCKED = false;
export const DEFAULT_ITEM_GRANTED_SKILLS: readonly string[] = [];
/** Maximum traversal depth when collecting IDs across nested item sockets. */
export const MAX_ITEM_SOCKET_DEPTH = 8;

export interface ItemIdNode {
  readonly id: number;
  readonly sockets?: { readonly lens?: ItemIdNode | null; readonly cue?: ItemIdNode | null } | null;
}

function walkItemTreeIds(item: ItemIdNode | null | undefined, out: number[], depth: number): void {
  if (!item || depth >= MAX_ITEM_SOCKET_DEPTH) return;
  out.push(item.id);
  if (item.sockets) {
    walkItemTreeIds(item.sockets.lens, out, depth + 1);
    walkItemTreeIds(item.sockets.cue, out, depth + 1);
  }
}

/** Collects `item.id` and recursively any socketed `lens`/`cue` IDs (bounded by `MAX_ITEM_SOCKET_DEPTH`). */
export function collectItemTreeIds(item: ItemIdNode | null | undefined, out: number[] = []): number[] {
  walkItemTreeIds(item, out, 0);
  return out;
}

/** True when the item itself or any socketed lens/cue gem is locked. */
export function isItemOrSocketLocked(
  item:
    | {
        readonly locked?: boolean;
        readonly sockets?: {
          readonly lens?: { readonly locked?: boolean } | null;
          readonly cue?: { readonly locked?: boolean } | null;
        } | null;
      }
    | null
    | undefined,
): boolean {
  if (!item) return false;
  return item.locked === true || item.sockets?.lens?.locked === true || item.sockets?.cue?.locked === true;
}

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

const NameSchema = z.string().transform(presentItemName);

const AffixSchema = z.object({
  id: z.string(),
  stat: z.enum(STAT_KEYS),
  value: z.number().finite(),
  paradox: z.boolean(),
});

/** Older saves can have both marks. Protection takes precedence over salvage. */
function protectLockedItem(item: SavedItem): SavedItem {
  return item.locked && item.junk ? { ...item, junk: false } : item;
}

export const ItemSchema: z.ZodType<SavedItem> = z.lazy(() =>
  z
    .object({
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
      reserveAction: z.boolean().optional(),
      grantedSkills: z.array(z.string().min(1)).optional(),
    })
    .transform(protectLockedItem),
);

/** Resolve each socket from the validated tree without a second copy of the item schema. */
export function withItemDefaults(item: SavedItem): ResolvedSavedItem {
  return {
    ...protectLockedItem(item),
    locked: item.locked ?? DEFAULT_ITEM_LOCKED,
    grantedSkills: item.grantedSkills ?? [...DEFAULT_ITEM_GRANTED_SKILLS],
    sockets: item.sockets
      ? {
          lens: item.sockets.lens ? withItemDefaults(item.sockets.lens) : null,
          cue: item.sockets.cue ? withItemDefaults(item.sockets.cue) : null,
        }
      : null,
  };
}

export const SavedItemWithDefaultsSchema: z.ZodType<ResolvedSavedItem> =
  ItemSchema.transform(withItemDefaults);
