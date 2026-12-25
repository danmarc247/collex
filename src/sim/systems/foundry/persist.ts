import { z } from 'zod';
import { CLEATS, knownConsumables } from './consumables';
import {
  createOutpost2HubState,
  type HeatShieldCalibrationState,
  OUTPOST2_RESTOCK_TIERS,
  type Outpost2HubState,
} from './outpost';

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

export const MAX_OUTPOST2_CONSUMABLE_ID_LENGTH = 64;
export const MAX_OUTPOST2_CONSUMABLE_ENTRIES = 64;

export const Outpost2HubStateSchema: z.ZodType<Outpost2HubState> = z.object({
  hubId: z.literal('hub_foundry'),
  restockTier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  unlockedConsumableIds: z
    .array(z.string().min(1).max(MAX_OUTPOST2_CONSUMABLE_ID_LENGTH))
    .max(MAX_OUTPOST2_CONSUMABLE_ENTRIES),
  consumableInventory: z
    .record(z.string().min(1).max(MAX_OUTPOST2_CONSUMABLE_ID_LENGTH), z.number().int().min(0))
    .refine((inv) => Object.keys(inv).length <= MAX_OUTPOST2_CONSUMABLE_ENTRIES, {
      error: `consumableInventory must have at most ${MAX_OUTPOST2_CONSUMABLE_ENTRIES} entries`,
    }),
  repairCount: z.number().int().min(0),
  operatorInteractions: z.object({
    supply_quartermaster: z.number().int().min(0),
    furnace_calibrator: z.number().int().min(0),
    armor_smith: z.number().int().min(0),
  }),
  heatShield: HeatShieldCalibrationStateSchema,
  cleatSteps: z.number().int().min(1).max(CLEATS.steps).optional(),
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
    // From the catalogue, not from the save: older saves name items that are no longer sold.
    unlockedConsumableIds: tierDef.unlockedConsumables.map((c) => c.id),
    consumableInventory: knownConsumables(data.consumableInventory),
    repairCount: data.repairCount,
    operatorInteractions: { ...data.operatorInteractions },
    heatShield: { ...data.heatShield },
    ...(data.cleatSteps ? { cleatSteps: data.cleatSteps } : {}),
  };
}
