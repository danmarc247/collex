/** Counts save writes that failed in a row, for the warning in the HUD. */

/** One failed write can be a hiccup; from this many on the player is told. */
const FAILURES_UNTIL_WARNING = 2;

let failures = 0;
const listeners = new Set<(failing: boolean) => void>();

export const isSavingBroken = (): boolean => failures >= FAILURES_UNTIL_WARNING;

export function reportSaveWrite(ok: boolean): void {
  const before = isSavingBroken();
  failures = ok ? 0 : failures + 1;
  if (isSavingBroken() !== before) for (const listener of listeners) listener(isSavingBroken());
}

export function onSaveHealth(listener: (failing: boolean) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
