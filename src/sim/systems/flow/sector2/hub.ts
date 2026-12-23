import type {
  AuthorizeOutpost3ResultContract,
  CampaignHubId,
  Sector2HubTravelCheckResultContract,
} from '../../../content/contracts';
import type { Sim } from '../../../sim';
import { Clock } from '../../../traits';
import {
  ensureSector2State,
  loadLevel,
  requireSector2Ops,
  resolveHubDepth,
  setSector2Progress,
} from '../../flowState';
import { must, type SimInternal } from '../../internal';
import { authorizeSector3Outpost3 } from '../sector3/hub';

/** Records Outpost II Sector 02 transit authorization sign-off on `sim`. */
export function authorizeSector2FoundryTransit(sim: Sim): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().authorizeFoundryTransit(s2.progress, { tick });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Records completion of the Outpost II Foundry Telemetry Seal on `sim`. */
export function signSector2FoundryTelemetrySeal(sim: Sim): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().signFoundryTelemetrySeal(s2.progress, { tick });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Applies pre-exit Outpost III authorization flags on `sim`. */
export function authorizeSector2Outpost3Exit(
  sim: Sim,
  options: {
    readonly foundryTransitAuthorized?: boolean;
    readonly foundryTelemetrySealSigned?: boolean;
  } = {},
): AuthorizeOutpost3ResultContract {
  const s2 = ensureSector2State(sim);
  const tick = must(sim.world.get(Clock)).tick;
  const res = requireSector2Ops().authorizeOutpost3Exit(s2.progress, {
    foundryTransitAuthorized: options.foundryTransitAuthorized,
    foundryTelemetrySealSigned: options.foundryTelemetrySealSigned,
    tick,
  });
  setSector2Progress(sim, s2, res.state);
  s2.dirty = true;
  if (res.authorized) {
    authorizeSector3Outpost3(sim);
  }
  return res;
}

/** Completes the Outpost II pre-exit briefing, transitioning Outpost III to `'authorized_open'` once all 3 Sector 2 zones clear. */
export function completeSector2PreExitBriefing(sim: Sim): AuthorizeOutpost3ResultContract {
  return authorizeSector2Outpost3Exit(sim);
}

/** Checks whether Outpost III (`hub_gallery`) is currently unlocked for transit. */
export function canTravelToOutpost3(sim: Sim): Sector2HubTravelCheckResultContract {
  const ops2 = requireSector2Ops();
  return ops2.canTravelToHub(ensureSector2State(sim).progress, ops2.outpost3HubId);
}

/** Attempts to travel from Sector 2 to a hub (`projection_sanctuary`, `hub_foundry`, `hub_gallery`, etc.). */
export function travelToSector2Hub(
  sim: Sim,
  hubId: CampaignHubId | string,
): Sector2HubTravelCheckResultContract {
  const s = sim as SimInternal;
  const s2 = ensureSector2State(s);
  const ops2 = requireSector2Ops();
  const check = ops2.canTravelToHub(s2.progress, hubId);
  if (!check.allowed) {
    return check;
  }

  if (s2.activeZoneId && s2.descent) {
    setSector2Progress(
      s,
      s2,
      ops2.saveFloorCheckpoint(s2.progress, s2.activeZoneId, s2.descent.currentFloor),
    );
    s2.dirty = true;
  }
  s2.activeZoneId = null;
  s2.descent = null;
  s2.zoneLevel = null;
  s2.bossLevel = null;
  s2.bossEntity = null;
  s2.lastDescentEvents = [];

  if (s.act2Hazards) {
    requireSector2Ops().resetAct2HazardExposure(s);
  }
  const targetDepth = resolveHubDepth(hubId, 1);
  loadLevel(s, 'hub', targetDepth);
  return check;
}
