import { activeReview } from '../contracts/reviews';

/** Endings that refuse the show. Each of them runs the Collapse, exactly once. */
const REFUSALS: ReadonlySet<string> = new Set(['quiet', 'courtesy', 'audit']);

/**
 * Tells which ending is reached while playing, in the one frame it is reached. An ending that was already part of the loaded
 * story is not reached again, so loading a character that refused never restarts the Collapse.
 */
export function createEndingWatch(): (narrator: { ending?(): string } | null | undefined) => string | null {
  let known: string | null = null;
  return (narrator) => {
    // The story loads after the game; until then its ending is unknown, which is not "no ending".
    const ending = narrator?.ending?.();
    if (ending === undefined) return null;
    const reached = known !== null && ending !== known && ending !== '' ? ending : null;
    known = ending;
    return reached;
  };
}

type EndingStory = { ending?(): string; conversation?(): unknown };

/**
 * Says what an ending calls for in this frame: `reached` once for every ending, to save it at once. After
 * a refusal then `start` once when its last conversation is closed, so that the closing lines can be read before the Collapse.
 */
export function createCollapseTrigger(): (
  narrator: EndingStory | null | undefined,
) => 'reached' | 'start' | null {
  const reached = createEndingWatch();
  let waiting = false;
  return (narrator) => {
    const ending = reached(narrator);
    if (ending) {
      waiting = REFUSALS.has(ending);
      return 'reached';
    }
    if (!waiting || narrator?.conversation?.()) return null;
    waiting = false;
    return 'start';
  };
}

/** One account-wide list in first-seen order, independent of character resets. */
export function rememberRefusal(ending: string | undefined): void {
  if (activeReview || !ending || !REFUSALS.has(ending)) return;
  try {
    const raw = localStorage.getItem('endings');
    let saved: unknown;
    try {
      saved = JSON.parse(raw ?? '[]');
    } catch {
      saved = [];
    }
    const values = new Set<string>(
      Array.isArray(saved) ? saved.filter((id) => typeof id === 'string' && REFUSALS.has(id)) : [],
    );
    values.add(ending);
    localStorage.setItem('endings', JSON.stringify([...values]));
  } catch {
    // A blocked history store must not interrupt the character save or the ending.
  }
}
