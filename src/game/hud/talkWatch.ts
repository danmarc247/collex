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
