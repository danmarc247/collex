/** Shared shop pricing, restock context and distinct-base stock helpers. */

import { createRng, deriveSeed, hashString, linear, rounded } from '../core';
import { basesFor, generateItem, type Item, type ItemSlot, recomputeValue } from '../items';
import {
  CALIBRATE_BASE,
  CALIBRATE_PER_LEVEL,
  CALIBRATE_STEP,
  REROLL_BASE,
  REROLL_PER_LEVEL,
  REROLL_TIER_MULT,
  STIM_PRICE_BASE,
  STIM_PRICE_GROWTH,
} from './tuning';

export function stimPrice(level: number): number {
  return rounded(STIM_PRICE_BASE * linear(1, STIM_PRICE_GROWTH, Math.max(1, level) - 1));
}

/** What the hub shops are filled by: item level by progress, rarity by the character's level. */
export function restockContext(
  run: { readonly level: number; readonly deaths: number },
  itemLevel: number,
): { level: number; characterLevel: number; deaths: number } {
  return { level: itemLevel, characterLevel: Math.max(1, run.level), deaths: run.deaths };
}

export function calibrateCost(item: Pick<Item, 'level' | 'calibration'>): number {
  return Math.max(
    1,
    Math.round(
      linear(CALIBRATE_BASE, CALIBRATE_PER_LEVEL, item.level) * linear(1, CALIBRATE_STEP, item.calibration),
    ),
  );
}

export function rerollCost(item: Pick<Item, 'level' | 'tier'>): number {
  return Math.round(linear(REROLL_BASE, REROLL_PER_LEVEL, item.level) * REROLL_TIER_MULT[item.tier]);
}

/**
 * No item base twice in one stock. Only a doubled slot is rolled again.
 *
 * Returns the items with each later repeat of a base replaced by another base of the same slot, tier
 * and level, as long as the slot has one that is not in the stock. The new roll has its own seed,
 * taken from the replaced item, so the caller's random source does not move and nothing else changes.
 */
export function replaceDoubledBases(items: readonly Item[]): Item[] {
  const taken = new Set(items.map((item) => item.base));
  const seen = new Set<string>();
  return items.map((item) => {
    if (!seen.has(item.base)) {
      seen.add(item.base);
      return item;
    }
    const kind = item.kind as ItemSlot;
    const free = basesFor(kind, null, false).filter((base) => !taken.has(base.id));
    if (free.length === 0) return item;
    const rng = createRng(deriveSeed(hashString(JSON.stringify(item)), 'restock:other-base'));
    const base = rng.pick(free).id;
    taken.add(base);
    seen.add(base);
    const other = generateItem(rng, { nextId: item.id }, { level: item.level, tier: item.tier, kind, base });
    other.calibration = item.calibration;
    recomputeValue(other);
    return other;
  });
}
