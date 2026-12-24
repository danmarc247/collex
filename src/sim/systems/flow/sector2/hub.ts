import type { AuthorizeOutpost3ResultContract } from '../../../content/contracts';
import type { Sim } from '../../../world/sim';
import { Clock } from '../../../world/traits';
import {
  authorizeSector3Outpost3,
  ensureSector2State,
  requireSector2Ops,
  setSector2Progress,
} from '../../flowState';
import { must } from '../../internal';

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
