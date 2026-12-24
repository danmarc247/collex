/** What the shop of Outposts III to V shows. Null anywhere else. */

import { observeRun } from '../../sim/observations';
import { type OutpostServices, outpostServices, type SimInternal } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';

export type { OutpostServices };

/** Generates the shop only when something it depends on has changed: this runs on every frame. */
export function createOutpostServicesFeed(): (sim: Sim) => OutpostServices | null {
  let shown: OutpostServices | null = null;
  let key = '';
  return (sim) => {
    const r = observeRun(sim);
    if (r?.scene !== 'hub' || r.flow !== 'playing') {
      key = '';
      shown = null;
      return null;
    }
    const internal = sim as SimInternal;
    const nextKey = JSON.stringify([
      internal.outpostServices,
      r.depth,
      r.level,
      r.friction,
      r.deaths,
      r.sectorsCleared,
    ]);
    if (nextKey !== key) {
      key = nextKey;
      shown = outpostServices(internal);
    }
    return shown;
  };
}
