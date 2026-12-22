/** Which wing may be chosen, and what is unlocked. */
import type { HubBountiesState } from './types';
import { SECTOR1_WING_COUNT, SECTOR1_WINGS, type Sector1WingIndex, type Sector1WingSpec } from './wings.data';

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

export interface WingDeploymentValidation {
  readonly ok: boolean;
  readonly requestedWing: number;
  readonly resolvedWing: Sector1WingIndex;
  readonly wingSpec: Sector1WingSpec;
  readonly reason: 'ok' | 'invalid_wing' | 'checkpoint_locked';
}

export function isValidSector1Wing(wing: number): wing is Sector1WingIndex {
  return Number.isInteger(wing) && wing >= 1 && wing <= SECTOR1_WING_COUNT;
}

export function getSector1WingSpec(wing: Sector1WingIndex): Sector1WingSpec {
  const spec = SECTOR1_WINGS[wing - 1];
  if (!spec) throw new RangeError(`invalid Sector 01 wing index: ${wing}`);
  return spec;
}

export function validateWingDeployment(
  highestUnlockedWing: Sector1WingIndex,
  targetWing: number,
): WingDeploymentValidation {
  if (!isValidSector1Wing(targetWing)) {
    return {
      ok: false,
      requestedWing: targetWing,
      resolvedWing: 1,
      wingSpec: getSector1WingSpec(1),
      reason: 'invalid_wing',
    };
  }
  if (targetWing > highestUnlockedWing) {
    return {
      ok: false,
      requestedWing: targetWing,
      resolvedWing: highestUnlockedWing,
      wingSpec: getSector1WingSpec(highestUnlockedWing),
      reason: 'checkpoint_locked',
    };
  }
  return {
    ok: true,
    requestedWing: targetWing,
    resolvedWing: targetWing,
    wingSpec: getSector1WingSpec(targetWing),
    reason: 'ok',
  };
}

export function unlockWingCheckpoint(state: HubBountiesState, wing: number): HubBountiesState {
  if (!isValidSector1Wing(wing)) {
    throw new RangeError(`Sector 01 wing checkpoint must be an integer 1..5, received ${wing}`);
  }
  if (wing <= state.highestUnlockedWing) {
    return state;
  }
  return {
    ...state,
    highestUnlockedWing: wing,
  };
}

export interface SelectDeployWingResult {
  readonly ok: boolean;
  readonly reason: 'ok' | 'invalid_wing' | 'checkpoint_locked';
  readonly state: HubBountiesState;
  readonly wing: Sector1WingIndex;
}

export function selectDeployWing(state: HubBountiesState, targetWing: number): SelectDeployWingResult {
  const validation = validateWingDeployment(state.highestUnlockedWing, targetWing);
  if (!validation.ok) {
    return {
      ok: false,
      reason: validation.reason,
      state,
      wing: state.selectedDeployWing,
    };
  }
  return {
    ok: true,
    reason: 'ok',
    state: {
      ...state,
      selectedDeployWing: validation.resolvedWing,
    },
    wing: validation.resolvedWing,
  };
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
