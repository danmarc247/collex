/** View model, callbacks and interface of the bench. */

import type { ChassisProfileId } from '../../../../sim/systems/chassisProfiles';
import type { RosterStorageLike } from '../../../contracts/rosterStorage';

export interface CalibrationBenchViewModel {
  readonly activeProfileId: ChassisProfileId;
  readonly unitLevel: number;
  readonly scrip: number;
  readonly selectedProfileId?: ChassisProfileId;
  readonly statusMessage?: string | null;
  /** Which outpost the player is in, 0 for the first; left out: as before. */
  readonly hubDepth?: number;
}

export interface CalibrationBenchApplyPayload {
  readonly previousProfileId: ChassisProfileId;
  readonly nextProfileId: ChassisProfileId;
  readonly unitLevel: number;
  readonly scripCost: number;
  readonly free: boolean;
}

export interface CalibrationBenchCallbacks {
  readonly onApplyReconfiguration?: (payload: CalibrationBenchApplyPayload) => void;
  readonly onSelectProfile?: (profileId: ChassisProfileId) => void;
  readonly onClose?: () => void;
}

export interface CalibrationBenchPanelOptions extends CalibrationBenchCallbacks {
  readonly root?: HTMLElement | null;
  readonly visible?: boolean;
  readonly storage?: RosterStorageLike | null;
  readonly initialState?: CalibrationBenchViewModel;
}

export interface CalibrationBenchPanel {
  readonly el: HTMLElement;
  update(viewModel: CalibrationBenchViewModel): void;
  setVisible(on: boolean): void;
  isVisible(): boolean;
  getSelectedProfileId(): ChassisProfileId;
  dispose(): void;
}
