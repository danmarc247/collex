/** The five wings with what the save has unlocked and selected, for the board. */
import type { HubBountiesState } from './types';
import { SECTOR1_WINGS, type Sector1WingIndex } from './wings.data';

export interface Sector1DeploymentOption {
  readonly wing: Sector1WingIndex;
  readonly id: string;
  readonly name: string;
  readonly threatLabel: string;
  readonly recommendedLevel: number;
  readonly unlocked: boolean;
  readonly isLatestCheckpoint: boolean;
  readonly selected: boolean;
}

export function getWingDeploymentOptions(state: HubBountiesState): Sector1DeploymentOption[] {
  return SECTOR1_WINGS.map((spec) => ({
    wing: spec.wing,
    id: spec.id,
    name: spec.name,
    threatLabel: spec.threatLabel,
    recommendedLevel: spec.recommendedLevel,
    unlocked: spec.wing <= state.highestUnlockedWing,
    isLatestCheckpoint: spec.wing === state.highestUnlockedWing,
    selected: spec.wing === state.selectedDeployWing,
  }));
}
