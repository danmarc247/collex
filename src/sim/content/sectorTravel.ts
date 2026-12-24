import type { Sim } from '../world/sim';
export type SectorZoneClearanceStatus = 'uncleared' | 'in_progress' | 'cleared';

/** Per-zone clearance state shared across campaign sectors. */
export interface SectorZoneProgress {
  readonly status: SectorZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface ZoneStatus {
  readonly floors: number;
  readonly status: SectorZoneClearanceStatus;
  readonly unlocked: boolean;
  readonly nextFloor: number;
}

export interface ResumePoint {
  zoneId: string;
  floor: number;
}

export interface DeploymentOptions {
  readonly floorIndex?: number;
  /** Only accepted by debug entry points in sectors supporting direct jumps. */
  readonly ignoreZoneLocks?: boolean;
}

/** All operations inspect the given world. Progress never belongs to the registry itself. */
export interface SectorTravel {
  status(sim: Sim, zoneId: string): ZoneStatus | null;
  deploy(sim: Sim, zoneId: string, options?: DeploymentOptions): boolean;
  active(sim: Sim): boolean;
  /** Absent outside a resumable run and once its boss is cleared. */
  playedFloor(sim: Sim): ResumePoint | undefined;
  /** With a point, restore the saved checkpoint. Without one, save the current floor on travel. */
  checkpoint(sim: Sim, point?: ResumePoint): void;
  onDeath(sim: Sim): void;
  /** Descend through the open exit, or extract on the last floor. */
  exit(sim: Sim): boolean;
}
