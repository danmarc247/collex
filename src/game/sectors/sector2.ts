import { getSectorManifest } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle } from '../../engine/sectors/types';

/**
 * Dynamically loads Sector II simulation roster and foundry hazards modules into its own Vite async chunk.
 */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  const [rosterModule, hazardsModule] = await Promise.all([
    import('../../sim/enemies/act2FoundryRoster'),
    import('../../sim/systems/act2FoundryHazards'),
  ]);
  return {
    manifest: getSectorManifest(2),
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
    hazardsModule: hazardsModule as unknown as Record<string, unknown>,
  };
}
