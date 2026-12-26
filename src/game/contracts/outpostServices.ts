/** What the shop of Outposts III to V shows. Null anywhere else. */

import {
  OUTPOST_SERVICE_HUB_IDS,
  type OutpostHubProgress,
  type OutpostServicesState,
} from '../../sim/economy';
import { observeRun } from '../../sim/observations';
import { type OutpostServices, outpostServices, type SimInternal } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';

export type { OutpostServices };

interface CachedHub {
  unlocked: boolean;
  standingPoints: number;
  standingTier: number;
  restockCycle: number;
  tradesCompleted: number;
  craftsCompleted: number;
  purchased: number[];
}

function makeCachedHub(): CachedHub {
  return {
    unlocked: false,
    standingPoints: -1,
    standingTier: -1,
    restockCycle: -1,
    tradesCompleted: -1,
    craftsCompleted: -1,
    purchased: [],
  };
}

function sameAndSyncHub(cached: CachedHub, live: OutpostHubProgress): boolean {
  let same =
    cached.unlocked === live.unlocked &&
    cached.standingPoints === live.standingPoints &&
    cached.standingTier === live.standingTier &&
    cached.restockCycle === live.restockCycle &&
    cached.tradesCompleted === live.tradesCompleted &&
    cached.craftsCompleted === live.craftsCompleted &&
    cached.purchased.length === live.purchasedOfferIndices.length;
  if (same) {
    for (let i = 0; i < live.purchasedOfferIndices.length; i++) {
      if (cached.purchased[i] !== live.purchasedOfferIndices[i]) {
        same = false;
        break;
      }
    }
  }
  if (!same) {
    cached.unlocked = live.unlocked;
    cached.standingPoints = live.standingPoints;
    cached.standingTier = live.standingTier;
    cached.restockCycle = live.restockCycle;
    cached.tradesCompleted = live.tradesCompleted;
    cached.craftsCompleted = live.craftsCompleted;
    cached.purchased.length = live.purchasedOfferIndices.length;
    for (let i = 0; i < live.purchasedOfferIndices.length; i++) {
      cached.purchased[i] = live.purchasedOfferIndices[i] ?? 0;
    }
  }
  return same;
}

/** Generates the shop only when something it depends on has changed: this runs on every frame. */
export function createOutpostServicesFeed(): (sim: Sim) => OutpostServices | null {
  let shown: OutpostServices | null = null;
  let initialized = false;
  let lastServices: OutpostServicesState | undefined;
  let lastSeed = Number.NaN;
  let lastMaxSector = -1;
  let lastDepth = -1;
  let lastLevel = -1;
  let lastFriction = Number.NaN;
  let lastDeaths = -1;
  let lastSectorsCleared = -1;
  const cachedHubs: CachedHub[] = OUTPOST_SERVICE_HUB_IDS.map(makeCachedHub);

  return (sim) => {
    const r = observeRun(sim);
    if (r?.scene !== 'hub' || r.flow !== 'playing') {
      initialized = false;
      lastServices = undefined;
      shown = null;
      return null;
    }
    const internal = sim as SimInternal;
    const svc = internal.outpostServices;
    let same =
      initialized &&
      svc === lastServices &&
      r.depth === lastDepth &&
      r.level === lastLevel &&
      r.friction === lastFriction &&
      r.deaths === lastDeaths &&
      r.sectorsCleared === lastSectorsCleared;

    if (svc) {
      if (!initialized || svc.seed !== lastSeed || svc.maxSector !== lastMaxSector) {
        same = false;
        lastSeed = svc.seed;
        lastMaxSector = svc.maxSector;
      }
      for (let i = 0; i < OUTPOST_SERVICE_HUB_IDS.length; i++) {
        const hubId = OUTPOST_SERVICE_HUB_IDS[i];
        const cached = cachedHubs[i];
        if (!hubId || !cached) continue;
        const live = svc.hubs[hubId];
        if (!live) continue;
        if (!sameAndSyncHub(cached, live)) same = false;
      }
    }

    if (!same) {
      initialized = true;
      lastServices = svc;
      lastDepth = r.depth;
      lastLevel = r.level;
      lastFriction = r.friction;
      lastDeaths = r.deaths;
      lastSectorsCleared = r.sectorsCleared;
      shown = outpostServices(internal);
    }
    return shown;
  };
}
