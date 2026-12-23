import type { Act2FoundryZoneId } from './constants';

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

/**
 * What the supply counter sells on every tier. Empty: an item is added here once it has an effect of
 * its own (Collex-dj1g). The merchant sells the normal stim.
 */
const OUTPOST2_CONSUMABLES: readonly Outpost2RestockItemDef[] = [];

export const OUTPOST2_RESTOCK_TIERS: Readonly<Record<Outpost2RestockTier, Outpost2RestockTierDef>> = {
  1: {
    tier: 1,
    label: 'Tier I // Baseline Foundry Issue',
    upgradeCostFromPrev: 0,
    repairDiscountPct: 0,
    maxCalibrationTier: 1,
    unlockedConsumables: OUTPOST2_CONSUMABLES,
  },
  2: {
    tier: 2,
    label: 'Tier II // Ferro-Rated Supply',
    upgradeCostFromPrev: 120,
    repairDiscountPct: 15,
    maxCalibrationTier: 2,
    unlockedConsumables: OUTPOST2_CONSUMABLES,
  },
  3: {
    tier: 3,
    label: 'Tier III // Crucible Overwatch Stock',
    upgradeCostFromPrev: 260,
    repairDiscountPct: 30,
    maxCalibrationTier: 3,
    unlockedConsumables: OUTPOST2_CONSUMABLES,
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
 * when sufficient resource credits are supplied: cheaper repairs and better heat-shield ratings.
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
