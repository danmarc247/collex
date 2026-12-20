/**
 * Pure TypeScript types for the 5-Installment (Sector) Lazy-Loading Registry.
 *
 * Zero Three.js, zero DOM — safe to import from engine, game, or tests.
 */

export type InstallmentId = 1 | 2 | 3 | 4 | 5;

export interface InstallmentManifest {
  readonly id: InstallmentId;
  readonly code: string;
  readonly name: string;
  readonly hubTileset: string;
  readonly zoneTilesets: readonly string[];
  readonly finaleTileset?: string;
  readonly estimatedDownloadMB: number;
  readonly estimatedVramMB: number;
  readonly surfacePrefixes: readonly string[];
  readonly propPrefixes: readonly string[];
}

export interface LoadedInstallmentBundle {
  readonly manifest: InstallmentManifest;
  readonly loadedAtOrder: number;
  readonly rosterModule: Record<string, unknown>;
  readonly hazardsModule?: Record<string, unknown>;
}

export interface InstallmentLoaderOptions {
  readonly onEvict?: (evictedId: InstallmentId) => void;
}

export interface InstallmentLoader {
  load(id: InstallmentId): Promise<LoadedInstallmentBundle>;
  preload(id: InstallmentId): Promise<void>;
  unload(id: InstallmentId): boolean;
  unloadExcept(activeId: InstallmentId): InstallmentId[];
  getLoadedIds(): InstallmentId[];
  isLoaded(id: InstallmentId): boolean;
  getActiveId(): InstallmentId | null;
}
