/** What the services of Outpost IV show. Null anywhere else. */

import { observeRun } from '../../sim/observations';
import type { Sim } from '../../sim/sim';
import type { SimInternal } from '../../sim/systems/internal';
import { type Outpost4Services, outpost4Services } from '../../sim/systems/outpostIVServices';

export type { Outpost4Services };

/** Generates the shop only when something it depends on has changed: this runs on every frame. */
export function createOutpost4Feed(): (sim: Sim) => Outpost4Services | null {
  let shown: Outpost4Services | null = null;
  let key = '';
  return (sim) => {
    const r = observeRun(sim);
    if (r?.scene !== 'hub' || r.flow !== 'playing') {
      key = '';
      shown = null;
      return null;
    }
    const internal = sim as SimInternal;
    const progress = internal.outpostServices?.hubs.hub_bleach;
    const nextKey = JSON.stringify([
      internal.outpostServices?.seed,
      progress,
      r.depth,
      r.level,
      r.friction,
      r.deaths,
      r.sectorsCleared,
      r.bestDepth,
    ]);
    if (nextKey !== key) {
      key = nextKey;
      shown = outpost4Services(internal);
    }
    return shown;
  };
}
