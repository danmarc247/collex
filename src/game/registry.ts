import type { AudioEngine } from '../engine/audio/api';
import type { GameModules, Narrator, ViewFactory } from './modules';

/**
 * The one list of pluggable modules. Each is loaded with a dynamic import so heavy systems
 * stay out of the first chunk, and each can be swapped here without touching the loop.
 * A module that fails to load is reported and left out: the game still runs without it.
 */
export interface RegistryOptions {
  testMode: boolean;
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
  const views: ViewFactory[] = [];
  const narrator: Narrator | null = null;
  return { views, audio, narrator };
}
