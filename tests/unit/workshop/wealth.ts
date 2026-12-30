/** What a character could turn everything it owns into. Nothing at a bench may raise it. */
import type { StockShape } from '../../../src/sim/economy';
import { type InventoryState, ITEM_SLOTS, type Item, scrapValue } from '../../../src/sim/items';

/**
 * Scrip per piece at the best exchange the outposts offer. The press gives 6 Alloy & Bolts for 60 Scrip,
 * the vault 2 Cipher Keys for 120 Scrip and 8 Alloy & Bolts. There is no better way back.
 */
export const SCRIP_PER = { scrip: 1, tape: 10, redactions: 100 } as const;

/** The best of selling, scrapping and smelting. */
export function returnsOf(item: Item): number {
  const smelt = {
    scrip: Math.min(item.resale?.scrip ?? Infinity, Math.max(5, Math.round(item.value * 0.35))),
    tape: Math.min(item.resale?.tape ?? Infinity, scrapValue(item) + 2),
  };
  return Math.max(item.value, scrapValue(item) * SCRIP_PER.tape, smelt.scrip + smelt.tape * SCRIP_PER.tape);
}

export const owned = (bag: InventoryState): Item[] => [
  ...bag.items,
  ...ITEM_SLOTS.flatMap((slot) => bag.equipped[slot] ?? []),
];

export const purse = ({ currencies: c }: InventoryState): number =>
  c.scrip + c.tape * SCRIP_PER.tape + c.redactions * SCRIP_PER.redactions;

/** Buyback counts with what is left after paying for it. */
export function wealth(bag: InventoryState, buyback: StockShape['buyback'] = []): number {
  const items = owned(bag).reduce((sum, item) => sum + returnsOf(item), 0);
  const back = buyback.reduce((sum, e) => sum + Math.max(0, returnsOf(e.item) - e.price), 0);
  return purse(bag) + items + back;
}

/** Per currency: the purse and what the items would pay in it. */
export const holdings = (bag: InventoryState): [number, number, number] => [
  bag.currencies.scrip + owned(bag).reduce((sum, item) => sum + item.value, 0),
  bag.currencies.tape + owned(bag).reduce((sum, item) => sum + scrapValue(item), 0),
  bag.currencies.redactions,
];
