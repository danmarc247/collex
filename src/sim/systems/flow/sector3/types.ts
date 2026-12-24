import type { Entity } from 'koota';
import type {
  Sector3OverviewContract,
  Sector3ProgressContract,
  Sector3ZoneBossIdContract,
  Sector3ZoneIdContract,
} from '../../../content/sector3Contracts';
import type {
  FloorDifficultyProfile,
  SectorFloorDescentEvent,
  SectorFloorDescentHudSnapshot,
  SectorFloorDescentState,
} from '../../sectorFloorDescent';

export interface LiveSector3State {
  progress: Sector3ProgressContract;
  descent: SectorFloorDescentState | null;
  activeZoneId: Sector3ZoneIdContract | null;
  zoneLevel: number | null;
  bossLevel: number | null;
  bossEntity: Entity | null;
  transitioningSector3: boolean;
  pendingDifficultyProfile: FloorDifficultyProfile | null;
  pendingZoneLevel: number | null;
  dirty: boolean;
  lastDescentEvents: SectorFloorDescentEvent[];
}

export interface DeploySector3ZoneOptions {
  /** Debug and test entry: deploy without the earlier zones being cleared. */
  readonly ignoreZoneLocks?: boolean;
  readonly floorIndex?: number;
  readonly telegraphSteps?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector3ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector3ZoneIdContract;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly zoneLevel: number;
  readonly bossLevel: number;
  readonly bossId: Sector3ZoneBossIdContract;
  readonly bossName: string;
  readonly floorSeed: number;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: Sector3ProgressContract;
}

export interface DescendSector3FloorResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector3ZoneIdContract | null;
  readonly fromFloor: number;
  readonly toFloor: number;
  readonly totalFloors: number;
  readonly floorSeed: number;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly descent: SectorFloorDescentState | null;
}

export interface ExtractSector3ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector3ZoneIdContract | null;
  readonly savedFloor: number | null;
  readonly progress: Sector3ProgressContract;
}

export interface Sector3HudSnapshot {
  readonly progress: Sector3OverviewContract;
  readonly activeZoneId: Sector3ZoneIdContract | null;
  readonly zoneLevel: number | null;
  readonly bossLevel: number | null;
  readonly descent: SectorFloorDescentHudSnapshot | null;
  readonly bossActive: boolean;
}
