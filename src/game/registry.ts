import type { GameModules } from './modules';

/**
 * The one list of pluggable modules. Each is loaded with a dynamic import so heavy systems
 * stay out of the first chunk, and each can be swapped here without touching the loop.
 */
export async function loadModules(_opts: { testMode: boolean }): Promise<GameModules> {
  return { views: [], audio: null, narrator: null };
}
