import type { StationKind } from '../../sim/level';
import { type ExtendedHubStationActivity, OPERATOR_TO_ACTIVITY } from '../../sim/npc/hubInteractionRouter';

/** What a station opens after a talk: an operator its service, everyone else the own panel. */
export function afterTalk(station: StationKind, fromShortcut: boolean, hubDepth = 0) {
  if (hubDepth === 1 && station === 'vending')
    return { station, activity: 'stash_locker' as const, fromShortcut };
  const operator = station === 'merchant' || station === 'gaffer' || station === 'supervisor';
  return operator
    ? { station, activity: OPERATOR_TO_ACTIVITY[station], fromShortcut }
    : { station, activity: 'station_service' as const, fromShortcut, ownPanel: true };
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
