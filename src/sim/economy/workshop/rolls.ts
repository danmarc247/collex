/**
 * What the workshop rolls. Everything follows from the item and the number of the paid roll, never from a
 * live random stream or the seed of the page, so a preview costs no draw and a reload shows the same.
 */
import { createRng, deriveSeed } from '../../core';
import {
  type Affix,
  CHOICE_COUNT,
  type Item,
  type ItemSlot,
  legalAffixes,
  makeAffix,
  OVERCLOCKS,
  type OverclockDef,
  REJECTS_BEFORE_CHOICE,
  rerollProgress,
} from '../../items';
import type { OverclockId } from '../../items/types';

const seedOf = (item: Item, label: string): number =>
  deriveSeed(item.id, `workshop:${item.base}:${item.level}:${label}`);

/** The one modifier a key would force out of this item. */
export function overclockFor(item: Item): OverclockId {
  const ids = (Object.keys(OVERCLOCKS) as OverclockId[]).filter((id) =>
    (OVERCLOCKS[id] as OverclockDef).kinds.includes(item.kind as ItemSlot),
  );
  return createRng(seedOf(item, 'overclock')).pick(ids);
}

/** Affixes a reroll may bring: the legal ones the item does not have. */
export function rerollPool(item: Item) {
  const taken = new Set(item.affixes.map((a) => a.id));
  return legalAffixes(item).filter((d) => !taken.has(d.id));
}

/**
 * Each affix has its own place in line and its own value. When another affix of the item changes, an
 * offer can only drop out or come back; the others stay as they were.
 */
function ranked(item: Item, label: string, count: number): Affix[] {
  return rerollPool(item)
    .map((def) => ({ def, seed: seedOf(item, `${label}:${def.id}`) }))
    .sort((a, b) => a.seed - b.seed || (a.def.id < b.def.id ? -1 : 1))
    .slice(0, count)
    .map(({ def, seed }) => makeAffix(createRng(seed), def, item.level));
}

/** What can be taken for the affix at `index` now: the open roll, the choice after five rejections, or nothing. */
export function rerollOffers(item: Item, index: number): Affix[] {
  const progress = rerollProgress(item, index);
  if (progress?.open) return ranked(item, `roll:${progress.roll}`, 1);
  if (progress && progress.rejected >= REJECTS_BEFORE_CHOICE)
    return ranked(item, `choice:${progress.roll}`, CHOICE_COUNT);
  return [];
}
