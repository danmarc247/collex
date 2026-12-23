/**
 * Player-facing text of the actors view: floating numbers and pickup lines. English, dry,
 * corporate-deadpan. Keep all wording here.
 */
import { CURRENCY_NAMES, ONE_CIPHER_KEY } from '../../../sim/items/currencyNames';
import type { DropKind } from '../../../sim/traits';

export const floatText = {
  hit: (amount: number): string => String(Math.max(1, Math.round(amount))),
  pickup: (what: DropKind, amount: number, itemName: string | null): string => {
    if (what === 'item') return itemName ?? 'Unlabelled item';
    const n = Math.max(1, Math.round(amount));
    if (what === 'stim') return n > 1 ? `+${n} stims` : '+1 stim';
    const name =
      what !== 'redaction' ? CURRENCY_NAMES[what] : n > 1 ? CURRENCY_NAMES.redactions : ONE_CIPHER_KEY;
    return `+${n} ${name.toLowerCase()}`;
  },
  compliance: (d: number): string => `${d > 0 ? '+' : ''}${Math.round(d)} compliance`,
  friction: (d: number): string => `${d > 0 ? '+' : ''}${Math.round(d)} friction`,
} as const;

/** Loot label for an item drop without a resolvable item (should not happen; deadpan anyway). */
export const UNNAMED_ITEM = 'Item (name withheld)';
