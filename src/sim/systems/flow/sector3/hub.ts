import type { AuthorizeOutpost4ResultContract } from '../../../content/sector3Contracts';
import type { Sim } from '../../../world/sim';
import { Clock } from '../../../world/traits';
import { ensureSector3State, requireSector3Ops, setSector3Progress } from '../../flowState';
import { must } from '../../internal';

export { authorizeSector3Outpost3 } from './state';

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
