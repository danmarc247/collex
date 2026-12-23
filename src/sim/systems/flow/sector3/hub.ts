import type {
  AuthorizeOutpost4ResultContract,
  CampaignHubId,
  Sector3HubTravelCheckResultContract,
  Sector3ProgressContract,
} from '../../../content/contracts';
import type { Sim } from '../../../sim';
import { Clock } from '../../../traits';
import {
  ensureSector3State,
  loadLevel,
  requireSector3Ops,
  resolveHubDepth,
  setSector3Progress,
} from '../../flowState';
import { must, type SimInternal } from '../../internal';

/** Authorizes Outpost III (`hub_gallery`) entry on `sim`'s Sector 3 progression, unlocking `bloom_gallery`. */
export function authorizeSector3Outpost3(sim: Sim): Sector3ProgressContract {
  const s3 = ensureSector3State(sim);
  const next = requireSector3Ops().authorizeOutpost3(s3.progress);
  if (next !== s3.progress) {
    setSector3Progress(sim, s3, next);
    s3.dirty = true;
  }
  return s3.progress;
}

/** Records Outpost III Sector 03 transit authorization sign-off on `sim`. */
export function authorizeSector3GalleryTransit(sim: Sim): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().authorizeGalleryTransit(s3.progress, { tick });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Records completion of the Outpost III Optic Telemetry Seal on `sim`. */
export function signSector3GalleryTelemetrySeal(sim: Sim): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().signGalleryTelemetrySeal(s3.progress, { tick });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Applies pre-exit Outpost IV authorization flags on `sim`. */
export function authorizeSector3Outpost4Exit(
  sim: Sim,
  options: {
    readonly galleryTransitAuthorized?: boolean;
    readonly galleryTelemetrySealSigned?: boolean;
  } = {},
): AuthorizeOutpost4ResultContract {
  const s3 = ensureSector3State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector3Ops().authorizeOutpost4Exit(s3.progress, {
    galleryTransitAuthorized: options.galleryTransitAuthorized,
    galleryTelemetrySealSigned: options.galleryTelemetrySealSigned,
    tick,
  });
  setSector3Progress(sim, s3, res.state);
  s3.dirty = true;
  return res;
}

/** Completes the Outpost III pre-exit briefing, transitioning Outpost IV to `'authorized_open'` once all 3 Sector 3 zones clear. */
export function completeSector3PreExitBriefing(sim: Sim): AuthorizeOutpost4ResultContract {
  return authorizeSector3Outpost4Exit(sim);
}

/** Checks whether Outpost IV (`hub_bleach`) is currently unlocked for transit. */
export function canTravelToOutpost4(sim: Sim): Sector3HubTravelCheckResultContract {
  const ops3 = requireSector3Ops();
  return ops3.canTravelToHub(ensureSector3State(sim).progress, ops3.outpost4HubId);
}

/** Attempts to travel from Sector 3 to a hub (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, `hub_bleach`, etc.). */
export function travelToSector3Hub(
  sim: Sim,
  hubId: CampaignHubId | string,
): Sector3HubTravelCheckResultContract {
  const s = sim as SimInternal;
  const s3 = ensureSector3State(s);
  const ops3 = requireSector3Ops();
  const check = ops3.canTravelToHub(s3.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s3.activeZoneId && s3.descent) {
    setSector3Progress(
      s,
      s3,
      ops3.saveFloorCheckpoint(s3.progress, s3.activeZoneId, s3.descent.currentFloor),
    );
    s3.dirty = true;
  }
  s3.activeZoneId = null;
  s3.descent = null;
  s3.zoneLevel = null;
  s3.bossLevel = null;
  s3.bossEntity = null;
  s3.lastDescentEvents = [];

  const targetDepth = resolveHubDepth(hubId, 2);
  loadLevel(s, 'hub', targetDepth);
  return check;
}
