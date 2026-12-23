import type { Entity } from 'koota';
import type {
  FloorDifficultyProfile,
  SectorFloorDescentEvent,
  SectorFloorDescentHudSnapshot,
  SectorFloorDescentState,
} from '../../sectorFloorDescent';
import type { Sector1Overview, Sector1ZoneId, SectorProgressState } from '../../sectorProgress';

export interface LiveSector1State {
  progress: SectorProgressState;
  descent: SectorFloorDescentState | null;
  activeZoneId: Sector1ZoneId | null;
  bossEntity: Entity | null;
  transitioningSector1: boolean;
  pendingDifficultyProfile: FloorDifficultyProfile | null;
  dirty: boolean;
  unlockedLoreIds: string[];
  seenBeatIds: string[];
  lastDescentEvents: SectorFloorDescentEvent[];
}

export interface DeploySector1ZoneOptions {
  readonly ignoreZoneLocks?: boolean;
  readonly floorIndex?: number;
  readonly telegraphSteps?: number;
}

export interface DeploySector1ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly floorSeed: number;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: SectorProgressState;
}

export interface DescendSector1FloorResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId | null;
  readonly fromFloor: number;
  readonly toFloor: number;
  readonly totalFloors: number;
  readonly floorSeed: number;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly descent: SectorFloorDescentState | null;
}

export interface ExtractSector1ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector1ZoneId | null;
  readonly savedFloor: number | null;
  readonly progress: SectorProgressState;
}

export interface Sector1HudSnapshot {
  readonly progress: Sector1Overview;
  readonly activeZoneId: Sector1ZoneId | null;
  readonly descent: SectorFloorDescentHudSnapshot | null;
  readonly unlockedLoreIds: readonly string[];
  readonly bossActive: boolean;
}
