/**
 * Pure simulation Act II (Foundry & Ferrofluid) Hazards, Ferrofluid Surge Tides,
 * Telegraphed Slag Furnace Vent Pulses, Amber Dew Landmarks, and Outpost II
 * (`hub_foundry`) Operations & Heat-Shield Calibration State.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * All timers, tides, telegraphs, and buffs advance strictly in 1/60 s fixed steps.
 */

import { z } from 'zod';
import { createRng, deriveSeed } from '../rng';

export const ACT2_FOUNDRY_STEP_SECONDS = 1 / 60;
export const ACT2_FOUNDRY_TICK_HZ = 60;

export const ACT2_FOUNDRY_ZONE_IDS = [
  'hub_foundry',
  'sodium_lightbox',
  'ferrofluid_forge',
  'amber_dew',
] as const;
export type Act2FoundryZoneId = (typeof ACT2_FOUNDRY_ZONE_IDS)[number];

export const OUTPOST2_OPERATOR_IDS = ['supply_quartermaster', 'furnace_calibrator', 'armor_smith'] as const;
export type Outpost2OperatorId = (typeof OUTPOST2_OPERATOR_IDS)[number];

export type Outpost2RestockTier = 1 | 2 | 3;
export type HeatShieldTier = 0 | 1 | 2 | 3;
export type ActiveHeatShieldTier = 1 | 2 | 3;

export interface Outpost2RestockItemDef {
  readonly id: string;
  readonly name: string;
  readonly tier: Outpost2RestockTier;
  readonly category: 'coolant' | 'traction' | 'condenser' | 'stim';
  readonly creditCost: number;
  readonly maxStack: number;
}

export interface Outpost2RestockTierDef {
  readonly tier: Outpost2RestockTier;
  readonly label: string;
  readonly upgradeCostFromPrev: number;
  readonly repairDiscountPct: number;
  readonly maxCalibrationTier: ActiveHeatShieldTier;
  readonly unlockedConsumables: readonly Outpost2RestockItemDef[];
}

export const OUTPOST2_RESTOCK_TIERS: Readonly<Record<Outpost2RestockTier, Outpost2RestockTierDef>> = {
  1: {
    tier: 1,
    label: 'Tier I // Baseline Foundry Issue',
    upgradeCostFromPrev: 0,
    repairDiscountPct: 0,
    maxCalibrationTier: 1,
    unlockedConsumables: [
      {
        id: 'sodium_coolant_vial',
        name: 'Sodium Coolant Vial',
        tier: 1,
        category: 'coolant',
        creditCost: 25,
        maxStack: 4,
      },
      {
        id: 'slag_guard_stim',
        name: 'Slag-Guard Stim',
        tier: 1,
        category: 'stim',
        creditCost: 30,
        maxStack: 3,
      },
    ],
  },
  2: {
    tier: 2,
    label: 'Tier II // Ferro-Rated Supply',
    upgradeCostFromPrev: 120,
    repairDiscountPct: 15,
    maxCalibrationTier: 2,
    unlockedConsumables: [
      {
        id: 'sodium_coolant_vial',
        name: 'Sodium Coolant Vial',
        tier: 1,
        category: 'coolant',
        creditCost: 25,
        maxStack: 4,
      },
      {
        id: 'slag_guard_stim',
        name: 'Slag-Guard Stim',
        tier: 1,
        category: 'stim',
        creditCost: 30,
        maxStack: 3,
      },
      {
        id: 'ferro_traction_cleats',
        name: 'Ferro-Traction Cleats',
        tier: 2,
        category: 'traction',
        creditCost: 55,
        maxStack: 3,
      },
      {
        id: 'cryo_sodium_canister',
        name: 'Cryo-Sodium Canister',
        tier: 2,
        category: 'coolant',
        creditCost: 60,
        maxStack: 3,
      },
    ],
  },
  3: {
    tier: 3,
    label: 'Tier III // Crucible Overwatch Stock',
    upgradeCostFromPrev: 260,
    repairDiscountPct: 30,
    maxCalibrationTier: 3,
    unlockedConsumables: [
      {
        id: 'sodium_coolant_vial',
        name: 'Sodium Coolant Vial',
        tier: 1,
        category: 'coolant',
        creditCost: 25,
        maxStack: 4,
      },
      {
        id: 'slag_guard_stim',
        name: 'Slag-Guard Stim',
        tier: 1,
        category: 'stim',
        creditCost: 30,
        maxStack: 3,
      },
      {
        id: 'ferro_traction_cleats',
        name: 'Ferro-Traction Cleats',
        tier: 2,
        category: 'traction',
        creditCost: 55,
        maxStack: 3,
      },
      {
        id: 'cryo_sodium_canister',
        name: 'Cryo-Sodium Canister',
        tier: 2,
        category: 'coolant',
        creditCost: 60,
        maxStack: 3,
      },
      {
        id: 'amber_condenser_cell',
        name: 'Amber Condenser Cell',
        tier: 3,
        category: 'condenser',
        creditCost: 95,
        maxStack: 2,
      },
      {
        id: 'crucible_overplate_charge',
        name: 'Crucible Overplate Charge',
        tier: 3,
        category: 'stim',
        creditCost: 110,
        maxStack: 2,
      },
    ],
  },
};

export interface HeatShieldTierSpec {
  readonly tier: ActiveHeatShieldTier;
  readonly label: string;
  readonly creditCost: number;
  readonly durationSteps: number;
  readonly thermalResistancePct: number;
  readonly ventDamageMitigationPct: number;
  readonly surgeSlipDampeningPct: number;
  readonly maxShieldCharge: number;
}

export const HEAT_SHIELD_CALIBRATION_TIERS: Readonly<Record<ActiveHeatShieldTier, HeatShieldTierSpec>> = {
  1: {
    tier: 1,
    label: 'MK-I Sodium Baffle',
    creditCost: 45,
    durationSteps: 3600,
    thermalResistancePct: 25,
    ventDamageMitigationPct: 20,
    surgeSlipDampeningPct: 10,
    maxShieldCharge: 20,
  },
  2: {
    tier: 2,
    label: 'MK-II Ferro-Ceramic Shield',
    creditCost: 95,
    durationSteps: 5400,
    thermalResistancePct: 45,
    ventDamageMitigationPct: 40,
    surgeSlipDampeningPct: 25,
    maxShieldCharge: 40,
  },
  3: {
    tier: 3,
    label: 'MK-III Crucible Containment Mantle',
    creditCost: 165,
    durationSteps: 7200,
    thermalResistancePct: 65,
    ventDamageMitigationPct: 60,
    surgeSlipDampeningPct: 40,
    maxShieldCharge: 65,
  },
};

export interface HeatShieldCalibrationState {
  active: boolean;
  tier: HeatShieldTier;
  label: string;
  remainingSteps: number;
  maxSteps: number;
  thermalResistancePct: number;
  ventDamageMitigationPct: number;
  surgeSlipDampeningPct: number;
  shieldCharge: number;
  maxShieldCharge: number;
  calibrationCount: number;
}

export interface Outpost2HubState {
  readonly hubId: 'hub_foundry';
  restockTier: Outpost2RestockTier;
  unlockedConsumableIds: string[];
  consumableInventory: Record<string, number>;
  repairCount: number;
  operatorInteractions: Record<Outpost2OperatorId, number>;
  heatShield: HeatShieldCalibrationState;
}

export interface Outpost2ActionResult<T = Record<string, never>> {
  readonly ok: boolean;
  readonly reason: string;
  readonly creditsSpent: number;
  readonly remainingCredits: number;
  readonly data: T;
}

export const FERROFLUID_SURGE_PHASES = ['ebb', 'rising', 'high_surge', 'receding'] as const;
export type FerrofluidSurgePhase = (typeof FERROFLUID_SURGE_PHASES)[number];

export const FOUNDRY_SURGE_TIDE_TUNING = {
  ebbSteps: 180,
  risingSteps: 90,
  highSurgeSteps: 150,
  recedingSteps: 60,
  totalCycleSteps: 480,
  minSurgeLevel: 0.15,
  maxSurgeLevel: 1.0,
  minRadiusScale: 0.85,
  surgeRadiusScaleBonus: 0.55,
  baseMagneticCurrentStrength: 2.4,
  ebbMagneticCurrentStrength: 0.25,
} as const;

export interface FerrofluidSurgeState {
  tick: number;
  cycleIndex: number;
  cycleStep: number;
  phase: FerrofluidSurgePhase;
  phaseStep: number;
  phaseTotalSteps: number;
  stepsUntilNextPhase: number;
  surgeLevel: number;
  activeRadiusScale: number;
  magneticCurrentAngleRad: number;
  magneticCurrentStrength: number;
  telegraphActive: boolean;
}

export const SLAG_VENT_PHASES = ['idle', 'telegraph', 'erupting', 'cooldown'] as const;
export type SlagVentPhase = (typeof SLAG_VENT_PHASES)[number];

export type SlagVentShape = 'radial' | 'cone';

export const SLAG_VENT_DEFAULT_TUNING = {
  idleSteps: 120,
  telegraphSteps: 60,
  activeSteps: 24,
  cooldownSteps: 36,
  radius: 2.8,
  coneHalfAngleRad: Math.PI / 4,
  pulseDamagePerStep: 1.4,
  thermalHeatSpikePerStep: 2.2,
  knockbackStrength: 2.6,
} as const;

export interface SlagFurnaceVentSpec {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly shape: SlagVentShape;
  readonly directionRad: number;
  readonly coneHalfAngleRad: number;
  readonly idleSteps: number;
  readonly telegraphSteps: number;
  readonly activeSteps: number;
  readonly cooldownSteps: number;
  readonly phaseOffsetSteps: number;
  readonly pulseDamagePerStep: number;
  readonly thermalHeatSpikePerStep: number;
  readonly knockbackStrength: number;
}

export interface SlagVentState {
  readonly spec: SlagFurnaceVentSpec;
  cycleStep: number;
  readonly cycleTotalSteps: number;
  phase: SlagVentPhase;
  phaseStep: number;
  phaseTotalSteps: number;
  telegraphProgress: number;
  eruptingProgress: number;
  stepsUntilEruption: number;
  eruptionCount: number;
  justTelegraphed: boolean;
  justErupted: boolean;
}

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
    baseCoolingPerStep: 0.08,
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

export type Act2FoundryHazardEvent =
  | {
      readonly type: 'ferroSurgePhase';
      readonly tick: number;
      readonly phase: FerrofluidSurgePhase;
      readonly surgeLevel: number;
      readonly cycleIndex: number;
    }
  | {
      readonly type: 'ventTelegraph';
      readonly tick: number;
      readonly ventId: string;
      readonly x: number;
      readonly z: number;
      readonly radius: number;
      readonly telegraphSteps: number;
    }
  | {
      readonly type: 'ventErupt';
      readonly tick: number;
      readonly ventId: string;
      readonly x: number;
      readonly z: number;
      readonly radius: number;
    }
  | {
      readonly type: 'thermalOverheat';
      readonly tick: number;
      readonly zoneId: Act2FoundryZoneId;
      readonly thermalMeter: number;
    }
  | {
      readonly type: 'heatShieldAbsorb';
      readonly tick: number;
      readonly absorbed: number;
      readonly remainingShieldCharge: number;
    }
  | {
      readonly type: 'heatShieldExpired';
      readonly tick: number;
      readonly previousTier: HeatShieldTier;
    };

export interface Act2FoundryHazardState {
  tick: number;
  zoneId: Act2FoundryZoneId;
  thermalMeter: number;
  overheated: boolean;
  resonancePhase: number;
  resonanceIntensity: number;
  inLandmarkShield: boolean;
  activeLandmarkId: string | null;
  landmarkShieldPct: number;
  activePoolIds: string[];
  activePoolKinds: FoundryPoolKind[];
  activeVentIds: string[];
  telegraphedVentIds: string[];
  lastSpeedMultiplier: number;
  lastSlipVelX: number;
  lastSlipVelZ: number;
  lastImpulseX: number;
  lastImpulseZ: number;
  lastDamageTaken: number;
  lastBurnBuildup: number;
  surge: FerrofluidSurgeState;
  vents: SlagVentState[];
  pools: FoundryHazardPool[];
  landmarks: FoundryLandmark[];
  hub: Outpost2HubState;
}

export interface Act2HazardStepInput {
  readonly zoneId?: Act2FoundryZoneId;
  readonly playerX: number;
  readonly playerZ: number;
  readonly inputVelX: number;
  readonly inputVelZ: number;
  readonly currentVelX?: number;
  readonly currentVelZ?: number;
  readonly gearThermalResistPct?: number;
  readonly nearMoltenPoolOverride?: boolean;
  readonly dodging?: boolean;
  readonly eventSink?: Act2FoundryHazardEvent[];
}

export interface Act2HazardStepResult {
  readonly tick: number;
  readonly zoneId: Act2FoundryZoneId;
  readonly thermalMeter: number;
  readonly thermalDelta: number;
  readonly overheated: boolean;
  readonly damageTaken: number;
  readonly burnBuildup: number;
  readonly shieldAbsorbed: number;
  readonly speedMultiplier: number;
  readonly resolvedVelX: number;
  readonly resolvedVelZ: number;
  readonly slipVelX: number;
  readonly slipVelZ: number;
  readonly impulseX: number;
  readonly impulseZ: number;
  readonly inLandmarkShield: boolean;
  readonly landmarkShieldPct: number;
  readonly resonanceIntensity: number;
  readonly surgePhase: FerrofluidSurgePhase;
  readonly surgeLevel: number;
  readonly telegraphedVents: readonly SlagVentState[];
  readonly eruptingVents: readonly SlagVentState[];
  readonly events: readonly Act2FoundryHazardEvent[];
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function round4(value: number): number {
  return Math.round(value * 1e4) / 1e4;
}

function wrapAngleRad(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  else if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// ============================================================================
// Outpost II (`hub_foundry`) Operations & Heat-Shield Calibration
// ============================================================================

/** Creates a cleared heat-shield calibration buff state. */
export function createEmptyHeatShieldState(): HeatShieldCalibrationState {
  return {
    active: false,
    tier: 0,
    label: 'Uncalibrated',
    remainingSteps: 0,
    maxSteps: 0,
    thermalResistancePct: 0,
    ventDamageMitigationPct: 0,
    surgeSlipDampeningPct: 0,
    shieldCharge: 0,
    maxShieldCharge: 0,
    calibrationCount: 0,
  };
}

/** Creates initial Outpost II (`hub_foundry`) hub state at restock tier 1. */
export function createOutpost2HubState(): Outpost2HubState {
  const tier1 = OUTPOST2_RESTOCK_TIERS[1];
  return {
    hubId: 'hub_foundry',
    restockTier: 1,
    unlockedConsumableIds: tier1.unlockedConsumables.map((c) => c.id),
    consumableInventory: {},
    repairCount: 0,
    operatorInteractions: {
      supply_quartermaster: 0,
      furnace_calibrator: 0,
      armor_smith: 0,
    },
    heatShield: createEmptyHeatShieldState(),
  };
}

/**
 * Interacts with the Outpost II supply quartermaster to advance restock tier (1 -> 2 -> 3)
 * when sufficient resource credits are supplied, unlocking higher-tier consumables.
 */
export function upgradeOutpost2RestockTier(
  hub: Outpost2HubState,
  creditsAvailable: number,
): Outpost2ActionResult<{ restockTier: Outpost2RestockTier; unlockedConsumableIds: readonly string[] }> {
  hub.operatorInteractions.supply_quartermaster += 1;
  if (hub.restockTier >= 3) {
    return {
      ok: false,
      reason: 'max_restock_tier_reached',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: {
        restockTier: hub.restockTier,
        unlockedConsumableIds: [...hub.unlockedConsumableIds],
      },
    };
  }

  const nextTier = (hub.restockTier + 1) as Outpost2RestockTier;
  const nextDef = OUTPOST2_RESTOCK_TIERS[nextTier];
  const cost = nextDef.upgradeCostFromPrev;

  if (creditsAvailable < cost) {
    return {
      ok: false,
      reason: 'insufficient_credits',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: {
        restockTier: hub.restockTier,
        unlockedConsumableIds: [...hub.unlockedConsumableIds],
      },
    };
  }

  hub.restockTier = nextTier;
  hub.unlockedConsumableIds = nextDef.unlockedConsumables.map((item) => item.id);

  return {
    ok: true,
    reason: 'restock_tier_upgraded',
    creditsSpent: cost,
    remainingCredits: creditsAvailable - cost,
    data: {
      restockTier: hub.restockTier,
      unlockedConsumableIds: [...hub.unlockedConsumableIds],
    },
  };
}

/** Purchases an unlocked consumable from the Outpost II supply quartermaster. */
export function purchaseOutpost2Consumable(
  hub: Outpost2HubState,
  consumableId: string,
  creditsAvailable: number,
): Outpost2ActionResult<{ consumableId: string; quantity: number }> {
  hub.operatorInteractions.supply_quartermaster += 1;
  const tierDef = OUTPOST2_RESTOCK_TIERS[hub.restockTier];
  const item = tierDef.unlockedConsumables.find((c) => c.id === consumableId);

  if (!item) {
    return {
      ok: false,
      reason: 'consumable_locked_or_unknown',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: { consumableId, quantity: hub.consumableInventory[consumableId] ?? 0 },
    };
  }

  const currentQty = hub.consumableInventory[consumableId] ?? 0;
  if (currentQty >= item.maxStack) {
    return {
      ok: false,
      reason: 'stack_limit_reached',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: { consumableId, quantity: currentQty },
    };
  }

  if (creditsAvailable < item.creditCost) {
    return {
      ok: false,
      reason: 'insufficient_credits',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: { consumableId, quantity: currentQty },
    };
  }

  const nextQty = currentQty + 1;
  hub.consumableInventory[consumableId] = nextQty;

  return {
    ok: true,
    reason: 'consumable_purchased',
    creditsSpent: item.creditCost,
    remainingCredits: creditsAvailable - item.creditCost,
    data: { consumableId, quantity: nextQty },
  };
}

/** Repairs player equipment durability at the Outpost II armor smith station with tier discount. */
export function repairAtOutpost2Station(
  hub: Outpost2HubState,
  durabilityDeficit: number,
  creditsAvailable: number,
  baseCostPerPoint = 1.5,
): Outpost2ActionResult<{ repairedAmount: number; totalRepairs: number }> {
  hub.operatorInteractions.armor_smith += 1;
  const clampedDeficit = Math.max(0, durabilityDeficit);
  if (clampedDeficit <= 0) {
    return {
      ok: false,
      reason: 'nothing_to_repair',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: { repairedAmount: 0, totalRepairs: hub.repairCount },
    };
  }

  const discount = OUTPOST2_RESTOCK_TIERS[hub.restockTier].repairDiscountPct / 100;
  const cost = Math.max(1, Math.round(clampedDeficit * baseCostPerPoint * (1 - discount)));
  if (creditsAvailable < cost) {
    return {
      ok: false,
      reason: 'insufficient_credits',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: { repairedAmount: 0, totalRepairs: hub.repairCount },
    };
  }

  hub.repairCount += 1;
  return {
    ok: true,
    reason: 'equipment_repaired',
    creditsSpent: cost,
    remainingCredits: creditsAvailable - cost,
    data: { repairedAmount: clampedDeficit, totalRepairs: hub.repairCount },
  };
}

/**
 * Calibrates the Outpost II Heat-Shield buff via the Furnace Calibrator operator.
 * Higher heat-shield tiers require matching Outpost II restock tier unless `bypassTierGate` is true.
 */
export function calibrateOutpost2HeatShield(
  hub: Outpost2HubState,
  requestedTier: ActiveHeatShieldTier,
  creditsAvailable: number,
  options: { bypassTierGate?: boolean } = {},
): Outpost2ActionResult<{ shield: HeatShieldCalibrationState }> {
  hub.operatorInteractions.furnace_calibrator += 1;
  const maxAllowed = OUTPOST2_RESTOCK_TIERS[hub.restockTier].maxCalibrationTier;
  if (!options.bypassTierGate && requestedTier > maxAllowed) {
    return {
      ok: false,
      reason: 'restock_tier_too_low',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: { shield: { ...hub.heatShield } },
    };
  }

  const spec = HEAT_SHIELD_CALIBRATION_TIERS[requestedTier];
  if (creditsAvailable < spec.creditCost) {
    return {
      ok: false,
      reason: 'insufficient_credits',
      creditsSpent: 0,
      remainingCredits: creditsAvailable,
      data: { shield: { ...hub.heatShield } },
    };
  }

  hub.heatShield = {
    active: true,
    tier: spec.tier,
    label: spec.label,
    remainingSteps: spec.durationSteps,
    maxSteps: spec.durationSteps,
    thermalResistancePct: spec.thermalResistancePct,
    ventDamageMitigationPct: spec.ventDamageMitigationPct,
    surgeSlipDampeningPct: spec.surgeSlipDampeningPct,
    shieldCharge: spec.maxShieldCharge,
    maxShieldCharge: spec.maxShieldCharge,
    calibrationCount: hub.heatShield.calibrationCount + 1,
  };

  return {
    ok: true,
    reason: 'heat_shield_calibrated',
    creditsSpent: spec.creditCost,
    remainingCredits: creditsAvailable - spec.creditCost,
    data: { shield: { ...hub.heatShield } },
  };
}

/**
 * Advances Outpost II Heat-Shield calibration state by 1 fixed step (1/60 s).
 * Inside `hub_foundry`, calibration timer pauses and shield charge stabilizes back to full.
 * Outside `hub_foundry`, remaining duration ticks down deterministically until expiration.
 */
export function stepHeatShieldCalibration(
  shield: HeatShieldCalibrationState,
  zoneId: Act2FoundryZoneId,
): { expired: boolean; previousTier: HeatShieldTier } {
  if (!shield.active || shield.tier === 0) {
    return { expired: false, previousTier: 0 };
  }

  if (zoneId === 'hub_foundry') {
    shield.shieldCharge = shield.maxShieldCharge;
    return { expired: false, previousTier: shield.tier };
  }

  if (shield.remainingSteps > 0) {
    shield.remainingSteps -= 1;
  }

  if (shield.remainingSteps <= 0) {
    const prevTier = shield.tier;
    const count = shield.calibrationCount;
    Object.assign(shield, createEmptyHeatShieldState(), { calibrationCount: count });
    return { expired: true, previousTier: prevTier };
  }

  return { expired: false, previousTier: shield.tier };
}

// ============================================================================
// Deterministic Fixed-Step Ferrofluid Surge Tides
// ============================================================================

/** Pure closed-form computation of the ferrofluid surge tide at any deterministic step index. */
export function sampleFerrofluidSurgeAt(stepIndex: number): FerrofluidSurgeState {
  const t = FOUNDRY_SURGE_TIDE_TUNING;
  const normalizedTick = Math.max(0, Math.floor(stepIndex));
  const cycleIndex = Math.floor(normalizedTick / t.totalCycleSteps);
  const cycleStep = normalizedTick % t.totalCycleSteps;

  let phase: FerrofluidSurgePhase;
  let phaseStep: number;
  let phaseTotalSteps: number;
  let surgeLevel: number;
  let magneticCurrentStrength: number;

  const risingStart = t.ebbSteps;
  const highStart = risingStart + t.risingSteps;
  const recedingStart = highStart + t.highSurgeSteps;

  if (cycleStep < risingStart) {
    phase = 'ebb';
    phaseStep = cycleStep;
    phaseTotalSteps = t.ebbSteps;
    surgeLevel = t.minSurgeLevel;
    magneticCurrentStrength = t.ebbMagneticCurrentStrength;
  } else if (cycleStep < highStart) {
    phase = 'rising';
    phaseStep = cycleStep - risingStart;
    phaseTotalSteps = t.risingSteps;
    const ratio = (phaseStep + 1) / phaseTotalSteps;
    surgeLevel = t.minSurgeLevel + (t.maxSurgeLevel - t.minSurgeLevel) * ratio;
    magneticCurrentStrength =
      t.ebbMagneticCurrentStrength + (t.baseMagneticCurrentStrength - t.ebbMagneticCurrentStrength) * ratio;
  } else if (cycleStep < recedingStart) {
    phase = 'high_surge';
    phaseStep = cycleStep - highStart;
    phaseTotalSteps = t.highSurgeSteps;
    surgeLevel = t.maxSurgeLevel;
    magneticCurrentStrength = t.baseMagneticCurrentStrength;
  } else {
    phase = 'receding';
    phaseStep = cycleStep - recedingStart;
    phaseTotalSteps = t.recedingSteps;
    const ratio = (phaseStep + 1) / phaseTotalSteps;
    surgeLevel = t.maxSurgeLevel - (t.maxSurgeLevel - t.minSurgeLevel) * ratio;
    magneticCurrentStrength =
      t.baseMagneticCurrentStrength - (t.baseMagneticCurrentStrength - t.ebbMagneticCurrentStrength) * ratio;
  }

  // Current direction rotates deterministically by 90 degrees (+PI/2) each surge cycle.
  const angle = wrapAngleRad((cycleIndex % 4) * (Math.PI / 2) + Math.PI / 4);
  const roundedLevel = round4(surgeLevel);

  return {
    tick: normalizedTick,
    cycleIndex,
    cycleStep,
    phase,
    phaseStep,
    phaseTotalSteps,
    stepsUntilNextPhase: phaseTotalSteps - phaseStep,
    surgeLevel: roundedLevel,
    activeRadiusScale: round4(t.minRadiusScale + t.surgeRadiusScaleBonus * roundedLevel),
    magneticCurrentAngleRad: round4(angle),
    magneticCurrentStrength: round4(magneticCurrentStrength),
    telegraphActive: phase === 'rising',
  };
}

/** Creates an initialized ferrofluid surge tide state at an optional step offset. */
export function createFerrofluidSurgeState(initialStep = 0): FerrofluidSurgeState {
  return sampleFerrofluidSurgeAt(initialStep);
}

/** Advances the ferrofluid surge tide by 1 fixed step (1/60 s). */
export function stepFerrofluidSurgeTide(surge: FerrofluidSurgeState): {
  phaseChanged: boolean;
  previousPhase: FerrofluidSurgePhase;
} {
  const previousPhase = surge.phase;
  const next = sampleFerrofluidSurgeAt(surge.tick + 1);
  Object.assign(surge, next);
  return {
    phaseChanged: next.phase !== previousPhase,
    previousPhase,
  };
}

// ============================================================================
// Telegraphed Slag Furnace Vent Pulses
// ============================================================================

/** Creates a slag furnace vent spec with sensible deterministic defaults. */
export function createSlagVentSpec(
  overrides: Partial<SlagFurnaceVentSpec> & Pick<SlagFurnaceVentSpec, 'id' | 'x' | 'z'>,
): SlagFurnaceVentSpec {
  return {
    id: overrides.id,
    x: overrides.x,
    z: overrides.z,
    radius: overrides.radius ?? SLAG_VENT_DEFAULT_TUNING.radius,
    shape: overrides.shape ?? 'radial',
    directionRad: overrides.directionRad ?? 0,
    coneHalfAngleRad: overrides.coneHalfAngleRad ?? SLAG_VENT_DEFAULT_TUNING.coneHalfAngleRad,
    idleSteps: overrides.idleSteps ?? SLAG_VENT_DEFAULT_TUNING.idleSteps,
    telegraphSteps: overrides.telegraphSteps ?? SLAG_VENT_DEFAULT_TUNING.telegraphSteps,
    activeSteps: overrides.activeSteps ?? SLAG_VENT_DEFAULT_TUNING.activeSteps,
    cooldownSteps: overrides.cooldownSteps ?? SLAG_VENT_DEFAULT_TUNING.cooldownSteps,
    phaseOffsetSteps: overrides.phaseOffsetSteps ?? 0,
    pulseDamagePerStep: overrides.pulseDamagePerStep ?? SLAG_VENT_DEFAULT_TUNING.pulseDamagePerStep,
    thermalHeatSpikePerStep:
      overrides.thermalHeatSpikePerStep ?? SLAG_VENT_DEFAULT_TUNING.thermalHeatSpikePerStep,
    knockbackStrength: overrides.knockbackStrength ?? SLAG_VENT_DEFAULT_TUNING.knockbackStrength,
  };
}

function evaluateVentAtCycleStep(
  spec: SlagFurnaceVentSpec,
  cycleStep: number,
): {
  phase: SlagVentPhase;
  phaseStep: number;
  phaseTotalSteps: number;
  telegraphProgress: number;
  eruptingProgress: number;
  stepsUntilEruption: number;
} {
  const telegraphStart = spec.idleSteps;
  const activeStart = telegraphStart + spec.telegraphSteps;
  const cooldownStart = activeStart + spec.activeSteps;

  if (cycleStep < telegraphStart) {
    return {
      phase: 'idle',
      phaseStep: cycleStep,
      phaseTotalSteps: spec.idleSteps,
      telegraphProgress: 0,
      eruptingProgress: 0,
      stepsUntilEruption: activeStart - cycleStep,
    };
  }
  if (cycleStep < activeStart) {
    const pStep = cycleStep - telegraphStart;
    return {
      phase: 'telegraph',
      phaseStep: pStep,
      phaseTotalSteps: spec.telegraphSteps,
      telegraphProgress: round4((pStep + 1) / Math.max(1, spec.telegraphSteps)),
      eruptingProgress: 0,
      stepsUntilEruption: activeStart - cycleStep,
    };
  }
  if (cycleStep < cooldownStart) {
    const pStep = cycleStep - activeStart;
    return {
      phase: 'erupting',
      phaseStep: pStep,
      phaseTotalSteps: spec.activeSteps,
      telegraphProgress: 0,
      eruptingProgress: round4((pStep + 1) / Math.max(1, spec.activeSteps)),
      stepsUntilEruption: 0,
    };
  }
  const pStep = cycleStep - cooldownStart;
  const total = spec.idleSteps + spec.telegraphSteps + spec.activeSteps + spec.cooldownSteps;
  return {
    phase: 'cooldown',
    phaseStep: pStep,
    phaseTotalSteps: spec.cooldownSteps,
    telegraphProgress: 0,
    eruptingProgress: 0,
    stepsUntilEruption: total - cycleStep + activeStart,
  };
}

/** Creates an initialized slag furnace vent state from a spec. */
export function createSlagVentState(spec: SlagFurnaceVentSpec): SlagVentState {
  const cycleTotalSteps = Math.max(
    1,
    spec.idleSteps + spec.telegraphSteps + spec.activeSteps + spec.cooldownSteps,
  );
  const rawOffset = Math.floor(spec.phaseOffsetSteps);
  const cycleStep = ((rawOffset % cycleTotalSteps) + cycleTotalSteps) % cycleTotalSteps;
  const evaluated = evaluateVentAtCycleStep(spec, cycleStep);

  return {
    spec,
    cycleStep,
    cycleTotalSteps,
    phase: evaluated.phase,
    phaseStep: evaluated.phaseStep,
    phaseTotalSteps: evaluated.phaseTotalSteps,
    telegraphProgress: evaluated.telegraphProgress,
    eruptingProgress: evaluated.eruptingProgress,
    stepsUntilEruption: evaluated.stepsUntilEruption,
    eruptionCount: 0,
    justTelegraphed: false,
    justErupted: false,
  };
}

/** Advances a slag furnace vent pulse state by 1 fixed step (1/60 s). */
export function stepSlagVent(vent: SlagVentState): void {
  const prevPhase = vent.phase;
  const nextCycleStep = (vent.cycleStep + 1) % vent.cycleTotalSteps;
  const evaluated = evaluateVentAtCycleStep(vent.spec, nextCycleStep);

  vent.cycleStep = nextCycleStep;
  vent.phase = evaluated.phase;
  vent.phaseStep = evaluated.phaseStep;
  vent.phaseTotalSteps = evaluated.phaseTotalSteps;
  vent.telegraphProgress = evaluated.telegraphProgress;
  vent.eruptingProgress = evaluated.eruptingProgress;
  vent.stepsUntilEruption = evaluated.stepsUntilEruption;
  vent.justTelegraphed = prevPhase !== 'telegraph' && evaluated.phase === 'telegraph';
  vent.justErupted = prevPhase !== 'erupting' && evaluated.phase === 'erupting';

  if (vent.justErupted) {
    vent.eruptionCount += 1;
  }
}

/** Checks whether a world point falls within a slag vent's radial or cone pulse area. */
export function evaluateSlagVentExposure(
  vent: SlagVentState,
  x: number,
  z: number,
): { inZone: boolean; distance: number; intensity: number } {
  const dx = x - vent.spec.x;
  const dz = z - vent.spec.z;
  const distance = Math.hypot(dx, dz);
  if (distance > vent.spec.radius) {
    return { inZone: false, distance: round4(distance), intensity: 0 };
  }

  if (vent.spec.shape === 'cone' && distance > 1e-4) {
    const angle = Math.atan2(dx, dz);
    const diff = Math.abs(wrapAngleRad(angle - vent.spec.directionRad));
    if (diff > vent.spec.coneHalfAngleRad) {
      return { inZone: false, distance: round4(distance), intensity: 0 };
    }
  }

  const falloff = 1 - (distance / Math.max(0.1, vent.spec.radius)) * 0.45;
  return {
    inZone: true,
    distance: round4(distance),
    intensity: round4(clamp(falloff, 0.25, 1)),
  };
}

// ============================================================================
// Zone Hazard Layout & Main Fixed-Step Simulation
// ============================================================================

export interface Act2ZoneHazardLayout {
  readonly pools: FoundryHazardPool[];
  readonly vents: SlagVentState[];
  readonly landmarks: FoundryLandmark[];
}

/** Deterministically builds pools, slag vents, and landmarks for an Act II zone and seed. */
export function createAct2ZoneHazardLayout(zoneId: Act2FoundryZoneId, seed: number): Act2ZoneHazardLayout {
  if (zoneId === 'hub_foundry') {
    return { pools: [], vents: [], landmarks: [] };
  }

  const rng = createRng(deriveSeed(seed, `act2_hazards_${zoneId}`));
  const pools: FoundryHazardPool[] = [];
  const vents: SlagVentState[] = [];
  const landmarks: FoundryLandmark[] = [];

  if (zoneId === 'sodium_lightbox') {
    for (let i = 0; i < 4; i++) {
      pools.push({
        id: `sodium_pool_${i + 1}`,
        kind: 'molten_sodium',
        x: round4(8 + i * 7 + rng.range(-1.5, 1.5)),
        z: round4(10 + (i % 2 === 0 ? -3 : 3) + rng.range(-1.2, 1.2)),
        baseRadius: round4(rng.range(2.1, 2.9)),
        viscosityCoeff: 0.14,
        slipCoeff: 0.04,
        thermalPerStep: 0.55,
        damagePerStep: 0.22,
      });
    }
    for (let i = 0; i < 3; i++) {
      vents.push(
        createSlagVentState(
          createSlagVentSpec({
            id: `sodium_vent_${i + 1}`,
            x: round4(10 + i * 8 + rng.range(-1, 1)),
            z: round4(12 + rng.range(-2.5, 2.5)),
            radius: 2.8,
            phaseOffsetSteps: i * 80,
          }),
        ),
      );
    }
    landmarks.push({
      id: 'sodium_heatsink_1',
      kind: 'heat_sink_pylon',
      x: 16,
      z: 16,
      shieldRadius: 3.2,
      thermalShieldPct: 0.5,
      coolingBonusPerStep: 0.22,
      resonanceDampening: 0.2,
    });
  } else if (zoneId === 'ferrofluid_forge') {
    for (let i = 0; i < 4; i++) {
      pools.push({
        id: `ferro_pool_${i + 1}`,
        kind: 'ferrofluid',
        x: round4(8 + i * 6.5 + rng.range(-1.2, 1.2)),
        z: round4(12 + (i % 2 === 0 ? -2.5 : 2.5) + rng.range(-1, 1)),
        baseRadius: round4(rng.range(2.4, 3.2)),
        viscosityCoeff: 0.42,
        slipCoeff: 0.35,
        thermalPerStep: 0.14,
        damagePerStep: 0,
      });
    }
    for (let i = 0; i < 2; i++) {
      vents.push(
        createSlagVentState(
          createSlagVentSpec({
            id: `forge_vent_${i + 1}`,
            x: round4(14 + i * 10),
            z: round4(11 + rng.range(-2, 2)),
            radius: 2.6,
            phaseOffsetSteps: i * 120,
          }),
        ),
      );
    }
    landmarks.push({
      id: 'forge_baffle_1',
      kind: 'magnetic_baffle',
      x: 18,
      z: 15,
      shieldRadius: 3.4,
      thermalShieldPct: 0.45,
      coolingBonusPerStep: 0.18,
      resonanceDampening: 0.4,
    });
  } else {
    // amber_dew
    for (let i = 0; i < 4; i++) {
      pools.push({
        id: `amber_pool_${i + 1}`,
        kind: 'amber_dew',
        x: round4(9 + i * 6 + rng.range(-1, 1)),
        z: round4(12 + (i % 2 === 0 ? -2 : 2) + rng.range(-1, 1)),
        baseRadius: round4(rng.range(2.5, 3.3)),
        viscosityCoeff: 0.52,
        slipCoeff: 0.08,
        thermalPerStep: 0.18,
        damagePerStep: 0,
      });
    }
    for (let i = 0; i < 3; i++) {
      landmarks.push({
        id: `amber_condenser_${i + 1}`,
        kind: 'amber_condenser',
        x: round4(10 + i * 7.5),
        z: round4(12 + (i % 2 === 0 ? 3.5 : -3.5)),
        shieldRadius: 3.8,
        thermalShieldPct: 0.72,
        coolingBonusPerStep: 0.34,
        resonanceDampening: 0.6,
      });
    }
    vents.push(
      createSlagVentState(
        createSlagVentSpec({
          id: 'amber_vent_1',
          x: 20,
          z: 12,
          radius: 2.5,
          phaseOffsetSteps: 40,
        }),
      ),
    );
  }

  return { pools, vents, landmarks };
}

export interface CreateAct2HazardStateOptions {
  readonly zoneId?: Act2FoundryZoneId;
  readonly seed?: number;
  readonly pools?: readonly FoundryHazardPool[];
  readonly vents?: readonly SlagVentState[];
  readonly landmarks?: readonly FoundryLandmark[];
  readonly hub?: Outpost2HubState;
  readonly initialSurgeStep?: number;
}

/** Creates a complete pure-sim Act II Foundry & Ferrofluid hazard state. */
export function createAct2FoundryHazardState(
  options: CreateAct2HazardStateOptions = {},
): Act2FoundryHazardState {
  const zoneId = options.zoneId ?? 'sodium_lightbox';
  const seed = options.seed ?? 7;
  const generated = createAct2ZoneHazardLayout(zoneId, seed);

  return {
    tick: 0,
    zoneId,
    thermalMeter: 0,
    overheated: false,
    resonancePhase: 0,
    resonanceIntensity: 0,
    inLandmarkShield: false,
    activeLandmarkId: null,
    landmarkShieldPct: 0,
    activePoolIds: [],
    activePoolKinds: [],
    activeVentIds: [],
    telegraphedVentIds: [],
    lastSpeedMultiplier: 1,
    lastSlipVelX: 0,
    lastSlipVelZ: 0,
    lastImpulseX: 0,
    lastImpulseZ: 0,
    lastDamageTaken: 0,
    lastBurnBuildup: 0,
    surge: createFerrofluidSurgeState(options.initialSurgeStep ?? 0),
    vents: options.vents ? [...options.vents] : generated.vents,
    pools: options.pools ? [...options.pools] : generated.pools,
    landmarks: options.landmarks ? [...options.landmarks] : generated.landmarks,
    hub: options.hub ?? createOutpost2HubState(),
  };
}

/** Transitions the active Act II zone while keeping Outpost II hub & heat-shield calibration state. */
export function transitionAct2Zone(
  state: Act2FoundryHazardState,
  nextZoneId: Act2FoundryZoneId,
  seed = 7,
  customLayout?: Partial<Act2ZoneHazardLayout>,
): void {
  const layout = createAct2ZoneHazardLayout(nextZoneId, seed);
  state.zoneId = nextZoneId;
  state.pools = customLayout?.pools ? [...customLayout.pools] : layout.pools;
  state.vents = customLayout?.vents ? [...customLayout.vents] : layout.vents;
  state.landmarks = customLayout?.landmarks ? [...customLayout.landmarks] : layout.landmarks;
  state.activePoolIds = [];
  state.activePoolKinds = [];
  state.activeVentIds = [];
  state.telegraphedVentIds = [];
  state.inLandmarkShield = false;
  state.activeLandmarkId = null;
  state.landmarkShieldPct = 0;

  if (nextZoneId === 'hub_foundry') {
    state.thermalMeter = 0;
    state.overheated = false;
  }
}

/** Computes effective pool radius under the current ferrofluid surge tide. */
export function effectivePoolRadius(
  pool: FoundryHazardPool,
  surge: FerrofluidSurgeState,
  zoneId: Act2FoundryZoneId,
): number {
  if (pool.kind === 'ferrofluid' && zoneId === 'ferrofluid_forge') {
    return round4(pool.baseRadius * surge.activeRadiusScale);
  }
  return pool.baseRadius;
}

/** Computes deterministic thermal-magnetic resonance intensity in `[0, 1]` for `amber_dew`. */
export function computeThermalMagneticResonance(
  profile: Act2ZoneHazardProfile,
  tick: number,
): { phase: number; intensity: number } {
  if (!profile.hasThermalMagneticResonance || profile.resonanceCycleSteps <= 0) {
    return { phase: 0, intensity: 0 };
  }
  const phase = (tick % profile.resonanceCycleSteps) / profile.resonanceCycleSteps;
  const intensity = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  return { phase: round4(phase), intensity: round4(intensity) };
}

export const HeatShieldCalibrationStateSchema: z.ZodType<HeatShieldCalibrationState> = z.object({
  active: z.boolean(),
  tier: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  label: z.string(),
  remainingSteps: z.number().int().min(0),
  maxSteps: z.number().int().min(0),
  thermalResistancePct: z.number().finite().min(0).max(100),
  ventDamageMitigationPct: z.number().finite().min(0).max(100),
  surgeSlipDampeningPct: z.number().finite().min(0).max(100),
  shieldCharge: z.number().finite().min(0),
  maxShieldCharge: z.number().finite().min(0),
  calibrationCount: z.number().int().min(0),
});

export const Outpost2HubStateSchema: z.ZodType<Outpost2HubState> = z.object({
  hubId: z.literal('hub_foundry'),
  restockTier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  unlockedConsumableIds: z.array(z.string().min(1)),
  consumableInventory: z.record(z.string().min(1), z.number().int().min(0)),
  repairCount: z.number().int().min(0),
  operatorInteractions: z.object({
    supply_quartermaster: z.number().int().min(0),
    furnace_calibrator: z.number().int().min(0),
    armor_smith: z.number().int().min(0),
  }),
  heatShield: HeatShieldCalibrationStateSchema,
});

/** Safely parses persisted Outpost II hub state, falling back to Tier 1 defaults when absent or invalid. */
export function parseOutpost2HubStateOrDefault(raw: unknown): Outpost2HubState {
  const parsed = Outpost2HubStateSchema.safeParse(raw);
  if (!parsed.success) {
    return createOutpost2HubState();
  }
  const data = parsed.data;
  const tierDef = OUTPOST2_RESTOCK_TIERS[data.restockTier];
  return {
    hubId: 'hub_foundry',
    restockTier: data.restockTier,
    unlockedConsumableIds:
      data.unlockedConsumableIds.length > 0
        ? [...data.unlockedConsumableIds]
        : tierDef.unlockedConsumables.map((c) => c.id),
    consumableInventory: { ...data.consumableInventory },
    repairCount: data.repairCount,
    operatorInteractions: { ...data.operatorInteractions },
    heatShield: { ...data.heatShield },
  };
}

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

/** Projects a read-only HUD snapshot of live Act II Foundry hazards and heat-shield calibration. */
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

/**
 * Clears transient Sector 2 hazard exposure (thermal meter, overheat, active pools/vents,
 * landmark shield, and movement drag/slip/impulse) while retaining persistent `Outpost2HubState`.
 */
export function resetAct2HazardExposure(state: Act2FoundryHazardState): void {
  state.thermalMeter = 0;
  state.overheated = false;
  state.resonancePhase = 0;
  state.resonanceIntensity = 0;
  state.inLandmarkShield = false;
  state.activeLandmarkId = null;
  state.landmarkShieldPct = 0;
  state.activePoolIds = [];
  state.activePoolKinds = [];
  state.activeVentIds = [];
  state.telegraphedVentIds = [];
  state.lastSpeedMultiplier = 1;
  state.lastSlipVelX = 0;
  state.lastSlipVelZ = 0;
  state.lastImpulseX = 0;
  state.lastImpulseZ = 0;
  state.lastDamageTaken = 0;
  state.lastBurnBuildup = 0;
}

/**
 * Advances the Act II Foundry Hazards, Ferrofluid Surge Tides, Telegraphed Slag Furnace Vents,
 * Thermal Accumulation, Landmark Shielding, and Velocity/Slip physics by exactly 1 fixed step (1/60 s).
 */
export function stepAct2FoundryHazards(
  state: Act2FoundryHazardState,
  input: Act2HazardStepInput,
): Act2HazardStepResult {
  const zoneId = input.zoneId ?? state.zoneId;
  state.zoneId = zoneId;
  state.tick += 1;

  const profile = ACT2_ZONE_HAZARD_PROFILES[zoneId];
  const events: Act2FoundryHazardEvent[] = [];
  const pushEvent = (ev: Act2FoundryHazardEvent): void => {
    events.push(ev);
    if (input.eventSink) input.eventSink.push(ev);
  };

  // 1. Outpost II Heat-Shield calibration state tick
  const shieldTick = stepHeatShieldCalibration(state.hub.heatShield, zoneId);
  if (shieldTick.expired) {
    pushEvent({
      type: 'heatShieldExpired',
      tick: state.tick,
      previousTier: shieldTick.previousTier,
    });
  }

  // 2. Ferrofluid surge tide tick (advances deterministically every step)
  const surgeStep = stepFerrofluidSurgeTide(state.surge);
  if (surgeStep.phaseChanged && profile.hasFerrofluidSurgeTides) {
    pushEvent({
      type: 'ferroSurgePhase',
      tick: state.tick,
      phase: state.surge.phase,
      surgeLevel: state.surge.surgeLevel,
      cycleIndex: state.surge.cycleIndex,
    });
  }

  // 3. Slag furnace vent pulse telegraphs & eruptions
  const telegraphedVents: SlagVentState[] = [];
  const eruptingVents: SlagVentState[] = [];
  const activeVentIds: string[] = [];
  const telegraphedVentIds: string[] = [];

  for (const vent of state.vents) {
    stepSlagVent(vent);
    if (vent.justTelegraphed) {
      pushEvent({
        type: 'ventTelegraph',
        tick: state.tick,
        ventId: vent.spec.id,
        x: vent.spec.x,
        z: vent.spec.z,
        radius: vent.spec.radius,
        telegraphSteps: vent.spec.telegraphSteps,
      });
    }
    if (vent.justErupted) {
      pushEvent({
        type: 'ventErupt',
        tick: state.tick,
        ventId: vent.spec.id,
        x: vent.spec.x,
        z: vent.spec.z,
        radius: vent.spec.radius,
      });
    }
    if (vent.phase === 'telegraph') {
      telegraphedVents.push(vent);
      telegraphedVentIds.push(vent.spec.id);
    } else if (vent.phase === 'erupting') {
      eruptingVents.push(vent);
      activeVentIds.push(vent.spec.id);
    }
  }

  // 4. Landmark proximity shielding
  let bestLandmarkId: string | null = null;
  let bestLandmarkShieldPct = 0;
  let bestCoolingBonus = 0;
  let bestResonanceDampening = 0;

  for (const lm of state.landmarks) {
    const dist = Math.hypot(input.playerX - lm.x, input.playerZ - lm.z);
    if (dist <= lm.shieldRadius && lm.thermalShieldPct >= bestLandmarkShieldPct) {
      bestLandmarkId = lm.id;
      bestLandmarkShieldPct = lm.thermalShieldPct;
      bestCoolingBonus = lm.coolingBonusPerStep;
      bestResonanceDampening = lm.resonanceDampening;
    }
  }

  state.inLandmarkShield = bestLandmarkId !== null;
  state.activeLandmarkId = bestLandmarkId;
  state.landmarkShieldPct = round4(bestLandmarkShieldPct);

  // 5. Pool overlap & viscosity / slip evaluation
  const activePoolIds: string[] = [];
  const activePoolKinds: FoundryPoolKind[] = [];
  let maxPoolViscosity = 0;
  let maxPoolSlip = 0;
  let poolThermalPerStep = 0;
  let poolDamagePerStep = 0;
  let onFerrofluidPool = false;
  let onAmberPool = false;

  for (const pool of state.pools) {
    const r = effectivePoolRadius(pool, state.surge, zoneId);
    const dist = Math.hypot(input.playerX - pool.x, input.playerZ - pool.z);
    if (dist <= r) {
      activePoolIds.push(pool.id);
      if (!activePoolKinds.includes(pool.kind)) activePoolKinds.push(pool.kind);
      maxPoolViscosity = Math.max(maxPoolViscosity, pool.viscosityCoeff);
      maxPoolSlip = Math.max(maxPoolSlip, pool.slipCoeff);
      poolThermalPerStep += pool.thermalPerStep;
      poolDamagePerStep += pool.damagePerStep;
      if (pool.kind === 'ferrofluid') onFerrofluidPool = true;
      if (pool.kind === 'amber_dew') onAmberPool = true;
    }
  }

  if (input.nearMoltenPoolOverride && zoneId === 'sodium_lightbox' && poolThermalPerStep === 0) {
    poolThermalPerStep = 0.55;
    poolDamagePerStep = 0.22;
  }

  state.activePoolIds = activePoolIds;
  state.activePoolKinds = activePoolKinds;
  state.activeVentIds = activeVentIds;
  state.telegraphedVentIds = telegraphedVentIds;

  // 6. Thermal-magnetic resonance in amber_dew
  const resonance = computeThermalMagneticResonance(profile, state.tick);
  state.resonancePhase = resonance.phase;
  state.resonanceIntensity = resonance.intensity;

  // 7. Slag vent eruption exposure
  let ventHeatSpike = 0;
  let ventRawDamage = 0;
  let ventImpulseX = 0;
  let ventImpulseZ = 0;

  for (const vent of eruptingVents) {
    const exposure = evaluateSlagVentExposure(vent, input.playerX, input.playerZ);
    if (!exposure.inZone) continue;

    ventHeatSpike += vent.spec.thermalHeatSpikePerStep * exposure.intensity;
    if (!input.dodging) {
      ventRawDamage += vent.spec.pulseDamagePerStep * exposure.intensity;
    }

    const dx = input.playerX - vent.spec.x;
    const dz = input.playerZ - vent.spec.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-4) {
      ventImpulseX += (dx / dist) * vent.spec.knockbackStrength * exposure.intensity;
      ventImpulseZ += (dz / dist) * vent.spec.knockbackStrength * exposure.intensity;
    }
  }

  // 8. Thermal meter accumulation & cooling
  const gearResistPct = clamp(input.gearThermalResistPct ?? 0, 0, ACT2_HAZARD_BOUNDS.maxGearThermalResistPct);
  const shield = state.hub.heatShield;
  const calibrationResistPct = shield.active ? shield.thermalResistancePct : 0;
  const totalThermalResistFrac = clamp((gearResistPct + calibrationResistPct) / 100, 0, 0.9);
  const thermalExposureMult = Math.max(ACT2_HAZARD_BOUNDS.minResistMult, 1 - totalThermalResistFrac);
  const landmarkMult = 1 - clamp(bestLandmarkShieldPct, 0, 0.9);

  const resonanceHeat = profile.hasThermalMagneticResonance
    ? profile.resonancePeakHeatPerStep * resonance.intensity * (1 - bestResonanceDampening)
    : 0;

  const rawThermalGain = profile.ambientHeatPerStep + poolThermalPerStep + ventHeatSpike + resonanceHeat;
  const effectiveThermalGain = rawThermalGain * thermalExposureMult * landmarkMult;

  const isCoolingOnly =
    zoneId === 'hub_foundry' ||
    (poolThermalPerStep === 0 &&
      ventHeatSpike === 0 &&
      (state.inLandmarkShield || profile.ambientHeatPerStep <= 0.06));
  const coolingRate =
    zoneId === 'hub_foundry'
      ? profile.baseCoolingPerStep
      : isCoolingOnly
        ? profile.baseCoolingPerStep + bestCoolingBonus
        : bestCoolingBonus * 0.5;

  const prevThermal = state.thermalMeter;
  const nextThermal = clamp(
    prevThermal + effectiveThermalGain - coolingRate,
    ACT2_HAZARD_BOUNDS.minThermalMeter,
    ACT2_HAZARD_BOUNDS.maxThermalMeter,
  );
  state.thermalMeter = round4(nextThermal);
  const thermalDelta = round4(state.thermalMeter - prevThermal);

  if (!state.overheated && state.thermalMeter >= profile.overheatThreshold) {
    state.overheated = true;
    pushEvent({
      type: 'thermalOverheat',
      tick: state.tick,
      zoneId,
      thermalMeter: state.thermalMeter,
    });
  } else if (state.overheated && state.thermalMeter <= profile.overheatCooldownTarget) {
    state.overheated = false;
  }

  // 9. Damage, burn buildup & heat-shield ablative charge absorption
  const ventMitigationFrac = shield.active ? shield.ventDamageMitigationPct / 100 : 0;
  const mitigatedVentDamage = ventRawDamage * (1 - ventMitigationFrac);
  const overheatDamage = state.overheated ? profile.overheatDamagePerStep : 0;
  const grossDamage = (poolDamagePerStep + mitigatedVentDamage + overheatDamage) * landmarkMult;

  let shieldAbsorbed = 0;
  let damageTaken = grossDamage;

  if (grossDamage > 0 && shield.active && shield.shieldCharge > 0) {
    shieldAbsorbed = Math.min(shield.shieldCharge, grossDamage);
    shield.shieldCharge = round4(shield.shieldCharge - shieldAbsorbed);
    damageTaken = grossDamage - shieldAbsorbed;
    pushEvent({
      type: 'heatShieldAbsorb',
      tick: state.tick,
      absorbed: round4(shieldAbsorbed),
      remainingShieldCharge: shield.shieldCharge,
    });
  }

  const burnBuildup = state.overheated
    ? round4(profile.overheatBurnBuildupPerStep * thermalExposureMult * landmarkMult)
    : 0;

  damageTaken = round4(damageTaken);
  shieldAbsorbed = round4(shieldAbsorbed);
  state.lastDamageTaken = damageTaken;
  state.lastBurnBuildup = burnBuildup;

  // 10. Locomotion velocity, viscosity drag, lateral slip & magnetic current impulse
  let speedMultiplier = profile.baseViscositySpeedMult;
  if (maxPoolViscosity > 0) {
    let surgeViscosityBonus = 0;
    if (onFerrofluidPool && profile.hasFerrofluidSurgeTides) {
      surgeViscosityBonus = 0.1 * state.surge.surgeLevel;
    }
    let resonanceViscosityMod = 0;
    if (onAmberPool && profile.hasThermalMagneticResonance) {
      resonanceViscosityMod = 0.08 * resonance.intensity * (1 - bestResonanceDampening);
    }
    const effectiveDrag = clamp(maxPoolViscosity + surgeViscosityBonus + resonanceViscosityMod, 0, 0.75);
    speedMultiplier *= 1 - effectiveDrag;
  }
  speedMultiplier = round4(
    clamp(speedMultiplier, ACT2_HAZARD_BOUNDS.minSpeedMult, ACT2_HAZARD_BOUNDS.maxSpeedMult),
  );

  const scaledInputX = input.inputVelX * speedMultiplier;
  const scaledInputZ = input.inputVelZ * speedMultiplier;
  const inputSpeed = Math.hypot(input.inputVelX, input.inputVelZ);

  let slipVelX = 0;
  let slipVelZ = 0;
  let magneticImpulseX = 0;
  let magneticImpulseZ = 0;

  const slipDampening = shield.active ? 1 - shield.surgeSlipDampeningPct / 100 : 1;

  if (onFerrofluidPool || (profile.hasFerrofluidSurgeTides && maxPoolSlip > 0)) {
    const curX = input.currentVelX ?? scaledInputX;
    const curZ = input.currentVelZ ?? scaledInputZ;

    // Lateral perpendicular slip relative to movement direction, plus momentum carry
    if (inputSpeed > 1e-4) {
      const dirX = input.inputVelX / inputSpeed;
      const dirZ = input.inputVelZ / inputSpeed;
      // Right-hand lateral tangent vector (-dirZ, dirX) steered by surge current alignment
      const latX = -dirZ;
      const latZ = dirX;
      const curDirX = Math.sin(state.surge.magneticCurrentAngleRad);
      const curDirZ = Math.cos(state.surge.magneticCurrentAngleRad);
      const latSign = latX * curDirX + latZ * curDirZ >= 0 ? 1 : -1;
      const lateralMag = inputSpeed * maxPoolSlip * (0.45 + 0.55 * state.surge.surgeLevel) * slipDampening;
      slipVelX = latX * latSign * lateralMag + (curX - scaledInputX) * 0.25 * maxPoolSlip;
      slipVelZ = latZ * latSign * lateralMag + (curZ - scaledInputZ) * 0.25 * maxPoolSlip;
    } else {
      slipVelX = curX * 0.35 * maxPoolSlip * slipDampening;
      slipVelZ = curZ * 0.35 * maxPoolSlip * slipDampening;
    }

    if (profile.hasFerrofluidSurgeTides) {
      const magStrength = state.surge.magneticCurrentStrength * (onFerrofluidPool ? 1 : 0.25) * slipDampening;
      magneticImpulseX = Math.sin(state.surge.magneticCurrentAngleRad) * magStrength;
      magneticImpulseZ = Math.cos(state.surge.magneticCurrentAngleRad) * magStrength;
    }
  } else if (maxPoolSlip > 0 && inputSpeed > 1e-4) {
    // Mild condensation drift in amber_dew pools
    const curX = input.currentVelX ?? scaledInputX;
    const curZ = input.currentVelZ ?? scaledInputZ;
    slipVelX = (curX - scaledInputX) * maxPoolSlip * 0.5;
    slipVelZ = (curZ - scaledInputZ) * maxPoolSlip * 0.5;
  }

  const impulseX = round4(magneticImpulseX + ventImpulseX);
  const impulseZ = round4(magneticImpulseZ + ventImpulseZ);
  slipVelX = round4(slipVelX);
  slipVelZ = round4(slipVelZ);

  const resolvedVelX = round4(scaledInputX + slipVelX + impulseX);
  const resolvedVelZ = round4(scaledInputZ + slipVelZ + impulseZ);

  state.lastSpeedMultiplier = speedMultiplier;
  state.lastSlipVelX = slipVelX;
  state.lastSlipVelZ = slipVelZ;
  state.lastImpulseX = impulseX;
  state.lastImpulseZ = impulseZ;

  return {
    tick: state.tick,
    zoneId,
    thermalMeter: state.thermalMeter,
    thermalDelta,
    overheated: state.overheated,
    damageTaken,
    burnBuildup,
    shieldAbsorbed,
    speedMultiplier,
    resolvedVelX,
    resolvedVelZ,
    slipVelX,
    slipVelZ,
    impulseX,
    impulseZ,
    inLandmarkShield: state.inLandmarkShield,
    landmarkShieldPct: state.landmarkShieldPct,
    resonanceIntensity: state.resonanceIntensity,
    surgePhase: state.surge.phase,
    surgeLevel: state.surge.surgeLevel,
    telegraphedVents,
    eruptingVents,
    events,
  };
}
