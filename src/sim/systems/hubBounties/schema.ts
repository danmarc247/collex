/** Checks a stored board. */
import { z } from 'zod';
import { ITEM_SLOTS } from '../../items';
import { SHIFT_BOUNTY_COUNT } from './bounties.data';
import { BOUNTY_OBJECTIVE_KINDS, BOUNTY_STATUSES, type HubBountiesState, type ShiftBounty } from './types';

const TierSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const Sector1WingIndexSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const BountyObjectiveKindSchema = z.enum(BOUNTY_OBJECTIVE_KINDS);
export const BountyStatusSchema = z.enum(BOUNTY_STATUSES);

export const ShiftBountySchema: z.ZodType<ShiftBounty> = z
  .object({
    id: z.string().min(1),
    kind: BountyObjectiveKindSchema,
    title: z.string().min(1),
    description: z.string().min(1),
    target: z.number().int().positive(),
    progress: z.number().int().min(0),
    status: BountyStatusSchema,
    rewardScrip: z.number().int().positive(),
    rewardTier: TierSchema,
    rewardSlot: z.enum(ITEM_SLOTS),
    rewardLevel: z.number().int().min(1).max(99),
  })
  .refine((b) => b.progress <= b.target, {
    message: 'bounty progress cannot exceed target',
  })
  .refine((b) => (b.status === 'active' ? b.progress < b.target : b.progress === b.target), {
    message: 'completed/claimed bounties must have full progress and active bounties must be incomplete',
  });

export const HubBountiesSchema: z.ZodType<HubBountiesState> = z
  .object({
    seed: z.number().int(),
    runCount: z.number().int().min(0),
    bounties: z.array(ShiftBountySchema).max(SHIFT_BOUNTY_COUNT),
    highestUnlockedWing: Sector1WingIndexSchema,
    selectedDeployWing: Sector1WingIndexSchema,
  })
  .refine((s) => new Set(s.bounties.map((b) => b.id)).size === s.bounties.length, {
    message: 'bounty ids must be unique',
  })
  .refine((s) => s.selectedDeployWing <= s.highestUnlockedWing, {
    message: 'selected deployment wing cannot exceed highest unlocked checkpoint',
  });

export function parseHubBountiesState(raw: unknown): HubBountiesState | null {
  const result = HubBountiesSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function serializeHubBountiesState(state: HubBountiesState): HubBountiesState {
  return HubBountiesSchema.parse(structuredClone(state));
}
