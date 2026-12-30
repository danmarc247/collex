/** The talk that waits at a station of Outposts II to V, and what the station opens once it is over. */

import type { StationKind } from '../../sim/level';
import {
  type ExtendedHubStationActivity,
  type HubOperatorId,
  OPERATOR_TO_ACTIVITY,
} from '../../sim/npc/hubInteractionRouter';
import { nextOutpostGateBeat } from '../../sim/npc/outpostGateBeats';
import { nextOutpostTalk } from '../../sim/npc/outpostTalks';
import { isStoryOver } from '../../sim/npc/postStoryCast';
import type { Sim } from '../../sim/world/sim';

export function isHubOperator(station: StationKind): station is HubOperatorId {
  return station === 'merchant' || station === 'gaffer' || station === 'supervisor';
}

/** The panel that opens once the talk at a station is over. */
export interface PendingOperatorFallback {
  readonly station: StationKind;
  readonly activity: ExtendedStationActivityInput;
  readonly fromShortcut: boolean;
  /** Opens the station's own panel instead of `activity`. */
  readonly ownPanel?: boolean;
}

/** The panel a station has of its own. */
export const ownPanelOf = (station: StationKind, fromShortcut: boolean) =>
  ({ station, activity: 'station_service', fromShortcut, ownPanel: true }) as const;

/** What a station opens on every other visit: an operator its service, everyone else the own panel. */
export function afterTalk(station: StationKind, fromShortcut: boolean, hubDepth = 0) {
  if (hubDepth === 1 && station === 'vending')
    return { station, activity: 'stash_locker' as const, fromShortcut };
  return isHubOperator(station)
    ? { station, activity: OPERATOR_TO_ACTIVITY[station], fromShortcut }
    : ownPanelOf(station, fromShortcut);
}

export interface StationTalk {
  /** Remembered in the save. */
  readonly id: string;
  readonly inkKnot: string;
}

/** The gate's talk signs the way on, so it also plays after an ending; the others then stay silent. */
export function nextStationTalk(
  sim: Sim,
  hubDepth: number,
  station: StationKind,
  seen: ReadonlySet<string>,
  ending: string,
): StationTalk | null {
  return (
    (station === 'gate' ? nextOutpostGateBeat(sim, hubDepth, seen) : null) ??
    (isStoryOver(ending) ? null : nextOutpostTalk(sim, hubDepth, station, seen))
  );
}

export type ExtendedStationActivityInput =
  ExtendedHubStationActivity | 'shield_calibration' | 'foundry_forge';

export const EXTENDED_ACTIVITY_TO_STATION: Readonly<Record<ExtendedStationActivityInput, StationKind>> =
  Object.freeze({
    shop_merchant: 'merchant',
    bench_calibration: 'gaffer',
    board_bounties: 'supervisor',
    shield_calibration: 'gaffer',
    foundry_forge: 'proptable',
    telemetry_archive: 'dubbing',
    sector_gate: 'gate',
    armor_repair: 'proptable',
    proving_target_console: 'dubbing',
    stash_locker: 'vending',
    station_service: 'merchant',
    warp_gate: 'gate',
  });
