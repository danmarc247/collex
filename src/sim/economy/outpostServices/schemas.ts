/** Outpost state as it is saved, with its schemas. */

import { z } from 'zod';
import {
  type CalibrationTier,
  type CurrencyCost,
  OUTPOST_RECIPE_IDS,
  OUTPOST_SERVICE_HUB_IDS,
  OUTPOST_SERVICE_IDS,
  type OutpostRecipeId,
  type OutpostServiceHubId,
  type OutpostServiceId,
  type StandingTier,
} from './ids';

export const OutpostServiceHubIdSchema: z.ZodType<OutpostServiceHubId> = z.enum(OUTPOST_SERVICE_HUB_IDS);
export const OutpostServiceIdSchema: z.ZodType<OutpostServiceId> = z.enum(OUTPOST_SERVICE_IDS);
export const CalibrationTierSchema: z.ZodType<CalibrationTier> = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export const StandingTierSchema: z.ZodType<StandingTier> = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export const OutpostRecipeIdSchema: z.ZodType<OutpostRecipeId> = z.enum(OUTPOST_RECIPE_IDS);

export const CurrencyCostSchema: z.ZodType<CurrencyCost> = z.object({
  scrip: z.number().int().min(0),
  tape: z.number().int().min(0),
  redactions: z.number().int().min(0),
});

export interface OutpostHubProgress {
  hubId: OutpostServiceHubId;
  unlocked: boolean;
  standingPoints: number;
  standingTier: StandingTier;
  restockCycle: number;
  tradesCompleted: number;
  craftsCompleted: number;
  supplyTasksCompleted: string[];
  purchasedOfferIndices: number[];
}

export const OutpostHubProgressSchema: z.ZodType<OutpostHubProgress> = z.object({
  hubId: OutpostServiceHubIdSchema,
  unlocked: z.boolean(),
  standingPoints: z.number().int().min(0),
  standingTier: StandingTierSchema,
  restockCycle: z.number().int().min(0),
  tradesCompleted: z.number().int().min(0),
  craftsCompleted: z.number().int().min(0),
  supplyTasksCompleted: z.array(z.string().min(1)),
  purchasedOfferIndices: z.array(z.number().int().min(0)),
});

export interface OutpostServicesState {
  seed: number;
  maxSector: 1 | 2 | 3 | 4 | 5;
  hubs: Record<OutpostServiceHubId, OutpostHubProgress>;
}

export const OutpostServicesStateSchema: z.ZodType<OutpostServicesState> = z.object({
  seed: z.number().int(),
  maxSector: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  hubs: z.object({
    hub_foundry: OutpostHubProgressSchema,
    hub_gallery: OutpostHubProgressSchema,
    hub_bleach: OutpostHubProgressSchema,
    hub_collapse: OutpostHubProgressSchema,
  }),
});
