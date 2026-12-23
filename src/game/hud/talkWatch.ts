import { pellRequisitionTopic } from '../../sim/npc/hubProgression';
import { observeRun } from '../../sim/observations';
import type { Sim } from '../../sim/sim';

export function finishPellDebrief(sim: Sim, seen: Set<string>, persist?: () => void): void {
  const run = observeRun(sim);
  if (run?.depth !== 0 || run.sectorsCleared <= 0) return;
  const topic = pellRequisitionTopic(run.sectorsCleared);
  if (seen.has(topic)) return;
  seen.add(topic);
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
