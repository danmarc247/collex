import type { Sim } from '../sim';

/** Built-in campaign sector identifiers (Sectors I through V). */
export type SectorId = 'sector1' | 'sector2' | 'sector3' | 'sector4' | 'sector5';

/** Sector identifier accepting built-in sectors and custom plugin sectors (e.g. `'sector6'`). */
export type AnySectorId = SectorId | (string & {});

/** Lightweight HUD summary projected from a sector's live progression state. */
export interface SectorHudSummary {
  readonly sectorId: string;
  readonly displayName: string;
  readonly clearanceKey: string;
  readonly clearedZones: string[];
  readonly bossDefeatedCount: number;
  readonly totalZones: number;
  readonly nextGateUnlocked: boolean;
}

/** Declarative contract for a playable zone (combat zone, prologue corridor, or boss arena). */
export interface ZoneModule {
  readonly id: string;
  readonly sectorId: AnySectorId;
  readonly tilesetId: string;
  readonly targetLevel: number;
  readonly isPrologue?: boolean;
  readonly isBossArena?: boolean;
  onEnter?(sim: Sim): void;
  onStep?(sim: Sim, dt: number): void;
  onBossDefeated?(sim: Sim): void;
}

/** Optional transit gate leading from a sector's outpost hub to the next sector's hub. */
export interface HubNextSectorGate {
  readonly targetHubId: string;
  isUnlocked(sim: Sim): boolean;
}

/** Declarative contract for an outpost hub belonging to a sector. */
export interface HubModule {
  readonly id: string;
  readonly sectorId: AnySectorId;
  readonly displayName: string;
  readonly hubIndex: number;
  readonly nextSectorGate?: HubNextSectorGate;
}

/**
 * Isolated content-plugin contract for a campaign sector.
 * Core simulation systems (`create`, `save`, `step`, `flow`, `hudSync`) interact with sectors
 * through this interface rather than hardcoding sector-specific logic.
 */
export interface SectorModule<TProgress = unknown> {
  readonly id: AnySectorId;
  readonly order: number;
  readonly displayName: string;
  readonly hub: HubModule;
  readonly zones: readonly ZoneModule[];
  readonly bossArchetypeId: string;
  readonly legacySaveKey?: string;
  createInitialProgress(): TProgress;
  parseProgress(raw: unknown): TProgress;
  readFromSim?(sim: Sim): TProgress | undefined;
  writeToSim?(sim: Sim, progress: TProgress): void;
  onStep?(sim: Sim): void;
  getHudSummary(sim: Sim): SectorHudSummary;
}
