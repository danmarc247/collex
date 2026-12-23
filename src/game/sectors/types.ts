import type { SectorId, SectorManifest } from '../../engine/sectors/types';
import type { PropKind } from '../../sim/level';

export type { SectorId, SectorManifest };
export type PropSpec = [PropKind, string, number, number];
export type SectorProps = Readonly<Record<string, readonly PropSpec[]>>;
export interface LoadedSectorBundle {
  readonly props: SectorProps;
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
