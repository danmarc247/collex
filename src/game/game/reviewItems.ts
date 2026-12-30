/** Review jumps for what each rarity is good for and for the workshop. */
import { createRng } from '../../sim/core';
import {
  addItem,
  equip,
  generateItem,
  type InventoryState,
  type ItemSlot,
  peakRollOf,
  REJECTS_BEFORE_CHOICE,
  type Tier,
} from '../../sim/items';

/** An Epic is worn; the bag holds one chest piece of each rarity, the Uncommon with its peak roll. */
export function packTierRoles(inv: InventoryState, seed: number, level: number): void {
  const rng = createRng(seed);
  const make = (tier: Tier) => generateItem(rng, inv, { kind: 'chest', tier, level });
  const worn = make(4);
  addItem(inv, worn);
  equip(inv, worn.id);
  for (const tier of [1, 2, 3, 4, 5, 6] as const) {
    let item = make(tier);
    for (let n = 0; n < 200 && tier === 2 && !peakRollOf(item); n++) item = make(tier);
    addItem(inv, item);
  }
}

/** Something for each of the five orders. The worn boots are one refusal away from the choice of three. */
export function packWorkshop(inv: InventoryState, seed: number, level: number): void {
  const rng = createRng(seed);
  const make = (tier: Tier, kind: ItemSlot = 'boots') => generateItem(rng, inv, { kind, tier, level });
  Object.assign(inv.currencies, { scrip: 20_000, tape: 1500, redactions: 12 });
  const worn = make(3);
  const affix = worn.affixes[0]?.id ?? '';
  const rolls = REJECTS_BEFORE_CHOICE - 1;
  worn.workshop = { rolls, rerolls: [{ affix, rejected: rolls, roll: rolls, open: false }] };
  addItem(inv, worn);
  equip(inv, worn.id);
  let donor = make(2);
  for (let n = 0; n < 200 && !peakRollOf(donor); n++) donor = make(2);
  for (const item of [donor, make(1), make(2), make(4, 'gloves'), make(5, 'chest')]) addItem(inv, item);
}
