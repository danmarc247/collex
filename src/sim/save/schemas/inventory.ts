import { z } from 'zod';
import { INVENTORY_CAPACITY, type InventoryState, ITEM_SLOTS, type Item, MAX_STIMS } from '../../items';
import { ItemSchema } from '../../items/itemSchema';
import { RECOVERY_CAPACITY } from '../../items/types';

/** A whole number from 0 up. */
export const Count = z.number().int().min(0);

function allIds(inv: InventoryState): number[] {
  const ids: number[] = [];
  const add = (it: Item | null) => {
    if (!it) return;
    ids.push(it.id);
    add(it.sockets?.lens ?? null);
    add(it.sockets?.cue ?? null);
  };
  for (const it of inv.recovery ?? []) add(it);
  for (const it of inv.items) add(it);
  for (const slot of ITEM_SLOTS) add(inv.equipped[slot]);
  return ids;
}

export const InventorySchema: z.ZodType<InventoryState> = z
  .object({
    sovereignCatalysts: z.enum(['standard', 'friction']).optional(),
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
    currencies: z.object({ scrip: Count, tape: Count, redactions: Count }),
    nextId: z.number().int().positive(),
  })
  .refine(
    (inv) => {
      const ids = allIds(inv);
      return new Set(ids).size === ids.length && ids.every((id) => id < inv.nextId);
    },
    { message: 'item ids must be unique and below nextId' },
  )
  .refine((inv) => ITEM_SLOTS.every((s) => !inv.equipped[s] || inv.equipped[s]?.kind === s), {
    message: 'equipped items must sit in their own slot',
  });
