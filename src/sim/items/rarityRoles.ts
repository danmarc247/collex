/** Ordinary rolls can be replaced. Epic pairs and Artifact designs are fixed. */

import { AFFIX_BY_ID, affixCap, affixPool } from './affixes';
import type { AffixDef } from './affixTypes';
import { isGearSlot } from './craftingParadox/rules';
import { normalRange } from './gearBudget';
import { overclockOf } from './overclocks.data';
import { paradoxSpec } from './paradoxDownsides';
import { RESIST_AFFIXES } from './resistAffixes.data';
import { AFFIX_PAIRS, DRAWBACKS } from './tierRoles.data';
import type { AffixPairDef } from './tierRoles.types';

import type { Affix, Item, Tier } from './types';

const isGear = (item: Item): boolean => isGearSlot(item.kind);

export function craftSlots(item: Item): number {
  if (!isGear(item)) return 0;
  return item.tier === 6 ? 0 : 1;
}

export function affixLimit(item: Item): number {
  if (!isGear(item)) return 0;
  return item.tier === 6 ? 2 : normalRange(item.tier, item.level)[1];
}

export function isPeakRoll(item: Item, affix: Affix): boolean {
  const def = AFFIX_BY_ID.get(affix.id);
  return !affix.paradox && def !== undefined && affix.value > affixCap(def, item.level);
}

export const peakRollOf = (item: Item): Affix | undefined => item.affixes.find((a) => isPeakRoll(item, a));

export function legalAffixes(item: Item): AffixDef[] {
  const { kind } = item;
  if (item.tier === 6 || !isGearSlot(kind)) return [];
  const tier: Tier = item.tier === 1 ? 2 : item.tier;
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
  return item.tier === 6 || item.tier === 1 ? [] : free;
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
