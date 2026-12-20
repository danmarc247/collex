/**
 * Pure TypeScript types for the 5-Sector Lazy-Loading Registry.
 *
 * Zero Three.js, zero DOM — safe to import from engine, game, or tests.
 */

export type SectorId = 1 | 2 | 3 | 4 | 5;

export interface SectorManifest {
  readonly id: SectorId;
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

export interface LoadedSectorBundle {
  readonly manifest: SectorManifest;
  readonly loadedAtOrder: number;
  readonly rosterModule: Record<string, unknown>;
  readonly hazardsModule?: Record<string, unknown>;
}

export interface SectorLoaderOptions {
  readonly onEvict?: (evictedId: SectorId) => void;
}

export interface SectorLoader {
  load(id: SectorId): Promise<LoadedSectorBundle>;
  preload(id: SectorId): Promise<void>;
  unload(id: SectorId): boolean;
  unloadExcept(activeId: SectorId): SectorId[];
  getLoadedIds(): SectorId[];
  isLoaded(id: SectorId): boolean;
  getActiveId(): SectorId | null;
}
