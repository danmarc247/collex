/**
 * The graphics device can vanish at any time: a driver update, the computer waking up, another program
 * that crashed it. Nothing on it can be brought back, so the game saves, loads again and goes on with the
 * same character. When it is lost again soon after, the player gets the fault screen instead of a loop.
 */
export const LOSS_KEY = 'collex:device-lost-at';
export const LOSS_PAUSE_MS = 60_000;

export async function restartAfterDeviceLoss(deps: {
  /** The state of the running game; undefined while there is none. */
  flow(): string | undefined;
  save(): Promise<void>;
  /** Saves are awaited, then the page loads again into the character (characterSession.ts). */
  reloadAndStart(saved: Promise<void>): Promise<void>;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  now(): number;
}): Promise<void> {
  const flow = deps.flow();
  if (flow === undefined || flow === 'title') return;
  // Progress first, whatever happens next.
  const saved = deps.save();
  try {
    const last = Number(deps.storage.getItem(LOSS_KEY));
    const now = deps.now();
    deps.storage.setItem(LOSS_KEY, String(now));
    if (last > 0 && now - last < LOSS_PAUSE_MS) return;
  } catch {
    // Without a memory of the last loss a restart could repeat for ever.
    return;
  }
  await deps.reloadAndStart(saved);
}
