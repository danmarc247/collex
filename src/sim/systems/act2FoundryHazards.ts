/**
 * Pure simulation Sector II (Foundry & Ferrofluid) Hazards, Ferrofluid Surge Tides,
 * Telegraphed Slag Furnace Vent Pulses, Amber Dew Landmarks, and Outpost II
 * (`hub_foundry`) Operations & Heat-Shield Calibration State.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * All timers, tides, telegraphs, and buffs advance strictly in 1/60 s fixed steps.
 */

export {
  ACT2_FOUNDRY_ZONE_IDS,
  type Act2FoundryZoneId,
} from './foundry/constants';
export {
  CLEATS,
  CLEATS_ID,
  COOLANT,
  COOLANT_ID,
  OUTPOST2_CONSUMABLES,
  type Outpost2RestockItemDef,
} from './foundry/consumables';
export { computeThermalMagneticResonance, effectivePoolRadius } from './foundry/exposure';
export { type Act2HazardHudState, getAct2HazardHudState } from './foundry/hud';
export { type Act2ZoneHazardLayout, createAct2ZoneHazardLayout } from './foundry/layout';
export {
  type ActiveHeatShieldTier,
  calibrateOutpost2HeatShield,
  createEmptyHeatShieldState,
  createOutpost2HubState,
  HEAT_SHIELD_CALIBRATION_TIERS,
  type HeatShieldCalibrationState,
  type HeatShieldTier,
  type HeatShieldTierSpec,
  OUTPOST2_OPERATOR_IDS,
  OUTPOST2_RESTOCK_TIERS,
  type Outpost2ActionResult,
  type Outpost2HubState,
  type Outpost2OperatorId,
  type Outpost2RestockTier,
  type Outpost2RestockTierDef,
  purchaseOutpost2Consumable,
  repairAtOutpost2Station,
  stepHeatShieldCalibration,
  upgradeOutpost2RestockTier,
} from './foundry/outpost';
export {
  HeatShieldCalibrationStateSchema,
  Outpost2HubStateSchema,
  parseOutpost2HubStateOrDefault,
} from './foundry/persist';
export {
  ACT2_HAZARD_BOUNDS,
  ACT2_ZONE_HAZARD_PROFILES,
  type Act2ZoneHazardProfile,
  type FoundryHazardPool,
  type FoundryLandmark,
  type FoundryLandmarkKind,
  type FoundryPoolKind,
} from './foundry/profiles';
export {
  type CreateAct2HazardStateOptions,
  createAct2FoundryHazardState,
  resetAct2HazardExposure,
  transitionAct2Zone,
} from './foundry/state';
export { stepAct2FoundryHazards } from './foundry/step';
export {
  createFerrofluidSurgeState,
  FERROFLUID_SURGE_PHASES,
  type FerrofluidSurgePhase,
  type FerrofluidSurgeState,
  FOUNDRY_SURGE_TIDE_TUNING,
  sampleFerrofluidSurgeAt,
  stepFerrofluidSurgeTide,
} from './foundry/tide';
export type {
  Act2FoundryHazardEvent,
  Act2FoundryHazardState,
  Act2HazardStepInput,
  Act2HazardStepResult,
} from './foundry/types';
export {
  createSlagVentSpec,
  createSlagVentState,
  evaluateSlagVentExposure,
  SLAG_VENT_DEFAULT_TUNING,
  SLAG_VENT_PHASES,
  type SlagFurnaceVentSpec,
  type SlagVentPhase,
  type SlagVentShape,
  type SlagVentState,
  stepSlagVent,
} from './foundry/vents';
