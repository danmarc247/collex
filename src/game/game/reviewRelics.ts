import type { Command } from '../../sim/actions';
import { addItem, BASE_BY_ID, equip, generateItem, type InventoryState } from '../../sim/items';
import { SIGNATURE_RELICS } from '../../sim/items/signatureRelics.data';
import { createRng } from '../../sim/rng';

/** The bag holds the nine relics of Sectors II to IV; the first one for each armour slot is worn. */
export function packSectorRelics(inv: InventoryState, seed: number, level: number): void {
  const rng = createRng(seed);
  const worn = new Set<string>(['weapon']);
  for (const relic of SIGNATURE_RELICS.slice(6)) {
    const kind = BASE_BY_ID.get(relic.base)?.kind;
    if (!kind) throw Error(relic.base);
    const item = generateItem(rng, inv, { kind, tier: 4, level, relic });
    addItem(inv, item);
    if (worn.has(kind)) continue;
    worn.add(kind);
    equip(inv, item.id);
  }
}

/** A group to hit, throw and pull together, and drones whose shots meet ice and stims. */
export const RELIC_REVIEW_FIGHT: readonly Command[] = [
  { type: 'clear_enemies' },
  { type: 'god_mode', on: true },
  { type: 'spawn_enemy', kind: 'standin', count: 14, radius: 5 },
  { type: 'spawn_enemy', kind: 'drone', count: 3, radius: 7 },
];
