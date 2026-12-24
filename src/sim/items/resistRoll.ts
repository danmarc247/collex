import { createRng, deriveSeed } from '../core';
import { AFFIX_BY_ID } from './affixes';
import type { AffixDef } from './affixTypes';
import { RESIST_AFFIX_CHANCE, RESIST_AFFIXES } from './resistAffixes.data';
import type { Affix, ItemSlot, Tier } from './types';

/** The rolled facts of an item that decide its resistance. */
export interface ResistRollItem {
  id: number;
  base: string;
  kind: ItemSlot;
  tier: Tier;
  level: number;
  affixes: readonly Affix[];
}

/**
 * Turns the last flat or plain affix of some armour into a resistance. The roll comes from the item's
 * own facts, never from the loot stream, so every other roll and every other item stays the same.
 */
export function withResistance(
  item: ResistRollItem,
  makeAffix: (rng: ReturnType<typeof createRng>, def: AffixDef, level: number) => Affix,
): Affix[] {
  const affixes = [...item.affixes];
  const pool = RESIST_AFFIXES.filter((d) => d.kinds.includes(item.kind));
  const at = affixes.findLastIndex((a) => {
    const group = AFFIX_BY_ID.get(a.id)?.group;
    return group === 'flat' || group === 'plain';
  });
  if (item.tier < 2 || pool.length === 0 || at < 0) return affixes;
  const facts = affixes.map((a) => `${a.id}=${a.value}`).join(',');
  const rng = createRng(deriveSeed(item.id, `resist_affix:${item.base}:${item.tier}:${item.level}:${facts}`));
  if (rng.chance(RESIST_AFFIX_CHANCE)) affixes[at] = makeAffix(rng, rng.pick(pool), item.level);
  return affixes;
}
