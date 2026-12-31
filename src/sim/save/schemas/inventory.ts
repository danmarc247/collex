import { z } from 'zod';
import {
  AFFIX_BY_ID,
  collectItemTreeIds,
  INVENTORY_CAPACITY,
  type InventoryState,
  ITEM_SLOTS,
  ItemSchema,
  MAX_LEVEL,
  MAX_STIMS,
} from '../../items';
import { RECOVERY_CAPACITY } from '../../items/types';

/** A whole number from 0 up. */
export const Count = z.number().int().min(0);
export const MAX_CURRENCY = 1_000_000_000;
export const CurrencyCount = z.number().int().min(0).max(MAX_CURRENCY);

/** Collects all item and socketed gem IDs across recovery, bag, and equipped slots. */
export function collectInventoryIds(inv: Pick<InventoryState, 'recovery' | 'items' | 'equipped'>): number[] {
  const ids: number[] = [];
  for (const it of inv.recovery ?? []) collectItemTreeIds(it, ids);
  for (const it of inv.items) collectItemTreeIds(it, ids);
  for (const slot of ITEM_SLOTS) collectItemTreeIds(inv.equipped[slot], ids);
  return ids;
}

/** A damaged entry in store is dropped alone; the rest of the bag stays. */
const WorkshopSchema = z
  .object({
    orders: Count.catch(0),
    stored: z
      .object({
        id: z.string().refine((id) => AFFIX_BY_ID.has(id)),
        value: z.number().positive().max(10_000),
        kind: z.enum(ITEM_SLOTS),
        level: z.number().int().min(0).max(MAX_LEVEL),
      })
      .optional()
      .catch(undefined),
  })
  .optional()
  .catch(undefined);

export const InventorySchema: z.ZodType<InventoryState> = z
  .object({
    sovereignCatalysts: z.enum(['standard', 'friction']).optional(),
    workshop: WorkshopSchema,
    recovery: z
      .array(ItemSchema.refine((i) => i.tier >= 3))
      .max(RECOVERY_CAPACITY)
      .optional(),
    items: z.array(ItemSchema).max(INVENTORY_CAPACITY),
    equipped: z.object({
      weapon: ItemSchema.nullable(),
      head: ItemSchema.nullable(),
      chest: ItemSchema.nullable(),
      gloves: ItemSchema.nullable(),
      boots: ItemSchema.nullable(),
      lanyard: ItemSchema.nullable(),
    }),
    stims: Count.max(MAX_STIMS),
    stimCooldown: Count.max(900).optional(),
    currencies: z.object({ scrip: CurrencyCount, tape: CurrencyCount, redactions: CurrencyCount }),
    nextId: z.number().int().positive(),
  })
  .refine(
    (inv) => {
      const ids = collectInventoryIds(inv);
      return new Set(ids).size === ids.length && ids.every((id) => id < inv.nextId);
    },
    { error: 'item ids must be unique and below nextId' },
  )
  .refine((inv) => ITEM_SLOTS.every((s) => !inv.equipped[s] || inv.equipped[s]?.kind === s), {
    error: 'equipped items must sit in their own slot',
  });
