/** Links a deployment and its floors to the contract that was chosen at the gate. */
import type { Level } from '../../level';
import type { Sim } from '../../world/sim';
import { isCampaignCleared, isCampaignZone } from '../campaignXp';
import { runContracts, setRunContracts } from '../zoneRuns';
import { setReplayFloor } from './active';
import { offersFor } from './offers';

/**
 * Takes the chosen offer for the run about to start; without one the run is an ordinary replay. False when
 * the offer is not on the board, or when the Zone has an open run: that one keeps what it began with.
 */
export function chooseContract(sim: Sim, zoneId: string, offerId: string | undefined): boolean {
  if (offerId === undefined) {
    setRunContracts(sim, zoneId, []);
    return true;
  }
  const offer = offersFor(sim, zoneId).find((o) => o.id === offerId);
  return offer !== undefined && setRunContracts(sim, zoneId, offer.contracts);
}

/** Call before a campaign floor is populated, so that a contract can change its enemies. */
export function beginReplayFloor(
  sim: Sim,
  level: Level,
  floor: { readonly zoneId: string; readonly floor: number; readonly totalFloors: number } | null,
): void {
  const replayed = floor !== null && isCampaignZone(floor.zoneId) && isCampaignCleared(sim);
  setReplayFloor(sim, level, replayed ? { ...floor, contracts: runContracts(sim, floor.zoneId) } : null);
}
