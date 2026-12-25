/** Shared campaign loadout for simulation and Playwright fixtures. */
import type { SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import type { Tier, WeaponClass } from '../../../src/sim/items/types';
import { refreshStats } from '../../../src/sim/systems/flow';
import { must } from '../../../src/sim/systems/internal';
import { Health, Inventory, Run } from '../../../src/sim/world/traits';

export interface Fighter {
  readonly level: number;
  readonly tier: Tier;
  readonly weapon: WeaponClass;
  readonly skills: boolean;
}

export function equipFighter(sim: SimInternal, f: Omit<Fighter, 'skills'>): void {
  sim.world.set(Run, { ...must(sim.world.get(Run)), level: f.level });
  const bag = must(sim.world.get(Inventory));
  for (const kind of ['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
    bag.equipped[kind] = generateItem(sim.rng.loot, bag, {
      tier: f.tier,
      level: f.level,
      kind,
      ...(kind === 'weapon' ? { weaponClass: f.weapon } : {}),
    });
  }
  refreshStats(sim);
  if (sim.player) {
    const h = sim.player.get(Health);
    if (h) sim.player.set(Health, { hp: h.max, max: h.max });
    refreshStats(sim);
  }
}
