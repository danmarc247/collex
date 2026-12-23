import type { CampaignHubId } from '../../../content/contracts';
import type { Sim } from '../../../sim';
import { Clock } from '../../../traits';
import {
  ensureSector1State,
  loadLevel,
  recordLoreId,
  resolveHubDepth,
  setSector1Progress,
} from '../../flowState';
import { must, type SimInternal } from '../../internal';
import {
  type AuthorizeOutpost2Result,
  authorizeKrollTransit,
  authorizeOutpost2Exit,
  canTravelToHub,
  type HubTravelCheckResult,
  OUTPOST_2_HUB_ID,
  saveFloorCheckpoint,
  signOutpostTelemetrySeal,
} from '../../sectorProgress';

/** Records Vesper Kroll's Sector 01 transit authorization on `sim`. */
export function authorizeSector1KrollTransit(sim: Sim): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = authorizeKrollTransit(s1.progress, { tick });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/** Records completion of the Final Outpost-04 Telemetry Seal on `sim`. */
export function signSector1TelemetrySeal(sim: Sim): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = signOutpostTelemetrySeal(s1.progress, { tick });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/** Applies pre-exit Outpost II authorization flags on `sim` (optionally recording a lore log ID). */
export function authorizeSector1Outpost2Exit(
  sim: Sim,
  options: {
    readonly krollTransitAuthorized?: boolean;
    readonly telemetrySealSigned?: boolean;
    readonly loreId?: string;
  } = {},
): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  if (options.loreId) {
    recordLoreId(s1, options.loreId);
  }
  const res = authorizeOutpost2Exit(s1.progress, {
    krollTransitAuthorized: options.krollTransitAuthorized,
    telemetrySealSigned: options.telemetrySealSigned,
    tick,
  });
  setSector1Progress(sim, s1, res.state);
  s1.dirty = true;
  return res;
}

/**
 * Completes the pre-exit briefing / `log-sector-07` authorization, transitioning Outpost II
 * from `'awaiting_exit_lore'` to `'authorized_open'` once all 3 Sector 1 zones are cleared.
 */
export function completeSector1PreExitBriefing(sim: Sim, loreId = 'log-sector-07'): AuthorizeOutpost2Result {
  const s1 = ensureSector1State(sim);
  recordLoreId(s1, loreId);
  const res = authorizeSector1Outpost2Exit(sim, { loreId });
  if (res.authorized) {
    recordLoreId(s1, 'log-sector-06');
  }
  return res;
}

/** Checks whether Outpost II (`hub_foundry`) is currently unlocked for transit. */
export function canTravelToOutpost2(sim: Sim): HubTravelCheckResult {
  return canTravelToHub(ensureSector1State(sim).progress, OUTPOST_2_HUB_ID);
}

/** Attempts to travel to a hub (`projection_sanctuary`, `hub_foundry`, etc.) enforcing `canTravelToHub`. */
export function travelToSectorHub(sim: Sim, hubId: CampaignHubId | string): HubTravelCheckResult {
  const s = sim as SimInternal;
  const s1 = ensureSector1State(s);
  const check = canTravelToHub(s1.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s1.activeZoneId && s1.descent) {
    setSector1Progress(s, s1, saveFloorCheckpoint(s1.progress, s1.activeZoneId, s1.descent.currentFloor));
    s1.dirty = true;
  }
  s1.activeZoneId = null;
  s1.descent = null;
  s1.bossEntity = null;
  s1.lastDescentEvents = [];

  const targetDepth = resolveHubDepth(hubId, 0);
  loadLevel(s, 'hub', targetDepth);
  return check;
}
