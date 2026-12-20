import { getInstallmentManifest } from './manifests';
import type { LoadedInstallmentBundle } from './types';

/**
 * Dynamically loads Installment V simulation roster module into its own Vite async chunk.
 */
export async function loadInstallmentBundle(loadedAtOrder = 0): Promise<LoadedInstallmentBundle> {
  const rosterModule = await import('../../sim/enemies/act5CollapseRoster');
  return {
    manifest: getInstallmentManifest(5),
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
  };
}
