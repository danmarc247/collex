import { getInstallmentManifest } from './manifests';
import type { LoadedInstallmentBundle } from './types';

/**
 * Dynamically loads Installment IV simulation roster module into its own Vite async chunk.
 */
export async function loadInstallmentBundle(loadedAtOrder = 0): Promise<LoadedInstallmentBundle> {
  const rosterModule = await import('../../sim/enemies/act4BleachRoster');
  return {
    manifest: getInstallmentManifest(4),
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
  };
}
