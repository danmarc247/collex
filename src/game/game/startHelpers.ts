/** Startup helpers: quality tier selection, lazy startup panels, and abort-safe session boot. */

import { type createInput, standKeys } from '../../engine/input';
import { pickTier } from '../../engine/quality';
import { deployPrologueZone0 } from '../../sim/systems';
import { setArsenalTier } from '../view/actors/arsenal/maps';
import { setInkTier } from '../view/ink/look';
import type { LevelViews } from './levelViews';
import type { PlaceDownloads } from './placeDownloads';
import type { Game, GameOptions } from './types';

interface FirstPlaceParts {
  sim: Parameters<PlaceDownloads['prepare']>[0];
  arrival: { begin(sim: FirstPlaceParts['sim']): void };
  session: { hasProgress(): boolean };
  levels: LevelViews;
  downloads: PlaceDownloads | null;
}

export function startQuality(opts: GameOptions) {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const quality = pickTier(
    opts.testMode,
    opts.settings.quality,
    { backend: opts.backend, memoryGB: nav.deviceMemory, cores: nav.hardwareConcurrency },
    opts.quality,
  );
  // The inventory renderer can now compile before either scene factory runs.
  setInkTier(quality.tier);
  setArsenalTier(quality.tier);
  return quality;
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

/** Before the title: load the places the player can enter first, and draw the first one once, unseen. */
export async function readyFirstPlace(
  opts: GameOptions,
  { sim, session, levels, downloads, arrival }: FirstPlaceParts,
): Promise<void> {
  const hasProgress = session.hasProgress();
  const loading = opts.onLoading ?? (() => {});
  // Capture the saved outpost before switching a fresh character to the corridor.
  const files = downloads?.prepare(sim, hasProgress, loading);
  opts.fatalSignal?.throwIfAborted();
  // Where a new character starts. The start itself finds the corridor as new and leaves it standing.
  if (!hasProgress) deployPrologueZone0(sim);
  arrival.begin(sim);
  await files;
  opts.fatalSignal?.throwIfAborted();
  await levels.rehearse(loading);
  downloads?.shown(sim, { onTitle: true, hasProgress });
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
