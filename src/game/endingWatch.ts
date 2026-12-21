/** Endings that refuse the show. Each of them runs the Collapse, exactly once. */
const REFUSALS: ReadonlySet<string> = new Set(['quiet', 'courtesy', 'audit']);

/**
 * Tells when a refusal ending is reached while playing. An ending that was already part of the loaded
 * story is not reached again, so loading a character that refused never restarts the Collapse.
 */
export function createEndingWatch(): (narrator: { ending?(): string } | null | undefined) => boolean {
  let known: string | null = null;
  return (narrator) => {
    // The story loads after the game; until then its ending is unknown, which is not "no ending".
    const ending = narrator?.ending?.();
    if (ending === undefined) return false;
    const reached = known !== null && ending !== known && REFUSALS.has(ending);
    known = ending;
    return reached;
  };
}

type EndingStory = { ending?(): string; conversation?(): unknown };

/**
 * Says what a refusal calls for in this frame: `reached` once when the ending is chosen, then `start`
 * once when its last conversation is closed, so that the closing lines can be read before the Collapse.
 */
export function createCollapseTrigger(): (
  narrator: EndingStory | null | undefined,
) => 'reached' | 'start' | null {
  const reached = createEndingWatch();
  let waiting = false;
  return (narrator) => {
    if (reached(narrator)) {
      waiting = true;
      return 'reached';
    }
    if (!waiting || narrator?.conversation?.()) return null;
    waiting = false;
    return 'start';
  };
}
