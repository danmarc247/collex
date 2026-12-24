/** Matched equipment profiles for isolated combat. Never persist these inventories. */
import {
  generateItem,
  type InventoryState,
  ITEM_SLOTS,
  MAX_CALIBRATION,
  type WeaponClass,
} from '../../../../src/sim/items';
import { getActiveChassisProfile } from '../../../../src/sim/systems/chassisProfiles';
import { refreshStats } from '../../../../src/sim/systems/flow';
import { must, type SimInternal } from '../../../../src/sim/systems/internal';
import { previewLoadout } from '../../../../src/sim/systems/loadoutPreview';
import { getPassiveSkillsState } from '../../../../src/sim/systems/survivalPassives';
import { Health, Inventory, Run } from '../../../../src/sim/world/traits';

export const profiles = ['empty', 'starter', 'old', 'earned', 'high'] as const;
export type Profile = (typeof profiles)[number];
export type Equipment = InventoryState['equipped'];

export function equipProfile(
  sim: SimInternal,
  level: number,
  weapon: WeaponClass,
  profile: Profile,
  earned: Equipment,
) {
  const bag = must(sim.world.get(Inventory));
  sim.world.set(Run, { ...must(sim.world.get(Run)), level });
  bag.items = [];
  bag.stims = 3;
  bag.equipped = structuredClone(earned);
  for (const kind of ITEM_SLOTS) {
    if (profile === 'earned') continue;
    if (profile === 'empty' || (profile === 'starter' && kind !== 'weapon')) {
      bag.equipped[kind] = null;
      continue;
    }
    const itemLevel = profile === 'starter' ? 1 : profile === 'old' ? Math.max(1, level - 10) : level;
    const tier = profile === 'high' ? 5 : itemLevel === 1 ? 1 : 2;
    const item = generateItem(sim.rng.loot, bag, {
      kind,
      level: itemLevel,
      tier,
      ...(kind === 'weapon' ? { weaponClass: weapon } : {}),
    });
    if (profile === 'high') {
      item.calibration = MAX_CALIBRATION;
      if (item.sockets) {
        for (const socket of ['lens', 'cue'] as const)
          item.sockets[socket] = generateItem(sim.rng.loot, bag, { kind: socket, tier: 5, level });
      }
    }
    bag.equipped[kind] = item;
  }
  bag.nextId = Math.max(
    bag.nextId,
    ...Object.values(bag.equipped).flatMap((item) =>
      item ? [item.id + 1, (item.sockets?.cue?.id ?? 0) + 1, (item.sockets?.lens?.id ?? 0) + 1] : [],
    ),
  );
  refreshStats(sim);
}

export function power(sim: SimInternal) {
  const inv = must(sim.world.get(Inventory));
  const level = must(sim.world.get(Run)).level;
  const p = previewLoadout(inv.equipped, level, getActiveChassisProfile(sim), inv.sovereignCatalysts);
  return {
    level,
    weapon: p.weaponClass,
    damage: p.weaponDamage,
    dps: p.dps,
    armor: p.armor,
    hp: must(sim.player?.get(Health)).max,
    crit: p.critChance,
    passives: Object.values(getPassiveSkillsState(sim).unlocked).filter(Boolean).length,
  };
}
