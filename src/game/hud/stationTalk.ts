import type { StationKind } from '../../sim/level';
import { OPERATOR_TO_ACTIVITY } from '../../sim/npc/hubInteractionRouter';

/** What a station opens after a talk: an operator its service, everyone else the own panel. */
export function afterTalk(station: StationKind, fromShortcut: boolean, hubDepth = 0) {
  if (hubDepth === 1 && station === 'vending')
    return { station, activity: 'stash_locker' as const, fromShortcut };
  const operator = station === 'merchant' || station === 'gaffer' || station === 'supervisor';
  return operator
    ? { station, activity: OPERATOR_TO_ACTIVITY[station], fromShortcut }
    : { station, activity: 'station_service' as const, fromShortcut, ownPanel: true };
}
