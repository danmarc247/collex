/**
 * The workshop at the Reforge Terminal: extract, imprint, protect, overclock and reroll.
 *
 * `previewWorkshop` answers what an order would do and changes nothing. `commitWorkshop` asks it again and
 * does it, as long as the token still fits. The token contains the number of orders so far, so a second
 * confirmation of the same preview is refused.
 */
import { hashString } from '../../core';
import { findOwned, type InventoryState, ITEM_SLOTS, type Item, removeItem } from '../../items';
import { canAffordServiceCost, spendServiceCost } from '../outpostServices/currency';
import { carryOut } from './orders';
import { FREE } from './prices';
import type { WorkshopOrder, WorkshopPreview, WorkshopRefusal, WorkshopView } from './types';

export { changeRefusal } from './orders';
export { overclockFor, rerollOffers, rerollPool } from './rolls';
export type { WorkshopOrder, WorkshopPreview, WorkshopRefusal, WorkshopView } from './types';

/** Everything of the item that an order depends on. */
const facts = (it: Item) => [
  [it.id, it.base, it.kind, it.tier, it.level, it.calibration, it.locked, it.overclock],
  [it.sockets?.lens?.id, it.sockets?.cue?.id],
  it.affixes.map((a) => [a.id, a.value]),
  it.workshop,
];

export function previewWorkshop(view: WorkshopView, order: WorkshopOrder): WorkshopPreview {
  const { items, equipped, currencies, workshop } = view;
  const stored = workshop?.stored;
  const refuse = (refusal: WorkshopRefusal): WorkshopPreview => ({
    cost: FREE,
    refusal,
    token: 0,
    after: null,
    stored,
  });
  const worn = ITEM_SLOTS.some((slot) => equipped[slot]?.id === order.itemId);
  const item = findOwned({ items, equipped }, order.itemId);
  if (!item) return refuse('item_not_found');
  if (!(ITEM_SLOTS as readonly string[]).includes(item.kind)) return refuse('not_gear');
  if (item.locked) return refuse('item_locked');
  const outcome = carryOut(structuredClone(item), order, stored, worn);
  if (typeof outcome === 'string') return refuse(outcome);
  const refusal = canAffordServiceCost(currencies, outcome.cost) ? null : 'insufficient_currencies';
  const token = hashString(JSON.stringify([workshop?.orders ?? 0, order, facts(item), stored, outcome.cost]));
  return { ...outcome, refusal, token };
}

/** Returns the item the order was for, or null when nothing was done and nothing was paid. */
export function commitWorkshop(inv: InventoryState, order: WorkshopOrder, token: number): Item | null {
  const { cost, refusal, token: valid, after, stored } = previewWorkshop(inv, order);
  const item = findOwned(inv, order.itemId);
  if (refusal || token !== valid || !item) return null;
  spendServiceCost(inv.currencies, cost);
  if (after) applyWork(item, after);
  else removeItem(inv, item.id);
  inv.workshop = { orders: (inv.workshop?.orders ?? 0) + 1, ...(stored ? { stored } : {}) };
  return item;
}

function applyWork(item: Item, { tier, stats, affixes, value, resale, workshop, overclock }: Item): void {
  Object.assign(item, { tier, stats, affixes, value });
  if (resale) item.resale = resale;
  if (workshop) item.workshop = workshop;
  if (overclock) item.overclock = overclock;
}
