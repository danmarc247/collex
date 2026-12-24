import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { authorizeSector3Outpost3 } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { xpForLevel } from '../../../src/sim/systems/rating';
import { noActions } from '../../../src/sim/world/actions';
import { Drop, Run } from '../../../src/sim/world/traits';
import { deployZone, descend, descentOf, killAll, summonBoss } from './campaignRun';

/** Points that a zone may be off its target. */
export const TOLERANCE = 3;

export interface RarityCount {
  /** Kills everything in `zones`, in order, with one character of `level`, and counts the items. */
  run(zones: readonly string[], seed: number, level?: number): void;
  items(zone: string): number;
  /** Items above Common, in percent of all items of these zones without their bosses. */
  share(...zones: string[]): number;
}

export function createRarityCount(): RarityCount {
  const all = new Map<string, number>();
  const better = new Map<string, number>();
  const add = (to: Map<string, number>, zone: string) => to.set(zone, (to.get(zone) ?? 0) + 1);
  const sum = (of: Map<string, number>, zones: string[]) => zones.reduce((n, z) => n + (of.get(z) ?? 0), 0);

  /** Counts and removes the items on the floor. */
  function countItems(sim: SimInternal, zone: string): void {
    for (const e of sim.world.query(Drop)) {
      const item = e.get(Drop)?.item;
      if (!item) continue;
      add(all, zone);
      if (item.tier > 1) add(better, zone);
      e.destroy();
    }
  }

  return {
    run(zones, seed, level = 1) {
      const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
      const r = sim.world.get(Run);
      if (r) sim.world.set(Run, { ...r, level, xp: 0, xpNext: xpForLevel(level) });
      authorizeSector3Outpost3(sim);
      for (const zone of zones) {
        deployZone(sim, zone);
        for (;;) {
          killAll(sim);
          const descent = descentOf(sim);
          if (!descent) throw new Error('no descent');
          if (descent.currentFloor >= descent.totalFloors) break;
          countItems(sim, zone);
          step(sim, noActions());
          descend(sim);
        }
        countItems(sim, zone);
        const boss = summonBoss(sim);
        countItems(sim, zone);
        killAll(sim, [boss]);
        step(sim, noActions());
      }
      destroySim(sim);
    },
    items: (zone) => all.get(zone) ?? 0,
    share: (...zones) => (100 * sum(better, zones)) / Math.max(1, sum(all, zones)),
  };
}
