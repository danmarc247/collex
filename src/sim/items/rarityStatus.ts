import { DYNAMIC_RARITY_TIERS, maxEligibleTierForLevel } from './dynamicRarityScaling';
import { TIER_NAMES } from './tuning';
import type { Tier } from './types';

export interface RarityStatus {
  readonly unlockCeiling: Tier;
  readonly ceilingName: string;
  readonly nextUnlockTier: Tier | null;
  readonly nextUnlockTierName: string | null;
  readonly nextMilestone: string;
}

/**
 * What the player may find now and what comes next, for boards and dossiers. At the Common-only
 * start it says when better items begin, but not which ones.
 */
export function rarityStatusFor(characterLevel: number): RarityStatus {
  const unlockCeiling = maxEligibleTierForLevel(characterLevel);
  const now = { unlockCeiling, ceilingName: TIER_NAMES[unlockCeiling] };
  if (unlockCeiling === 6) {
    const nextMilestone = 'Every rarity is unlocked.';
    return { ...now, nextUnlockTier: null, nextUnlockTierName: null, nextMilestone };
  }
  const next = (unlockCeiling + 1) as Tier;
  const { unlockLevel } = DYNAMIC_RARITY_TIERS[next];
  if (unlockCeiling === 1) {
    const nextMilestone = `Reach Level ${unlockLevel} to find better items.`;
    return { ...now, nextUnlockTier: null, nextUnlockTierName: null, nextMilestone };
  }
  return {
    ...now,
    nextUnlockTier: next,
    nextUnlockTierName: TIER_NAMES[next],
    nextMilestone: `Reach Level ${unlockLevel} to unlock ${TIER_NAMES[next]} items.`,
  };
}
