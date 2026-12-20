import { getInstallmentManifest } from './manifests';
import type { LoadedInstallmentBundle } from './types';

/**
 * Dynamically loads Installment II simulation roster and foundry hazards modules into its own Vite async chunk.
 */
export async function loadInstallmentBundle(loadedAtOrder = 0): Promise<LoadedInstallmentBundle> {
  const [rosterModule, hazardsModule] = await Promise.all([
    import('../../sim/enemies/act2FoundryRoster'),
    import('../../sim/systems/act2FoundryHazards'),
  ]);
  return {
    manifest: getInstallmentManifest(2),
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
    hazardsModule: hazardsModule as unknown as Record<string, unknown>,
  };
}
