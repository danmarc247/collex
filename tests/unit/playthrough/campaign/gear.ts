/** Which item is better, by the game's own formulas, and the commands that put it on. */

import { ITEM_SLOTS, type Item, type ItemSlot, sheet, type WeaponClass } from '../../../../src/sim/items';
import { maxHpFor } from '../../../../src/sim/systems/rating';
import { sheetCritChance, sheetWeaponDamage } from '../../../../src/sim/systems/sheetNumbers';
import { PLAYER } from '../../../../src/sim/tuning';
import type { Command } from '../../../../src/sim/world/actions';
import type { Sim } from '../../../../src/sim/world/sim';
import { Inventory, Run } from '../../../../src/sim/world/traits';

type Equipped = Record<ItemSlot, Item | null>;

export const isGear = (item: Item): item is Item & { kind: ItemSlot } =>
  (ITEM_SLOTS as readonly string[]).includes(item.kind);

/** Damage per second times the damage that kills: what a set of gear is worth in a fight. */
function worth(equipped: Equipped, level: number): number {
  const s = sheet(equipped);
  const dps =
    sheetWeaponDamage(s, level, equipped.weapon?.weaponClass ?? 'baton', equipped.weapon !== null) *
    (1 + sheetCritChance(s) * (PLAYER.critMult - 1 + (s.critDamagePct ?? 0) / 100)) *
    (1 + (s.attackSpeedPct ?? 0) / 100);
  return dps * maxHpFor(level, s.retention ?? 0) * (1 + (s.armor ?? 0) / 100);
}

/** True when `item` makes the character stronger. The chosen weapon class always wins over another one. */
export function isBetter(sim: Sim, item: Item, wanted: WeaponClass): boolean {
  const inv = sim.world.get(Inventory);
  if (!inv || !isGear(item)) return false;
  const worn = inv.equipped[item.kind];
  if (item.kind === 'weapon' && worn) {
    if (worn.weaponClass === wanted && item.weaponClass !== wanted) return false;
    if (worn.weaponClass !== wanted && item.weaponClass === wanted) return true;
  }
  const level = sim.world.get(Run)?.level ?? 1;
  return worth({ ...inv.equipped, [item.kind]: item }, level) > worth(inv.equipped, level) * 1.01;
}

/** Puts on the first better item of the bag, if there is one. */
export function equipBetter(sim: Sim, wanted: WeaponClass): Command[] {
  const better = sim.world.get(Inventory)?.items.find((item) => isBetter(sim, item, wanted));
  return better ? [{ type: 'equip', itemId: better.id }] : [];
}
