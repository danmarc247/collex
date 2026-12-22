import { z } from 'zod';
import { PROLOGUE_STEPS, type PrologueState } from '../../systems/prologueOnboarding';

export const PrologueSaveSchema: z.ZodType<PrologueState> = z.object({
  step: z.enum(PROLOGUE_STEPS),
  distanceMovedMeters: z.number().finite().min(0),
  dashesTriggered: z.number().int().min(0),
  hostilesDefeated: z.number().int().min(0),
  sampleItemSpawned: z.boolean(),
  sampleItemPickedUp: z.boolean(),
  sampleItemEquipped: z.boolean(),
  outpostGateOpen: z.boolean(),
  prologueCompleted: z.boolean(),
  firstHubBriefingComplete: z.boolean(),
  guaranteedItemId: z.number().int().nullable().default(null),
  placesReached: z.number().int().min(0).max(3).default(0),
});
