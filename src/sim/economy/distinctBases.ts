/** No item base twice in one stock. Only a doubled slot is rolled again. */

import { generateItem, type Item, type ItemSlot, recomputeValue } from '../items';
import { basesFor } from '../items/bases';
import { createRng, deriveSeed, hashString } from '../rng';

/**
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
