/** Puts the optional side room on the last floor of a replayed Zone. */
import { type Level, placeSideRoom } from '../../level';
import type { Sim } from '../../world/sim';
import { isCampaignCleared, isCampaignZone } from '../campaignXp';

/** Call on a floor that was just built, before its props and its paths are read. */
export function addSideRoom(
  sim: Sim,
  level: Level,
  zoneId: string | null | undefined,
  floor: { readonly floorIndex: number; readonly totalFloors: number },
): void {
  if (floor.floorIndex < floor.totalFloors || !isCampaignZone(zoneId ?? '') || !isCampaignCleared(sim))
    return;
  Object.assign(level, placeSideRoom(level));
}
