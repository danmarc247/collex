import type { AudioEngine } from '../engine/audio/api';
import type { GameModules, Narrator, ViewFactory } from './modules';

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

async function optional<T>(name: string, opts: RegistryOptions, load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (reason) {
    opts.warn(name, reason);
    return null;
  }
}

/** Every module download starts at once; the order of `views` stays level first, actors second. */
export async function loadModules(opts: RegistryOptions): Promise<GameModules> {
  const [audio, level, actors, narrator, places, particles] = await Promise.all([
    optional<AudioEngine>('audio', opts, async () => (await import('../engine/audio')).createAudioEngine()),
    optional('level view', opts, () => import('./view/level')),
    optional('actors view', opts, () => import('./view/actors')),
    optional<Narrator>('story', opts, async () => {
      const [{ createNarrator }, response] = await Promise.all([
        import('./story/narrator'),
        fetch(`${opts.base}story/collex.json`),
      ]);
      if (!response.ok) throw new Error(`story file: ${response.status}`);
      return createNarrator(await response.text(), opts.seed, await opts.story);
    }),
    optional('place files', opts, () => import('./view/level/placeFiles')),
    optional('particles', opts, () => import('./view/fx/quarks')),
  ]);
  const views: ViewFactory[] = [];
  if (level) {
    views.push(async (ctx, sim) => {
      const view = level.createLevelView(ctx, sim);
      await view.ready;
      return view;
    });
  }
  if (actors) {
    // Created once and kept: it rebuilds itself when the level changes.
    let kept: ReturnType<typeof actors.createActorsView> | null = null;
    views.push(async (ctx, sim) => {
      kept ??= actors.createActorsView(ctx, sim);
      const view = kept;
      await Promise.all([view.ready, view.prepareBoss(sim), view.prepare(sim)]);
      return { update: (s, e, f) => view.update(s, e, f), dispose: () => {} };
    });
  }
  return {
    views,
    audio,
    narrator,
    createParticles: particles?.createQuarksFx,
    placeFiles: places?.placeFiles,
  };
}
