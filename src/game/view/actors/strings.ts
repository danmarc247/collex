/**
 * Player-facing text of the actors view: floating numbers and pickup lines. English, dry,
 * corporate-deadpan. Keep all wording here.
 */
import type { DropKind } from '../../../sim/traits';

const CURRENCY: Record<Exclude<DropKind, 'item'>, string> = {
  scrip: 'scrip',
  stim: 'stim',
  tape: 'tape & bolts',
  redaction: 'redaction',
};

export const floatText = {
  hit: (amount: number): string => String(Math.max(1, Math.round(amount))),
  pickup: (what: DropKind, amount: number, itemName: string | null): string => {
    if (what === 'item') return itemName ?? 'Unlabelled prop';
    const n = Math.max(1, Math.round(amount));
    if (what === 'stim') return n > 1 ? `+${n} stims` : '+1 stim';
    if (what === 'redaction') return n > 1 ? `+${n} redactions` : '+1 redaction';
    return `+${n} ${CURRENCY[what]}`;
  },
  compliance: (d: number): string => `${d > 0 ? '+' : ''}${Math.round(d)} compliance`,
  friction: (d: number): string => `${d > 0 ? '+' : ''}${Math.round(d)} friction`,
} as const;

/** Loot label for an item drop without a resolvable item (should not happen; deadpan anyway). */
export const UNNAMED_ITEM = 'Item (name withheld)';
