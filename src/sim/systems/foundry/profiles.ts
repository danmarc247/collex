import type { Act2FoundryZoneId } from './constants';

export type FoundryPoolKind = 'molten_sodium' | 'ferrofluid' | 'amber_dew';

export interface FoundryHazardPool {
  readonly id: string;
  readonly kind: FoundryPoolKind;
  readonly x: number;
  readonly z: number;
  readonly baseRadius: number;
  readonly viscosityCoeff: number;
  readonly slipCoeff: number;
  readonly thermalPerStep: number;
  readonly damagePerStep: number;
}

export type FoundryLandmarkKind = 'heat_sink_pylon' | 'amber_condenser' | 'magnetic_baffle';

export interface FoundryLandmark {
  readonly id: string;
  readonly kind: FoundryLandmarkKind;
  readonly x: number;
  readonly z: number;
  readonly shieldRadius: number;
  readonly thermalShieldPct: number;
  readonly coolingBonusPerStep: number;
  readonly resonanceDampening: number;
}

export interface Act2ZoneHazardProfile {
  readonly id: Act2FoundryZoneId;
  readonly label: string;
  readonly ambientHeatPerStep: number;
  readonly baseCoolingPerStep: number;
  /** Away from pools and vents the rig cools, and an overheated rig takes no heat from the air. */
  readonly coolsAwayFromSources: boolean;
  readonly overheatThreshold: number;
  readonly overheatCooldownTarget: number;
  readonly overheatDamagePerStep: number;
  readonly overheatBurnBuildupPerStep: number;
  readonly baseViscositySpeedMult: number;
  readonly hasFerrofluidSurgeTides: boolean;
  readonly hasThermalMagneticResonance: boolean;
  readonly resonanceCycleSteps: number;
  readonly resonancePeakHeatPerStep: number;
}

export const ACT2_ZONE_HAZARD_PROFILES: Readonly<Record<Act2FoundryZoneId, Act2ZoneHazardProfile>> = {
  hub_foundry: {
    id: 'hub_foundry',
    label: 'OUTPOST II // SODIUM SANCTUARY',
    ambientHeatPerStep: 0,
    baseCoolingPerStep: 0.6,
    coolsAwayFromSources: false,
    overheatThreshold: 100,
    overheatCooldownTarget: 75,
    overheatDamagePerStep: 0,
    overheatBurnBuildupPerStep: 0,
    baseViscositySpeedMult: 1.0,
    hasFerrofluidSurgeTides: false,
    hasThermalMagneticResonance: false,
    resonanceCycleSteps: 0,
    resonancePeakHeatPerStep: 0,
  },
  sodium_lightbox: {
    id: 'sodium_lightbox',
    label: 'SODIUM LIGHTBOX',
    ambientHeatPerStep: 0.12,
    // Away from pools and vents 0.02 heat per step is left: full after 83 s.
    baseCoolingPerStep: 0.1,
    coolsAwayFromSources: true,
    overheatThreshold: 100,
    overheatCooldownTarget: 80,
    overheatDamagePerStep: 0.45,
    overheatBurnBuildupPerStep: 0.85,
    baseViscositySpeedMult: 1.0,
    hasFerrofluidSurgeTides: false,
    hasThermalMagneticResonance: false,
    resonanceCycleSteps: 0,
    resonancePeakHeatPerStep: 0,
  },
  ferrofluid_forge: {
    id: 'ferrofluid_forge',
    label: 'FERROFLUID FORGE',
    ambientHeatPerStep: 0.04,
    baseCoolingPerStep: 0.15,
    coolsAwayFromSources: false,
    overheatThreshold: 100,
    overheatCooldownTarget: 78,
    overheatDamagePerStep: 0.35,
    overheatBurnBuildupPerStep: 0.65,
    baseViscositySpeedMult: 0.92,
    hasFerrofluidSurgeTides: true,
    hasThermalMagneticResonance: false,
    resonanceCycleSteps: 0,
    resonancePeakHeatPerStep: 0,
  },
  amber_dew: {
    id: 'amber_dew',
    label: 'AMBER DEW',
    ambientHeatPerStep: 0.06,
    baseCoolingPerStep: 0.12,
    coolsAwayFromSources: false,
    overheatThreshold: 100,
    overheatCooldownTarget: 78,
    overheatDamagePerStep: 0.3,
    overheatBurnBuildupPerStep: 0.6,
    baseViscositySpeedMult: 0.86,
    hasFerrofluidSurgeTides: false,
    hasThermalMagneticResonance: true,
    resonanceCycleSteps: 360,
    resonancePeakHeatPerStep: 0.18,
  },
};

export const ACT2_HAZARD_BOUNDS = {
  minThermalMeter: 0,
  maxThermalMeter: 100,
  minSpeedMult: 0.25,
  maxSpeedMult: 1.0,
  minResistMult: 0.1,
  maxResistMult: 1.5,
  maxGearThermalResistPct: 80,
} as const;
