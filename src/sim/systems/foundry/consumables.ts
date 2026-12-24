/**
 * The two consumables of Outpost II. Both work on their own, without a key: a coolant vial breaks when
 * the rig would overheat, traction cleats strap on at the first slick pool.
 */
import { round4 } from './constants';

export interface Outpost2RestockItemDef {
  readonly id: string;
  readonly name: string;
  readonly tier: 1 | 2 | 3;
  readonly creditCost: number;
  readonly maxStack: number;
}

export type SupplyEvent =
  | { readonly type: 'coolantUsed' | 'cleatsOn'; readonly tick: number; readonly left: number }
  | { readonly type: 'cleatsOff'; readonly tick: number };

/** The part of the Outpost II state that holds the supplies. */
interface Supplies {
  consumableInventory: Record<string, number>;
  cleatSteps?: number;
}

export const COOLANT_ID = 'sodium_coolant_vial';
export const CLEATS_ID = 'ferro_traction_cleats';

/** Heat one vial takes away, in points of the 0 to 100 thermal meter. */
export const COOLANT = { heat: 80 } as const;
/**
 * One pair of cleats: how long it lasts in 1/60 s steps, the share of drift it takes away, and the slip a
 * pool needs to use one up. Ferrofluid has 0.35; molten metal and amber dew barely slip (below 0.1).
 */
export const CLEATS = { steps: 30 * 60, slipCut: 0.6, fromSlip: 0.2 } as const;

/** What the supply counter sells. An item belongs here only with an effect of its own. */
export const OUTPOST2_CONSUMABLES: readonly Outpost2RestockItemDef[] = [
  { id: COOLANT_ID, name: 'Sodium Coolant Vial', tier: 1, creditCost: 25, maxStack: 4 },
  { id: CLEATS_ID, name: 'Ferro-Traction Cleats', tier: 2, creditCost: 55, maxStack: 3 },
];

export const consumablesUpToTier = (tier: number): readonly Outpost2RestockItemDef[] =>
  OUTPOST2_CONSUMABLES.filter((c) => c.tier <= tier);

/** Counts from a save, without items that left the counter. */
export function knownConsumables(counts: Readonly<Record<string, number>>): Record<string, number> {
  return Object.fromEntries(OUTPOST2_CONSUMABLES.flatMap(({ id }) => (counts[id] ? [[id, counts[id]]] : [])));
}

function takeOne(hub: Supplies, id: string): boolean {
  const held = hub.consumableInventory[id] ?? 0;
  if (held <= 0) return false;
  hub.consumableInventory[id] = held - 1;
  return true;
}

type Push = (event: SupplyEvent) => void;

/** Heat after this step: a vial breaks in place of the overheating it prevents. */
export function coolantStep(hub: Supplies, heat: number, limit: number, tick: number, push: Push): number {
  if (hub.consumableInventory[COOLANT_ID] === undefined || heat < limit) return heat;
  if (!takeOne(hub, COOLANT_ID)) return heat;
  push({ type: 'coolantUsed', tick, left: hub.consumableInventory[COOLANT_ID] ?? 0 });
  return round4(Math.max(0, heat - COOLANT.heat));
}

/** Runs the time of worn cleats and straps on a new pair on slick ground. Returns the share of drift left. */
export function cleatsStep(hub: Supplies, slip: number, tick: number, push: Push): number {
  if (!hub.cleatSteps) {
    if (slip < CLEATS.fromSlip || !takeOne(hub, CLEATS_ID)) return 1;
    hub.cleatSteps = CLEATS.steps;
    push({ type: 'cleatsOn', tick, left: hub.consumableInventory[CLEATS_ID] ?? 0 });
  }
  hub.cleatSteps -= 1;
  if (hub.cleatSteps === 0) {
    delete hub.cleatSteps;
    push({ type: 'cleatsOff', tick });
  }
  return 1 - CLEATS.slipCut;
}
