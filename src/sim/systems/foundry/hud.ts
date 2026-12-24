import type { Act2FoundryZoneId } from './constants';
import { CLEATS_ID, COOLANT_ID } from './consumables';
import { showsHeatWarning } from './heat';
import type { HeatShieldTier } from './outpost';
import type { FerrofluidSurgePhase } from './tide';
import type { Act2FoundryHazardState } from './types';

export interface Act2HazardHudState {
  readonly zoneId: Act2FoundryZoneId;
  readonly thermalMeter: number;
  readonly overheated: boolean;
  /** The rig is close to overheating. */
  readonly heatWarning: boolean;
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
  readonly coolantVials: number;
  readonly cleatPairs: number;
  /** Steps the worn cleats still last; 0 while none are worn. */
  readonly cleatSteps: number;
}

/** Projects a read-only HUD snapshot of live Sector II Foundry hazards and heat-shield calibration. */
export function getAct2HazardHudState(state: Act2FoundryHazardState): Act2HazardHudState {
  return {
    zoneId: state.zoneId,
    thermalMeter: state.thermalMeter,
    overheated: state.overheated,
    heatWarning: showsHeatWarning(state),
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
    coolantVials: state.hub.consumableInventory[COOLANT_ID] ?? 0,
    cleatPairs: state.hub.consumableInventory[CLEATS_ID] ?? 0,
    cleatSteps: state.hub.cleatSteps ?? 0,
  };
}
