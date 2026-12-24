/** Unlocking outposts and standing with them. */

import {
  OUTPOST_SERVICE_HUB_IDS,
  type OutpostServiceHubId,
  STANDING_THRESHOLDS,
  type StandingTier,
} from './ids';
import type { OutpostServicesState } from './schemas';
import { OUTPOST_SERVICE_CATALOG } from './services.data';

export function standingTierForPoints(points: number): StandingTier {
  const safe = Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;
  if (safe >= STANDING_THRESHOLDS[4]) return 4;
  if (safe >= STANDING_THRESHOLDS[3]) return 3;
  if (safe >= STANDING_THRESHOLDS[2]) return 2;
  return 1;
}

/** Returns true when `hubId` is unlocked either explicitly or by campaign sector progress. */
export function isOutpostUnlocked(state: OutpostServicesState, hubId: OutpostServiceHubId): boolean {
  const spec = OUTPOST_SERVICE_CATALOG[hubId];
  return state.hubs[hubId].unlocked || state.maxSector >= spec.sector;
}

/**
 * Advances `maxSector` (monotonically) and unlocks newly reached Outpost II–V hubs.
 * Returns the list of hub ids newly unlocked by this call.
 */
export function unlockOutpostsForSector(
  state: OutpostServicesState,
  sector: 1 | 2 | 3 | 4 | 5,
): OutpostServiceHubId[] {
  const clamped = Math.max(1, Math.min(5, Math.floor(sector))) as 1 | 2 | 3 | 4 | 5;
  if (clamped > state.maxSector) {
    state.maxSector = clamped;
  }
  const newlyUnlocked: OutpostServiceHubId[] = [];
  for (const hubId of OUTPOST_SERVICE_HUB_IDS) {
    const spec = OUTPOST_SERVICE_CATALOG[hubId];
    if (state.maxSector >= spec.sector && !state.hubs[hubId].unlocked) {
      state.hubs[hubId].unlocked = true;
      newlyUnlocked.push(hubId);
    }
  }
  return newlyUnlocked;
}

export interface StandingUpdateResult {
  readonly ok: boolean;
  readonly reason?: 'outpost_locked' | 'invalid_points';
  readonly hubId: OutpostServiceHubId;
  readonly previousTier: StandingTier;
  readonly newTier: StandingTier;
  readonly standingPoints: number;
  readonly unlockedTierUp: boolean;
}

/** Adds standing points to an unlocked Outpost II–V hub and updates its Standing Tier (`1..4`). */
export function awardOutpostStanding(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
  points: number,
  source: 'trade' | 'craft' | 'supply' = 'supply',
): StandingUpdateResult {
  const progress = state.hubs[hubId];
  if (!isOutpostUnlocked(state, hubId)) {
    return {
      ok: false,
      reason: 'outpost_locked',
      hubId,
      previousTier: progress.standingTier,
      newTier: progress.standingTier,
      standingPoints: progress.standingPoints,
      unlockedTierUp: false,
    };
  }
  if (!Number.isFinite(points) || points < 0) {
    return {
      ok: false,
      reason: 'invalid_points',
      hubId,
      previousTier: progress.standingTier,
      newTier: progress.standingTier,
      standingPoints: progress.standingPoints,
      unlockedTierUp: false,
    };
  }

  const prevTier = progress.standingTier;
  progress.standingPoints += Math.floor(points);
  progress.standingTier = standingTierForPoints(progress.standingPoints);
  if (source === 'trade') progress.tradesCompleted += 1;
  if (source === 'craft') progress.craftsCompleted += 1;

  return {
    ok: true,
    hubId,
    previousTier: prevTier,
    newTier: progress.standingTier,
    standingPoints: progress.standingPoints,
    unlockedTierUp: progress.standingTier > prevTier,
  };
}
