import type { AudioEngine } from '../../engine/audio/api';
import type { GameModules, Narrator, ViewFactory } from '../game';
import { createSectorLoader } from '../sectors/registry';

/**
 * The one list of pluggable modules. Each is loaded with a dynamic import so heavy systems
 * stay out of the first chunk, and each can be swapped here without touching the loop.
 * A module that fails to load is reported and left out: the game still runs without it.
 */
export interface RegistryOptions {
  testMode: boolean;
  seed: number;
  /** Saved story state, or null. A promise lets the module downloads start before the save is read. */
  story: string | null | Promise<string | null>;
  /** Base URL of the site, for fetching the compiled story. */
  base: string;
  /** Reports a module that could not be loaded. */
  warn(name: string, reason: unknown): void;
}

async function optional<T>(
  name: string,
  opts: Pick<RegistryOptions, 'warn'>,
  load: () => Promise<T>,
): Promise<T | null> {
  try {
    return await load();
  } catch (reason) {
    opts.warn(name, reason);
    return null;
  }
}

/** Every module download starts at once; the order of `views` stays level first, actors second. */
export async function loadModules(opts: RegistryOptions): Promise<GameModules> {
  const [audio, views, narrator, places, particles] = await Promise.all([
    optional<AudioEngine>('audio', opts, async () =>
      (await import('../../engine/audio')).createAudioEngine(),
    ),
    loadViews(opts),
    optional<Narrator>('story', opts, async () => {
      const [{ createNarrator }, response] = await Promise.all([
        import('../story/narrator'),
        fetch(`${opts.base}story/collex.json`),
      ]);
      if (!response.ok) throw new Error(`story file: ${response.status}`);
      return createNarrator(await response.text(), opts.seed, await opts.story);
    }),
    optional('place files', opts, () => import('../view/level/placeFiles')),
    optional('particles', opts, () => import('../view/fx/quarks')),
  ]);
  return {
    views,
    audio,
    narrator,
    createParticles: particles?.createQuarksFx,
    placeFiles: places?.placeFiles,
  };
}

/** HMR replaces only the view factories. Keep audio and story in the live session. */
export async function loadViews(opts: Pick<RegistryOptions, 'warn'>): Promise<ViewFactory[]> {
  const [level, actors] = await Promise.all([
    optional('level view', opts, () => import('../view/level')),
    optional('actors view', opts, () => import('../view/actors')),
  ]);
  const views: ViewFactory[] = [];
  if (level) {
    const sectors = createSectorLoader();
    views.push(async (ctx, sim, signal) => {
      signal?.throwIfAborted();
      const view = level.createLevelView(ctx, sim, sectors);
      const cancel = () => view.dispose();
      signal?.addEventListener('abort', cancel, { once: true });
      try {
        await view.ready;
        signal?.throwIfAborted();
        return view;
      } catch (error) {
        if (!signal?.aborted) view.dispose();
        throw error;
      } finally {
        signal?.removeEventListener('abort', cancel);
      }
    });
  }
  if (actors) {
    // Created once and kept: it rebuilds itself when the level changes.
    let kept: ReturnType<typeof actors.createActorsView> | null = null;
    const factory: ViewFactory = async (ctx, sim, signal) => {
      signal?.throwIfAborted();
      kept ??= actors.createActorsView(ctx, sim);
      const view = kept;
      try {
        await Promise.all([view.ready, view.prepareBoss(sim), view.prepare(sim)]);
        signal?.throwIfAborted();
      } catch (error) {
        if (kept === view && !signal?.aborted) factory.release?.();
        throw error;
      }
      return { update: (s, e, f) => view.update(s, e, f), dispose: () => {} };
    };
    factory.release = () => {
      kept?.dispose();
      kept = null;
    };
    views.push(factory);
  }
  return views;
}
