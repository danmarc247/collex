/** Startup helpers: quality tier selection, lazy startup panels, and abort-safe session boot. */

import { type createInput, standKeys } from '../../engine/input';
import { pickTier } from '../../engine/quality';
import type { Game, GameOptions } from './types';

export function startQuality(opts: GameOptions) {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return pickTier(
    opts.testMode,
    opts.settings.quality,
    { backend: opts.backend, memoryGB: nav.deviceMemory, cores: nav.hardwareConcurrency },
    opts.quality,
  );
}

/** Resolve optional UI chunks before creating a world, renderer observers or global input listeners. */
export async function loadStartPanels({ testMode, recovery, hudRoot, fatalSignal }: GameOptions) {
  fatalSignal?.throwIfAborted();
  const [notice, hint] = await Promise.all([
    recovery ? import('../overlays/saveNotice') : null,
    !testMode && /Firefox\//.test(navigator.userAgent) ? import('./standKeyHint') : null,
  ]);
  fatalSignal?.throwIfAborted();
  return {
    notice: () => (recovery && notice ? notice.createSaveNotice(recovery) : null),
    standHint: (input: ReturnType<typeof createInput>, playing: () => boolean) =>
      hint?.installStandKeyHint(hudRoot, { playing, standKeys: () => standKeys(input.getBindings()) }),
  };
}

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
