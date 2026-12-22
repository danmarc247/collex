/** What the gauge and the checklist show, and their interfaces. */

import type { SectorClearanceHudSnapshot } from '../../../sim/systems/sectorClearance';
import type { Sector1ZoneStatus } from './zones';

export interface Sector1OverviewZoneEntry {
  readonly id?: string;
  readonly zoneId?: string;
  readonly label?: string;
  readonly status: Sector1ZoneStatus;
  readonly bossDefeated?: boolean;
  readonly localBossDefeated?: boolean;
}

export type Outpost2GateState = 'locked_zones' | 'awaiting_exit_lore' | 'authorized_open';

export interface Sector1OverviewSnapshot {
  readonly zones?: readonly Sector1OverviewZoneEntry[];
  readonly clearedCount?: number;
  readonly totalCount?: number;
  readonly remainingZoneIds?: readonly string[];
  readonly canAccessOutpost2?: boolean;
  readonly outpost2Unlocked?: boolean;
  readonly outpost2GateState?: Outpost2GateState;
  readonly outpost2BlockPrompt?: string;
}

export interface FloorDescentHudState {
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly isFinalFloor: boolean;
  readonly descentGateOpen: boolean;
  readonly extractionGateOpen: boolean;
  readonly sealedFloorsCount: number;
  readonly statusBanner?: string;
}

export type SectorClearanceHudInput = SectorClearanceHudSnapshot & {
  readonly floorDescent?: FloorDescentHudState;
};

export interface SectorClearanceHud {
  readonly el: HTMLElement;
  update(snap: SectorClearanceHudInput | null | undefined): void;
  setVisible(on: boolean): void;
  dispose(): void;
}

export interface Sector1OverviewChecklist {
  readonly el: HTMLElement;
  update(overview: Sector1OverviewSnapshot | null | undefined): void;
  setVisible(on: boolean): void;
  dispose(): void;
}
