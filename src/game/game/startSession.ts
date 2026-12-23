import type { Game } from './types';

/** The caller cannot dispose a game until its first build resolves. Release it here if startup fails. */
export async function startSession(
  game: Game,
  signal: AbortSignal | undefined,
  start: () => Promise<void>,
): Promise<Game> {
  signal?.addEventListener('abort', game.dispose, { once: true });
  try {
    signal?.throwIfAborted();
    await start();
    signal?.throwIfAborted();
    return game;
  } catch (reason) {
    game.dispose();
    throw reason;
  } finally {
    signal?.removeEventListener('abort', game.dispose);
  }
}
