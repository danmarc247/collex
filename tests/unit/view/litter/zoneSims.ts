/** One running Zone per tileset, as the debug menu starts it, for the litter tests. */
import { jumpToZone } from '../../../../src/game/deployZone';
import type { SimInternal } from '../../../../src/sim/create';
import { debugTravel } from '../../../../src/sim/debugTravel';
import type { Sim } from '../../../../src/sim/world/sim';
import { makeSim } from '../../sim/helpers';

export function zoneSim(tileset: string, seed = 7): Sim {
  const sim = makeSim({ scene: 'hub', seed });
  if (!debugTravel(sim as SimInternal, tileset) && !jumpToZone(sim, tileset))
    throw new Error(`Could not start ${tileset}`);
  if (sim.level.tilesetId !== tileset) throw new Error(`${tileset} has the look ${sim.level.tilesetId}`);
  return sim;
}
