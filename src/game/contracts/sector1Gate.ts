/** What the gate of Outpost-04 shows: the Sector I zones with their locks and the way to Outpost II. */

import { observeClock } from '../../sim/observations';
import type { Sim } from '../../sim/sim';
import { getSector1Progress, isOutpost2Open, isPrologueZone1Unlocked } from '../../sim/systems/flow';
import { resolveZoneFloorCount } from '../../sim/systems/sectorFloorDescent';
import {
  canTravelToHub,
  getFloorCheckpoint,
  isZoneUnlocked,
  OUTPOST_2_HUB_ID,
  SECTOR1_ZONE_IDS,
  SECTOR1_ZONE_LABELS,
  type Sector1ZoneId,
  type ZoneClearanceStatus,
} from '../../sim/systems/sectorProgress';

export interface Sector1GateZone {
  readonly id: Sector1ZoneId;
  readonly label: string;
  readonly status: ZoneClearanceStatus;
  readonly unlocked: boolean;
  readonly floors: number;
  /** Floor the next deployment starts on. */
  readonly nextFloor: number;
}

export interface Sector1GateState {
  readonly zones: readonly Sector1GateZone[];
  readonly outpost2Open: boolean;
  /** Why Outpost II is closed, for the player; `null` when open. */
  readonly outpost2Reason: 'zones' | 'exit_lore' | null;
  /** Zone the start button deploys to: the first open one that is not cleared, else the last. */
  readonly suggestedZoneId: Sector1ZoneId;
}

export function buildSector1GateState(sim: Sim): Sector1GateState {
  const progress = getSector1Progress(sim);
  const seed = observeClock(sim)?.seed ?? 0;
  const prologueDone = isPrologueZone1Unlocked(sim);
  const zones = SECTOR1_ZONE_IDS.map(
    (id): Sector1GateZone => ({
      id,
      label: SECTOR1_ZONE_LABELS[id],
      status: progress.zones[id].status,
      unlocked: prologueDone && isZoneUnlocked(progress, id),
      floors: resolveZoneFloorCount(seed, id),
      nextFloor: getFloorCheckpoint(progress, id),
    }),
  );
  const outpost2Open = isOutpost2Open(sim);
  const transit = canTravelToHub(progress, OUTPOST_2_HUB_ID);
  const next =
    zones.find((z) => z.unlocked && z.status !== 'cleared') ?? zones.filter((z) => z.unlocked).at(-1);
  return {
    zones,
    outpost2Open,
    outpost2Reason: outpost2Open ? null : transit.remainingZoneIds.length > 0 ? 'zones' : 'exit_lore',
    suggestedZoneId: next?.id ?? 'corroded_noir',
  };
}

/** True when both states show the same thing, so the HUD keeps its object and does not rebuild. */
export function sameSector1Gate(a: Sector1GateState | null, b: Sector1GateState | null): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
