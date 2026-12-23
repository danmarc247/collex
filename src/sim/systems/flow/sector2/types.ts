import type { Entity } from 'koota';
import type {
  Sector2OverviewContract,
  Sector2ProgressContract,
  Sector2ZoneBossIdContract,
  Sector2ZoneIdContract,
} from '../../../content/contracts';
import type {
  FloorDifficultyProfile,
  SectorFloorDescentEvent,
  SectorFloorDescentHudSnapshot,
  SectorFloorDescentState,
} from '../../sectorFloorDescent';

export interface LiveSector2State {
  progress: Sector2ProgressContract;
  descent: SectorFloorDescentState | null;
  activeZoneId: Sector2ZoneIdContract | null;
  zoneLevel: number | null;
  bossLevel: number | null;
  bossEntity: Entity | null;
  transitioningSector2: boolean;
  pendingDifficultyProfile: FloorDifficultyProfile | null;
  pendingZoneLevel: number | null;
  pendingZoneId: Sector2ZoneIdContract | null;
  dirty: boolean;
  lastDescentEvents: SectorFloorDescentEvent[];
}

export interface DeploySector2ZoneOptions {
  readonly ignoreZoneLocks?: boolean;
  readonly floorIndex?: number;
  readonly telegraphSteps?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface DeploySector2ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector2ZoneIdContract;
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly zoneLevel: number;
  readonly bossLevel: number;
  readonly bossId: Sector2ZoneBossIdContract;
  readonly bossName: string;
  readonly floorSeed: number;
  readonly descent: SectorFloorDescentState | null;
  readonly progress: Sector2ProgressContract;
}

export interface DescendSector2FloorResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector2ZoneIdContract | null;
  readonly fromFloor: number;
  readonly toFloor: number;
  readonly totalFloors: number;
  readonly floorSeed: number;
  readonly events: readonly SectorFloorDescentEvent[];
  readonly descent: SectorFloorDescentState | null;
}

export interface ExtractSector2ZoneResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly zoneId: Sector2ZoneIdContract | null;
  readonly savedFloor: number | null;
  readonly progress: Sector2ProgressContract;
}

export interface Sector2HudSnapshot {
  readonly progress: Sector2OverviewContract;
  readonly activeZoneId: Sector2ZoneIdContract | null;
  readonly zoneLevel: number | null;
  readonly bossLevel: number | null;
  readonly descent: SectorFloorDescentHudSnapshot | null;
  readonly bossActive: boolean;
}
