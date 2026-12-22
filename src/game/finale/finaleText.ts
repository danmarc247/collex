import type { FinaleNotice } from '../../sim/systems/finale';

/** Word for word from the spec (act4-finale, "The cost of refusing is unmistakable"). */
export const REFUSAL_NOTICE =
  'REFUSE TO FIGHT: this ending skips the Pale Sovereign and you will not get its rewards. ' +
  'Your character and save are kept. You can come back and fight it in free roam.';

/** What the player can still do about it, or '' when nothing is left to do. */
export function refusalHint(n: FinaleNotice): string {
  const attack =
    n.attack === 'finish' ? 'Attack to finish it' : n.attack === 'continue' ? 'Attack to keep fighting' : '';
  return n.secondsLeft === null ? attack : `${n.secondsLeft} s left. ${attack}`;
}
