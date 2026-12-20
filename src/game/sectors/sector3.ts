import { getSectorManifest } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle } from '../../engine/sectors/types';

/**
 * Dynamically loads Sector III simulation roster module into its own Vite async chunk.
 */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  const rosterModule = await import('../../sim/enemies/act3GalleryRoster');
  return {
    manifest: getSectorManifest(3),
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
  };
}
