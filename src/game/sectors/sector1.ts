import { getSectorManifest } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle } from '../../engine/sectors/types';

/**
 * Dynamically loads Sector I simulation roster module into its own Vite async chunk.
 */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  const rosterModule = await import('../../sim/enemies/roster');
  return {
    manifest: getSectorManifest(1),
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
  };
}
