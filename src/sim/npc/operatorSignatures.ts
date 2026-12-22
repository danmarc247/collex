/** What the operators of the outposts sign when they have said their piece: the way to the next outpost. */
import type { Sim } from '../sim';
import {
  authorizeSector1KrollTransit,
  completeSector1PreExitBriefing,
  completeSector2PreExitBriefing,
  completeSector3PreExitBriefing,
  getSector1Progress,
  signOutpost5,
  signSector1TelemetrySeal,
} from '../systems/flow';

const SIGNS: Readonly<Record<string, (sim: Sim) => boolean>> = {
  supervisor_outpost2_authorization: (sim) => authorizeSector1KrollTransit(sim).changed,
  supervisor_outpost2_telemetry_seal: (sim) => signSector1TelemetrySeal(sim).changed,
  hub2_gate_all_zones_clear: (sim) => completeSector2PreExitBriefing(sim).changed,
  hub3_gate_all_zones_clear: (sim) => completeSector3PreExitBriefing(sim).changed,
  hub4_gate_all_zones_clear: signOutpost5,
};

/** Signs what this talk stands for. True when the progress changed and needs saving. */
export function signForBeat(sim: Sim, beatId: string): boolean {
  let changed = SIGNS[beatId]?.(sim) ?? false;
  const progress = getSector1Progress(sim);
  if (progress.krollTransitAuthorized && progress.telemetrySealSigned) {
    changed = completeSector1PreExitBriefing(sim).changed || changed;
  }
  return changed;
}

/** Until 22 Dec 2026 the talk at the gate of Outpost II signed nothing (Collex-h1q3); older saves get it now. */
export function repairSignatures(sim: Sim, seen: ReadonlySet<string>): void {
  if (seen.has('hub2_gate_all_zones_clear')) completeSector2PreExitBriefing(sim);
}
