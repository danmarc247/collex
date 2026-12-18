import { z } from 'zod';
import {
  type EffectId,
  INVENTORY_CAPACITY,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  MAX_STIMS,
  STAT_KEYS,
  WEAPON_CLASSES,
} from './items/types';
import type { SaveData, Sim } from './sim';
import { Clock, Inventory, Run } from './traits';

const TierSchema = z.literal([1, 2, 3, 4, 5, 6]);
const StatsSchema = z.partialRecord(z.enum(STAT_KEYS), z.number().finite());
/** Unknown effect ids are kept (the sim ignores them, the HUD shows them as text). */
const EffectSchema = z.custom<EffectId>((v) => typeof v === 'string' && v.length > 0 && v.length < 64);

const AffixSchema = z.object({
  id: z.string(),
  stat: z.enum(STAT_KEYS),
  value: z.number().finite(),
  paradox: z.boolean(),
});

export const ItemSchema: z.ZodType<Item> = z.lazy(() =>
  z.object({
    id: z.number().int().positive(),
    kind: z.enum([...ITEM_SLOTS, 'lens', 'cue', 'prop']),
    base: z.string(),
    name: z.string(),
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
  }),
);

const Count = z.number().int().min(0);

function allIds(inv: InventoryState): number[] {
  const ids: number[] = [];
  const add = (it: Item | null) => {
    if (!it) return;
    ids.push(it.id);
    add(it.sockets?.lens ?? null);
    add(it.sockets?.cue ?? null);
  };
  for (const it of inv.items) add(it);
  for (const slot of ITEM_SLOTS) add(inv.equipped[slot]);
  return ids;
}

export const InventorySchema: z.ZodType<InventoryState> = z
  .object({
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

const Rating = z.number().finite().min(0).max(100);

export const SaveSchema: z.ZodType<SaveData> = z.object({
  v: z.literal(1),
  seed: z.number().int(),
  inventory: InventorySchema,
  run: z.object({
    kills: Count,
    deaths: Count,
    sectorsCleared: Count,
    bestDepth: Count,
    compliance: Rating,
    friction: Rating,
    fellFor: Count,
  }),
});

/** Owned things and run counters, as plain JSON. */
export function toSave(sim: Sim): SaveData {
  const clock = sim.world.get(Clock);
  const inv = sim.world.get(Inventory);
  const run = sim.world.get(Run);
  if (!clock || !inv || !run) throw new Error('simulation has no world traits');
  return {
    v: 1,
    seed: clock.seed,
    inventory: structuredClone(inv),
    run: {
      kills: run.kills,
      deaths: run.deaths,
      sectorsCleared: run.sectorsCleared,
      bestDepth: run.bestDepth,
      compliance: run.compliance,
      friction: run.friction,
      fellFor: run.fellFor,
    },
  };
}

/** Validates a save. Null when invalid: the caller starts a fresh run. */
export function parseSave(raw: unknown): SaveData | null {
  const r = SaveSchema.safeParse(raw);
  return r.success ? r.data : null;
}
