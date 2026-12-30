/**
 * What each rarity is for. Pure questions about one item; nothing here changes it or draws a number.
 *
 *   T1 Common     a base for the bench: no affixes, more craft slots than any other tier
 *   T2 Uncommon   a donor: one affix may be a peak roll, above the best value a Rare can roll
 *   T3 Rare       the most affixes the bench may change
 *   T4 Epic       its relic rule and a pair of affixes that support each other
 *   T5 Legendary  changes one skill it grants (`item.skillChange`)
 *   T6 Artifact   the strongest affixes, and always a stated drawback
 *
 * For the bench (change bench-preview):
 *
 *   craftSlots(item)        How many imprints the item can take in its life. Tier 1: 2, other gear: 1,
 *                           lenses, cues and the brick: 0. The bench has to count the ones it used. On
 *                           Tier 1 an imprint adds an affix; on every other tier it replaces a flexible one.
 *   isPeakRoll(item, affix) True for a value above `affixCap` at the item's level. It is read from the value,
 *                           so an extracted peak stays a peak on a target of the same level, and a reroll
 *                           loses it. Paradox affixes never count.
 *   peakRollOf(item)        That affix, or undefined.
 *   legalAffixes(item)      Affixes the bench may put on. Tier 1 accepts what a Tier 3 item does; the rest
 *                           follow their tier. Paradox affixes are never legal. Affixes the item already has
 *                           are included: skip them for a new affix, keep them to raise a value.
 *   isLegalAffix(item, id)  The same as one question.
 *   flexibleAffixes(item)   Indices the bench may reroll or replace. Fixed are: the pair of a Tier 4, the
 *                           first two ordinary affixes of Tier 5 and 6, and every paradox affix.
 *   affixLimit(item)        The most affixes the item may hold.
 *
 * Items from saves before these rules have no pair, no skill change and no drawback, and the functions say
 * so. New drops get theirs in `rollTierRole` (rollTierRole.ts).
 */
import { AFFIX_BY_ID, affixCap, affixPool } from './affixes';
import type { AffixDef } from './affixTypes';
import { isGearSlot } from './craftingParadox/rules';
import { overclockOf } from './overclocks.data';
import { paradoxSpec } from './paradoxDownsides';
import { RESIST_AFFIXES } from './resistAffixes.data';
import { AFFIX_PAIRS, DRAWBACKS } from './tierRoles.data';
import type { AffixPairDef } from './tierRoles.types';
import { AFFIX_COUNT } from './tuning';
import type { Affix, Item, Tier } from './types';

const BASE_CRAFT_SLOTS = 2;
const CRAFT_SLOTS = 1;
/** Affixes that Tier 5 and 6 were built around. */
const FRAME_AFFIXES = 2;

const isGear = (item: Item): boolean => isGearSlot(item.kind);

export function craftSlots(item: Item): number {
  if (!isGear(item)) return 0;
  return item.tier === 1 ? BASE_CRAFT_SLOTS : CRAFT_SLOTS;
}

export function affixLimit(item: Item): number {
  if (!isGear(item)) return 0;
  return item.tier === 1 ? BASE_CRAFT_SLOTS : AFFIX_COUNT[item.tier][1];
}

export function isPeakRoll(item: Item, affix: Affix): boolean {
  const def = AFFIX_BY_ID.get(affix.id);
  return !affix.paradox && def !== undefined && affix.value > affixCap(def, item.level);
}

export const peakRollOf = (item: Item): Affix | undefined => item.affixes.find((a) => isPeakRoll(item, a));

export function legalAffixes(item: Item): AffixDef[] {
  const { kind } = item;
  if (!isGearSlot(kind)) return [];
  const tier: Tier = item.tier === 1 ? 3 : item.tier;
  return [
    ...affixPool(kind, item.weaponClass, tier),
    ...RESIST_AFFIXES.filter((d) => d.kinds.includes(kind)),
  ];
}

export const isLegalAffix = (item: Item, affixId: string): boolean =>
  legalAffixes(item).some((d) => d.id === affixId);

/** The pair of a Tier 4 item, or null when it has none (older items, rerolled affixes). */
export function affixPair(item: Item): AffixPairDef | null {
  if (item.tier !== 4) return null;
  const has = (id: string) => item.affixes.some((a) => a.id === id);
  return AFFIX_PAIRS.find(({ affixes: [a, b] }) => has(a) && has(b)) ?? null;
}

export function flexibleAffixes(item: Item): number[] {
  if (!isGear(item)) return [];
  const pair: readonly string[] = affixPair(item)?.affixes ?? [];
  const free = item.affixes.flatMap((a, i) => (a.paradox || pair.includes(a.id) ? [] : [i]));
  return item.tier >= 5 ? free.slice(FRAME_AFFIXES) : free;
}

/** Every price of wearing the item, in words. Paradox affixes from the bench and an overclock bring their own. */
export function drawbacksOf(item: Item): string[] {
  const own = item.drawback ? [DRAWBACKS[item.drawback].text] : [];
  const forced = overclockOf(item)?.down.text ?? [];
  return [
    ...own,
    ...item.affixes.flatMap((a) => paradoxSpec(a.id)?.doubleEdged.downsideSummary ?? []),
  ].concat(forced);
}
