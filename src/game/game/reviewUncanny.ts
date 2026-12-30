/** Puts one certain weapon of the two highest tiers into the hand, and the other one of its kind into the bag. */
import { createRng } from '../../sim/core';
import { addItem, equip, generateItem, type InventoryState, type WeaponClass } from '../../sim/items';
import { IMPOSSIBLE, impossibleOf } from '../contracts/impossibleArsenal';
import type { Review } from '../contracts/reviews';

export function packUncanny(inv: InventoryState, review: Review): void {
  if (!('model' in review)) return;
  const { model } = review;
  const [weaponClass, tiers] = Object.entries(IMPOSSIBLE).find(([, t]) =>
    [...t[5], ...t[6]].includes(model),
  ) as [WeaponClass, (typeof IMPOSSIBLE)[WeaponClass]];
  const tier = tiers[5].includes(model) ? 5 : 6;
  const rng = createRng(review.seed);
  for (let n = 0; n < 8; n++) {
    const item = generateItem(rng, inv, { kind: 'weapon', weaponClass, tier, level: review.level });
    if (impossibleOf(item) !== model) continue;
    addItem(inv, item);
    equip(inv, item.id);
    return;
  }
  throw Error(`No item looks like ${model}`);
}
