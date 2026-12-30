/** Zod schemas and saved-item types shared by save serialization and stash persistence. */

import { z } from 'zod';
import { presentItemName } from './renamedItems';
import { MAX_LEVEL } from './tuning';
import {
  DRAWBACK_IDS,
  type EffectId,
  ITEM_SLOTS,
  type Item,
  OVERCLOCK_IDS,
  SKILL_CHANGE_IDS,
  STAT_KEYS,
  WEAPON_CLASSES,
} from './types';
import { upgradeGear } from './upgradeGear';
import { REJECTS_BEFORE_CHOICE } from './workshopRules';

export const DEFAULT_ITEM_LOCKED = false;
export const DEFAULT_ITEM_GRANTED_SKILLS: readonly string[] = [];
/** Maximum traversal depth when collecting IDs across nested item sockets. */
export const MAX_ITEM_SOCKET_DEPTH = 8;
export const MAX_ITEM_VALUE = 1_000_000;
export const MAX_ITEM_STAT_ABS = 100_000;
export const MAX_ITEM_AFFIXES = 12;
export const MAX_ITEM_EFFECTS = 16;
export const MAX_ITEM_GRANTED_SKILLS = 16;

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
const BoundedStatValue = z.number().finite().min(-MAX_ITEM_STAT_ABS).max(MAX_ITEM_STAT_ABS);
const StatsSchema = z.partialRecord(z.enum(STAT_KEYS), BoundedStatValue);
/** Unknown effect ids are kept (the sim ignores them, the HUD shows them as text). */
const EffectSchema = z.custom<EffectId>((v) => typeof v === 'string' && v.length > 0 && v.length < 64);

const NameSchema = z.string().transform(presentItemName);

const AffixSchema = z.object({
  id: z.string(),
  stat: z.enum(STAT_KEYS),
  value: BoundedStatValue,
  paradox: z.boolean(),
});

/** A damaged field is dropped alone, so damaged progress does not also free a used craft slot. */
const ItemWorkSchema = z
  .object({
    imprints: z.number().int().min(0).max(MAX_ITEM_AFFIXES).optional().catch(undefined),
    shielded: z.string().min(1).max(64).optional().catch(undefined),
    rolls: z.number().int().min(0).optional().catch(undefined),
    rerolls: z
      .array(
        z.object({
          affix: z.string().min(1).max(64),
          rejected: z.number().int().min(0).max(REJECTS_BEFORE_CHOICE),
          roll: z.number().int().min(1),
          open: z.boolean(),
        }),
      )
      .max(MAX_ITEM_AFFIXES)
      .optional()
      .catch(undefined),
  })
  .optional()
  .catch(undefined);

/** Older saves can have both marks. Protection takes precedence over salvage. */
function protectLockedItem(item: SavedItem): SavedItem {
  return item.locked && item.junk ? { ...item, junk: false } : item;
}

const ItemFieldsShape = {
  id: z.number().int().positive(),
  base: z.string(),
  name: NameSchema,
  tier: TierSchema,
  level: z.number().int().min(0).max(MAX_LEVEL),
  weaponClass: z.enum(WEAPON_CLASSES).nullable(),
  stats: StatsSchema,
  affixes: z.array(AffixSchema).max(MAX_ITEM_AFFIXES),
  effects: z.array(EffectSchema).max(MAX_ITEM_EFFECTS),
  calibration: z.number().int().min(0).max(15),
  flavor: z.string(),
  value: z.number().int().min(0).max(MAX_ITEM_VALUE),
  resale: z
    .object({
      scrip: z.number().int().min(0).max(MAX_ITEM_VALUE),
      tape: z.number().int().min(0).max(MAX_ITEM_VALUE),
    })
    .optional(),
  locked: z.boolean().optional(),
  junk: z.boolean().optional(),
  reserveAction: z.boolean().optional(),
  // A damaged role is dropped; the item itself still loads.
  skillChange: z
    .object({ skill: z.string().min(1).max(64), change: z.enum(SKILL_CHANGE_IDS) })
    .optional()
    .catch(undefined),
  drawback: z.enum(DRAWBACK_IDS).optional().catch(undefined),
  workshop: ItemWorkSchema,
  overclock: z.enum(OVERCLOCK_IDS).optional().catch(undefined),
  grantedSkills: z.array(z.string().min(1)).max(MAX_ITEM_GRANTED_SKILLS).optional(),
};

const SocketedLensSchema: z.ZodType<SavedItem> = z
  .object({
    ...ItemFieldsShape,
    kind: z.literal('lens'),
    sockets: z.null(),
  })
  .transform(protectLockedItem);

const SocketedCueSchema: z.ZodType<SavedItem> = z
  .object({
    ...ItemFieldsShape,
    kind: z.literal('cue'),
    sockets: z.null(),
  })
  .transform(protectLockedItem);

const SocketsSchema = z.object({
  lens: SocketedLensSchema.nullable(),
  cue: SocketedCueSchema.nullable(),
});

export const ItemSchema: z.ZodType<SavedItem> = z
  .object({
    ...ItemFieldsShape,
    kind: z.enum([...ITEM_SLOTS, 'lens', 'cue', 'prop']),
    sockets: SocketsSchema.nullable(),
  })
  .refine(
    (item) =>
      item.kind === 'lens' || item.kind === 'cue' || item.kind === 'prop' ? item.sockets === null : true,
    { error: 'non-gear items cannot have sockets' },
  )
  .transform(protectLockedItem)
  .transform(upgradeGear);

function resolveItemWithDefaults(item: SavedItem, depth: number): ResolvedSavedItem {
  return {
    ...protectLockedItem(item),
    locked: item.locked ?? DEFAULT_ITEM_LOCKED,
    grantedSkills: item.grantedSkills ?? [...DEFAULT_ITEM_GRANTED_SKILLS],
    sockets:
      depth < 1 && item.sockets
        ? {
            lens: item.sockets.lens ? resolveItemWithDefaults(item.sockets.lens, depth + 1) : null,
            cue: item.sockets.cue ? resolveItemWithDefaults(item.sockets.cue, depth + 1) : null,
          }
        : null,
  };
}

/** Resolve each socket from the validated tree without a second copy of the item schema. */
export function withItemDefaults(item: SavedItem): ResolvedSavedItem {
  return resolveItemWithDefaults(item, 0);
}

export const SavedItemWithDefaultsSchema: z.ZodType<ResolvedSavedItem> =
  ItemSchema.transform(withItemDefaults);
