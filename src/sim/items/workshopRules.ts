/**
 * What the workshop has done to an item and what it may still do. Pure; the operations are in
 * `economy/workshop`. Which affixes are fixed by the rarity is decided in `rarityRoles.ts`.
 */
import { craftSlots, flexibleAffixes } from './rarityRoles';
import type { Item, RerollProgress } from './types';

/** After this many paid and rejected rolls of one affix the bench offers a choice instead. */
export const REJECTS_BEFORE_CHOICE = 5;
/** How many modules that choice has, or fewer when fewer are legal. */
export const CHOICE_COUNT = 3;

export const craftSlotsLeft = (item: Item): number =>
  Math.max(0, craftSlots(item) - (item.workshop?.imprints ?? 0));

export const isShielded = (item: Item, index: number): boolean =>
  item.workshop?.shielded !== undefined && item.affixes[index]?.id === item.workshop.shielded;

/** Indices any bench may reroll or replace now: the flexible affixes without the protected one. */
export const changeableAffixes = (item: Item): number[] =>
  flexibleAffixes(item).filter((i) => !isShielded(item, i));

export const rerollProgress = (item: Item, index: number): RerollProgress | undefined =>
  item.workshop?.rerolls?.find((p) => p.affix === item.affixes[index]?.id);

/** Call after an affix was replaced: progress and protection of affixes that are gone end with them. */
export function settleWorkshop(item: Item): void {
  const work = item.workshop;
  if (!work) return;
  const has = (id: string) => item.affixes.some((a) => a.id === id);
  const rerolls = work.rerolls?.filter((p) => has(p.affix)) ?? [];
  if (rerolls.length > 0) work.rerolls = rerolls;
  else delete work.rerolls;
  if (work.shielded !== undefined && !has(work.shielded)) delete work.shielded;
}
