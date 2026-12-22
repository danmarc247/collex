import { z } from 'zod';
import { capTierForLevel } from './dynamicRarityScaling';
import { type SignatureState, SignatureStateSchema } from './signatureDrops';
import type { Tier } from './types';

/** Boss first-kill milestone identifiers across Sectors I–V. */
export const BOSS_MILESTONE_IDS = [
  'inst1_capstone',
  'inst2_foundry',
  'inst3_gallery',
  'inst4_bleach',
  'inst5_finale',
] as const;

export type BossMilestoneId = (typeof BOSS_MILESTONE_IDS)[number];

/** Narrative designations per rarity tier, preserving TIER_NAMES for UI backward compatibility. */
export const TIER_DESIGNATIONS: Record<Tier, string> = {
  1: 'Issue',
  2: 'Field-Modified',
  3: 'Contraband',
  4: 'Auteur Prototype',
  5: 'Socketed Rig Frame',
  6: 'Unredacted Paradox',
};

/**
 * Items without the chase tier after which the next one is given. A help against bad luck only: lower
 * numbers would push the shares per zone above the table in `rarityByZone.test.ts`.
 */
export const PITY_THRESHOLD: Record<Tier, number> = {
  1: 1,
  2: 60,
  3: 100,
  4: 200,
  5: 400,
  6: 600,
};

/** Tier guaranteed on the first kill of each sector boss, if the character's level allows it. */
export const BOSS_MILESTONE_TIER: Record<BossMilestoneId, Tier> = {
  inst1_capstone: 3,
  inst2_foundry: 4,
  inst3_gallery: 5,
  inst4_bleach: 5,
  inst5_finale: 6,
};

export interface PityState {
  misses: number;
  chaseTier: Tier;
}

export interface RarityPacingState {
  /** Kept so older saves still load. Nothing reads it: the character's level gives the ceiling. */
  maxUnlockedTier: Tier;
  pity: PityState;
  bossMilestones: Record<BossMilestoneId, boolean>;
  sector1MidMilestoneCleared: boolean;
  actVFinaleCleared: boolean;
  /** Kills and signature relics per zone boss. */
  signatures: SignatureState;
}

export interface PityRollOutcome {
  pity: PityState;
  tier: Tier;
  pityTriggered: boolean;
}

export interface BossMilestoneOutcome {
  state: RarityPacingState;
  firstKill: boolean;
  guaranteedTier: Tier | null;
}

/* ---------- Zod Persistence Schema ---------- */

export const TierSchema: z.ZodType<Tier> = z.literal([1, 2, 3, 4, 5, 6]);

export const PityStateSchema: z.ZodType<PityState> = z.object({
  misses: z.number().int().min(0),
  chaseTier: TierSchema,
});

export const BossMilestonesSchema: z.ZodType<Record<BossMilestoneId, boolean>> = z.object({
  inst1_capstone: z.boolean(),
  inst2_foundry: z.boolean(),
  inst3_gallery: z.boolean(),
  inst4_bleach: z.boolean(),
  inst5_finale: z.boolean(),
});

export const RarityPacingSchema: z.ZodType<RarityPacingState> = z.object({
  maxUnlockedTier: TierSchema,
  pity: PityStateSchema,
  bossMilestones: BossMilestonesSchema,
  sector1MidMilestoneCleared: z.boolean(),
  actVFinaleCleared: z.boolean(),
  // saves from before the signature relics have none
  signatures: SignatureStateSchema.default({}),
});

export function createBossMilestones(): Record<BossMilestoneId, boolean> {
  return {
    inst1_capstone: false,
    inst2_foundry: false,
    inst3_gallery: false,
    inst4_bleach: false,
    inst5_finale: false,
  };
}

/** Rarity state of a new character: no pity misses, no sector boss killed. */
export function createRarityPacingState(): RarityPacingState {
  return {
    maxUnlockedTier: 2,
    pity: { misses: 0, chaseTier: 2 },
    bossMilestones: createBossMilestones(),
    sector1MidMilestoneCleared: false,
    actVFinaleCleared: false,
    signatures: {},
  };
}

export function parseRarityPacingState(raw: unknown): RarityPacingState | null {
  const result = RarityPacingSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export function serializeRarityPacingState(state: RarityPacingState): RarityPacingState {
  return RarityPacingSchema.parse(structuredClone(state));
}

/** Migrates missing or partial legacy save payloads into a valid RarityPacingState. */
export function migrateRarityPacingState(raw: unknown): RarityPacingState {
  const parsed = parseRarityPacingState(raw);
  if (parsed) return parsed;
  const defaults = createRarityPacingState();
  if (!raw || typeof raw !== 'object') return defaults;

  const record = raw as Record<string, unknown>;
  const maxUnlockedTier = TierSchema.safeParse(record.maxUnlockedTier);
  const actVFinaleCleared = typeof record.actVFinaleCleared === 'boolean' ? record.actVFinaleCleared : false;
  const sector1MidMilestoneCleared =
    typeof record.sector1MidMilestoneCleared === 'boolean' ? record.sector1MidMilestoneCleared : false;

  const milestonesRaw =
    record.bossMilestones && typeof record.bossMilestones === 'object'
      ? (record.bossMilestones as Record<string, unknown>)
      : {};
  const bossMilestones = createBossMilestones();
  for (const id of BOSS_MILESTONE_IDS) {
    bossMilestones[id] = typeof milestonesRaw[id] === 'boolean' ? milestonesRaw[id] : false;
  }

  const pityParsed = PityStateSchema.safeParse(record.pity);
  let pity: PityState = defaults.pity;
  if (pityParsed.success) {
    pity = pityParsed.data;
  } else if (
    typeof record.pityMisses === 'number' &&
    Number.isInteger(record.pityMisses) &&
    record.pityMisses >= 0
  ) {
    const fallbackChase = maxUnlockedTier.success ? maxUnlockedTier.data : defaults.maxUnlockedTier;
    pity = { misses: record.pityMisses, chaseTier: fallbackChase };
  }

  const signatures = SignatureStateSchema.safeParse(record.signatures);

  return RarityPacingSchema.parse({
    maxUnlockedTier: maxUnlockedTier.success ? maxUnlockedTier.data : defaults.maxUnlockedTier,
    pity,
    bossMilestones,
    sector1MidMilestoneCleared,
    actVFinaleCleared,
    signatures: signatures.success ? signatures.data : {},
  });
}

function clampTier(value: number): Tier {
  if (!Number.isFinite(value) || value <= 1) return 1;
  if (value >= 6) return 6;
  return Math.floor(value) as Tier;
}

/* ---------- Deterministic Bad-Luck Pity Accumulator ---------- */

/**
 * Updates the deterministic dry-spell pity counter after an eligible item roll.
 * Increments `misses` when `rolledTier < chaseTier`; when `misses + 1 >= PITY_THRESHOLD[chaseTier]`,
 * upgrades the drop to `chaseTier` and resets `misses` to `0`. Natural hits reset `misses` to `0`.
 */
export function recordDropForPity(
  pity: Readonly<PityState>,
  rolledTier: Tier,
  chaseTier: Tier,
  eligible = true,
): PityRollOutcome {
  const targetChase = clampTier(chaseTier);
  const clampedRoll = clampTier(rolledTier);

  if (!eligible) {
    return {
      pity: { misses: Math.max(0, Math.floor(pity.misses)), chaseTier: pity.chaseTier },
      tier: clampedRoll,
      pityTriggered: false,
    };
  }

  const baseMisses = pity.chaseTier === targetChase ? Math.max(0, Math.floor(pity.misses)) : 0;

  if (clampedRoll >= targetChase) {
    return {
      pity: { misses: 0, chaseTier: targetChase },
      tier: clampedRoll,
      pityTriggered: false,
    };
  }

  const threshold = Math.max(1, PITY_THRESHOLD[targetChase]);
  const nextMisses = baseMisses + 1;
  if (nextMisses >= threshold) {
    return {
      pity: { misses: 0, chaseTier: targetChase },
      tier: targetChase,
      pityTriggered: true,
    };
  }

  return {
    pity: { misses: nextMisses, chaseTier: targetChase },
    tier: clampedRoll,
    pityTriggered: false,
  };
}

/* ---------- Boss Milestones ---------- */

/**
 * Records a boss kill. The first kill of each sector boss guarantees its milestone tier or the
 * ceiling of the character's level, whichever is lower.
 */
export function recordBossMilestoneKill(
  state: Readonly<RarityPacingState>,
  milestoneId: BossMilestoneId,
  characterLevel: number,
): BossMilestoneOutcome {
  const firstKill = !state.bossMilestones[milestoneId];
  return {
    state: {
      ...state,
      bossMilestones: { ...state.bossMilestones, [milestoneId]: true },
      actVFinaleCleared: state.actVFinaleCleared || milestoneId === 'inst5_finale',
      pity: { ...state.pity },
    },
    firstKill,
    guaranteedTier: firstKill ? capTierForLevel(BOSS_MILESTONE_TIER[milestoneId], characterLevel) : null,
  };
}
