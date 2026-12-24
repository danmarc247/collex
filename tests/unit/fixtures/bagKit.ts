import type { Rng } from '../../../src/sim/core';
import { generateItem, type InventoryState } from '../../../src/sim/items';

/**
 * Puts the three other weapon classes in the bag and 40 Scrip in the purse. A new character owns
 * neither; tests about bags, shops and weapon swaps use this to have something to work with.
 */
export function addBagKit(rng: Rng, inv: InventoryState): void {
  for (const [weaponClass, base] of [
    ['baton', 'shock_baton'],
    ['shotgun', 'pneumatic_shotgun'],
    ['rifle', 'telephoto_rifle'],
  ] as const) {
    inv.items.push(generateItem(rng, inv, { tier: 1, level: 1, kind: 'weapon', weaponClass, base }));
  }
  inv.currencies.scrip = 40;
}
