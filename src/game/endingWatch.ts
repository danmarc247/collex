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
