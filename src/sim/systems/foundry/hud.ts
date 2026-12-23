import type { Act2FoundryZoneId } from './constants';
import type { HeatShieldTier } from './outpost';
import type { FerrofluidSurgePhase } from './tide';
import type { Act2FoundryHazardState } from './types';

export interface Act2HazardHudState {
  readonly zoneId: Act2FoundryZoneId;
  readonly thermalMeter: number;
  readonly overheated: boolean;
  readonly heatShieldTier: HeatShieldTier;
  readonly heatShieldCharge: number;
  readonly heatShieldMaxCharge: number;
  readonly heatShieldRemainingTicks: number;
  readonly ferrofluidSurgePhase: FerrofluidSurgePhase;
  readonly ferrofluidSurgeLevel: number;
  readonly speedMultiplier: number;
  readonly inLandmarkShield: boolean;
  readonly landmarkShieldPct: number;
  readonly resonanceIntensity: number;
}

/** Projects a read-only HUD snapshot of live Sector II Foundry hazards and heat-shield calibration. */
export function getAct2HazardHudState(state: Act2FoundryHazardState): Act2HazardHudState {
  return {
    zoneId: state.zoneId,
    thermalMeter: state.thermalMeter,
    overheated: state.overheated,
    heatShieldTier: state.hub.heatShield.active ? state.hub.heatShield.tier : 0,
    heatShieldCharge: state.hub.heatShield.active ? state.hub.heatShield.shieldCharge : 0,
    heatShieldMaxCharge: state.hub.heatShield.active ? state.hub.heatShield.maxShieldCharge : 0,
    heatShieldRemainingTicks: state.hub.heatShield.active ? state.hub.heatShield.remainingSteps : 0,
    ferrofluidSurgePhase: state.surge.phase,
    ferrofluidSurgeLevel: state.surge.surgeLevel,
    speedMultiplier: state.lastSpeedMultiplier,
    inLandmarkShield: state.inLandmarkShield,
    landmarkShieldPct: state.landmarkShieldPct,
    resonanceIntensity: state.resonanceIntensity,
  };
}
