/** After any ending the operators have one closing talk each, and nothing else to report. */
import { getPostStoryBeatForNpc } from '../hubInteractionRouter';
import { postStoryNpcId, STATION_OF_ROLE } from '../postStoryCast';
import { createDebriefTracker } from './debriefs';
import type { DebriefTrackerState } from './debriefTypes';

/** True while the closing talk of whoever works at `station` is still unheard. */
export function closingTalkWaits(station: string, seen: ReadonlySet<string>, hubDepth: number): boolean {
  return !seen.has(getPostStoryBeatForNpc(postStoryNpcId(station, hubDepth)).id);
}

/** Lights the beacon of every operator whose closing talk in this outpost is still unheard. */
export function postStoryDebriefs(seen: ReadonlySet<string>, hubDepth: number): DebriefTrackerState {
  const waiting = (station: string): string[] =>
    closingTalkWaits(station, seen, hubDepth)
      ? [getPostStoryBeatForNpc(postStoryNpcId(station, hubDepth)).id]
      : [];
  return createDebriefTracker({
    pell: waiting(STATION_OF_ROLE.quartermaster),
    solis: waiting(STATION_OF_ROLE.optics_tech),
    kroll: waiting(STATION_OF_ROLE.telemetry_archivist),
  });
}
