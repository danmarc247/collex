import type { InventoryState } from '../items';
import { RECOVERY_CAPACITY } from '../items/types';
import type { Sim } from '../sim';
import { Drop, Run } from '../traits';

/** A save previews the same shelf that leaving this floor would commit. */
export function inventoryWithRecovery(sim: Sim, inv: InventoryState): InventoryState {
  const run = sim.world.get(Run);
  if (!run || run.scene === 'hub' || run.flow === 'dead') return inv;
  const shelf = [...(inv.recovery ?? [])];
  const ground = Array.from(sim.world.query(Drop), (e) => e.get(Drop))
    .filter((d) => d?.what === 'item' && d.item && d.item.tier >= 3)
    .sort((a, b) => (b?.age ?? 0) - (a?.age ?? 0));
  for (const drop of ground) {
    const item = drop?.item;
    if (!item || shelf.some((i) => i.id === item.id)) continue;
    shelf.push(item);
    if (shelf.length > RECOVERY_CAPACITY) {
      const lowest = Math.min(...shelf.map((i) => i.tier));
      shelf.splice(
        shelf.findIndex((i) => i.tier === lowest),
        1,
      );
    }
  }
  return ground.length ? { ...inv, recovery: shelf } : inv;
}
