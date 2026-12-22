/** The talk that waits at a station of Outposts II to V, and what the station opens once it is over. */

import type { StationKind } from '../../sim/level';
import type { HubOperatorId } from '../../sim/npc/hubInteractionRouter';
import { OPERATOR_TO_ACTIVITY } from '../../sim/npc/hubInteractionRouter';
import { nextOutpostGateBeat } from '../../sim/npc/outpostGateBeats';
import { nextOutpostTalk } from '../../sim/npc/outpostTalks';
import type { Sim } from '../../sim/sim';

export interface StationTalk {
  /** Remembered in the save. */
  readonly id: string;
  readonly inkKnot: string;
  /** What an operator opens on every other visit; null for the station's own panel. */
  readonly activity: (typeof OPERATOR_TO_ACTIVITY)[HubOperatorId] | null;
}

/** The gate's talk signs the way on, so it also plays after an ending; the others then stay silent. */
export function nextStationTalk(
  sim: Sim,
  hubDepth: number,
  station: StationKind,
  seen: ReadonlySet<string>,
  storyOver: boolean,
): StationTalk | null {
  const talk =
    (station === 'gate' ? nextOutpostGateBeat(sim, hubDepth, seen) : null) ??
    (storyOver ? null : nextOutpostTalk(sim, hubDepth, station, seen));
  if (!talk) return null;
  const operator = station === 'merchant' || station === 'gaffer' || station === 'supervisor';
  return { id: talk.id, inkKnot: talk.inkKnot, activity: operator ? OPERATOR_TO_ACTIVITY[station] : null };
}
