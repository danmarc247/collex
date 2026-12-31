import { improves as upgrade } from '../../../../src/sim/autoplayBot/gear';
import type { Item, WeaponClass } from '../../../../src/sim/items';
import type { Command } from '../../../../src/sim/world/actions';
import type { Sim } from '../../../../src/sim/world/sim';
import { Inventory, Run } from '../../../../src/sim/world/traits';

export { isGear } from '../../../../src/sim/autoplayBot/gear';
/** Balance runs count incremental improvements too. Live autoplay waits for a clearer upgrade. */
export const improves = (
  equipped: Parameters<typeof upgrade>[0],
  item: Item,
  level: number,
  wanted: WeaponClass,
) => upgrade(equipped, item, level, wanted, 1.01);
/** `improves` for what the character of this simulation wears. */
export function isBetter(sim: Sim, item: Item, wanted: WeaponClass): boolean {
  const inv = sim.world.get(Inventory);
  return inv !== undefined && improves(inv.equipped, item, sim.world.get(Run)?.level ?? 1, wanted);
}

/** Puts on the first better item of the bag, if there is one. */
export function equipBetter(sim: Sim, wanted: WeaponClass): Command[] {
  const better = sim.world.get(Inventory)?.items.find((item) => isBetter(sim, item, wanted));
  return better ? [{ type: 'equip', itemId: better.id }] : [];
}
