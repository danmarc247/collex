/** Outpost state: start values and reading it from a save. */

import { OUTPOST_SERVICE_HUB_IDS, type OutpostServiceHubId } from './ids';
import { type OutpostHubProgress, type OutpostServicesState, OutpostServicesStateSchema } from './schemas';
import { OUTPOST_SERVICE_CATALOG } from './services.data';
import { standingTierForPoints } from './standing';

function createHubProgress(hubId: OutpostServiceHubId, unlocked: boolean): OutpostHubProgress {
  return {
    hubId,
    unlocked,
    standingPoints: 0,
    standingTier: 1,
    restockCycle: 0,
    tradesCompleted: 0,
    craftsCompleted: 0,
    supplyTasksCompleted: [],
    purchasedOfferIndices: [],
  };
}

/**
 * Creates a deterministic Outpost II–V services state, automatically unlocking outposts
 * whose sector (`2..5`) is `<= maxSector`.
 */
export function createOutpostServicesState(
  seed: number,
  maxSector: 1 | 2 | 3 | 4 | 5 = 2,
): OutpostServicesState {
  const clampedInst = Math.max(1, Math.min(5, Math.floor(maxSector))) as 1 | 2 | 3 | 4 | 5;
  return {
    seed: seed | 0,
    maxSector: clampedInst,
    hubs: {
      hub_foundry: createHubProgress('hub_foundry', clampedInst >= 2),
      hub_gallery: createHubProgress('hub_gallery', clampedInst >= 3),
      hub_bleach: createHubProgress('hub_bleach', clampedInst >= 4),
      hub_collapse: createHubProgress('hub_collapse', clampedInst >= 5),
    },
  };
}

/** Safely parses persisted Outpost II–V services state with deterministic fallback defaults. */
export function parseOutpostServicesState(raw: unknown, fallbackSeed = 1): OutpostServicesState {
  const parsed = OutpostServicesStateSchema.safeParse(raw);
  if (!parsed.success) return createOutpostServicesState(fallbackSeed, 2);
  const data = parsed.data;
  for (const hubId of OUTPOST_SERVICE_HUB_IDS) {
    const progress = data.hubs[hubId];
    progress.standingTier = standingTierForPoints(progress.standingPoints);
    if (data.maxSector >= OUTPOST_SERVICE_CATALOG[hubId].sector) {
      progress.unlocked = true;
    }
  }
  return data;
}

/** Alias for `parseOutpostServicesState` matching campaign persistence helper naming. */
export const parseOutpostServicesStateOrDefault = parseOutpostServicesState;
