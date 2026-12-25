import { observeRun } from '../../sim/observations';
import type { Sim } from '../../sim/world/sim';
import { createOperatorDebriefs, openDebriefs } from '../contracts/operatorDebriefs';

/** The operator at this station of Outpost I has told everything there was: mark and map pin go out. */
export function finishDebrief(sim: Sim, seen: Set<string>, station: string, persist?: () => void): void {
  if (observeRun(sim)?.depth !== 0) return;
  const topics = openDebriefs(createOperatorDebriefs()(sim), station);
  if (topics.length === 0) return;
  for (const topic of topics) seen.add(topic);
  persist?.();
}

/**
 * Tells when the service behind a talk may open: the talk is over, or the player closed it for later.
 * It then still waits in the story and comes back at the next visit.
 */
export function createTalkWatch(somethingElseOpen: () => boolean) {
  let talking = false;
  let postponed = false;
  return {
    /** The dialog was closed before the last answer. */
    postpone: () => {
      postponed = true;
    },
    /** Once per frame. Opening then, not at the click itself, keeps that click from closing the service again. */
    released(conversation: unknown): boolean {
      const talkingNow = conversation !== null && conversation !== undefined;
      const over = talking && !talkingNow;
      const later = talkingNow && postponed && !somethingElseOpen();
      talking = talkingNow;
      postponed = false;
      return over || later;
    },
  };
}
