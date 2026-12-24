/** What the gauge shows, and its interface. */

import type { SectorClearanceHudSnapshot } from '../../../sim/systems/sectorClearance';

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
