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
  /** Saved story state, or null. */
  story: string | null;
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

export async function loadModules(opts: RegistryOptions): Promise<GameModules> {
  const [audio] = await Promise.all([
    optional<AudioEngine>('audio', opts, async () => (await import('../engine/audio')).createAudioEngine()),
  ]);
  const level = await optional('level view', opts, () => import('./view/level'));
  const views: ViewFactory[] = [];
  if (level) {
    views.push(async (ctx, sim) => {
      const view = level.createLevelView(ctx, sim);
      await view.ready;
      return view;
    });
  }
  const actors = await optional('actors view', opts, () => import('./view/actors'));
  if (actors) {
    // Created once and kept: it rebuilds itself when the level changes.
    let kept: ReturnType<typeof actors.createActorsView> | null = null;
    views.push(async (ctx, sim) => {
      if (!kept) {
        kept = actors.createActorsView(ctx, sim);
        await kept.ready;
      }
      const view = kept;
      await view.prepare(sim);
      return { update: (s, e, f) => view.update(s, e, f), dispose: () => {} };
    });
  }
  const narrator = await optional<Narrator>('story', opts, async () => {
    const [{ createNarrator }, response] = await Promise.all([
      import('./story/narrator'),
      fetch(`${opts.base}story/collex.json`),
    ]);
    if (!response.ok) throw new Error(`story file: ${response.status}`);
    return createNarrator(await response.text(), opts.seed, opts.story);
  });
  return { views, audio, narrator };
}
