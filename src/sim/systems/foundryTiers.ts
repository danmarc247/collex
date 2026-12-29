import type { Rng } from '../core';
import {
  ACT2_REWARD_PROFILES,
  ACT2_TIER4_RELIC_CATALOG,
  type Act2RewardProfileId,
  type Act2RolledItemMeta,
} from '../enemies';
import { capTierForLevel, rollTier } from '../items';

export interface FoundryTierContext {
  readonly campaign?: boolean;
  readonly profileId: Act2RewardProfileId;
  readonly bossId?: string;
  readonly characterLevel: number;
  readonly friction: number;
  /** False once the capstone boss has died before: it then rolls like every other boss. */
  readonly keepGuaranteed: boolean;
}

/**
 * Tiers of one Foundry reward. The loot table decides how many items fall and which relics can be
 * among them; the rarity comes from the same curve as everywhere else, read at the character's
 * level. The items a boss guarantees on its first kill keep their tier as far as that level allows it.
 */
export function foundryItemTiers(
  rng: Rng,
  rolled: readonly Act2RolledItemMeta[],
  ctx: FoundryTierContext,
): Act2RolledItemMeta[] {
  const profile = ACT2_REWARD_PROFILES[ctx.profileId];
  return rolled.map((entry, index) => {
    if (ctx.keepGuaranteed && index < profile.guaranteedTier4Count) {
      const tier = capTierForLevel(entry.tier, ctx.characterLevel);
      return { tier, relicId: tier === entry.tier ? entry.relicId : null };
    }
    const tier = rollTier(rng, {
      level: ctx.characterLevel,
      campaignEliteSource: ctx.campaign ? 'foundry_elite' : undefined,
      elite: ctx.profileId === 'act2_elite',
      boss: ctx.profileId === 'act2_zone_boss' || ctx.profileId === 'act2_capstone_boss',
      friction: ctx.friction,
    });
    if (tier !== 4 || profile.relicPoolIds.length === 0) return { tier, relicId: null };
    const bossRelic = ACT2_TIER4_RELIC_CATALOG.find((relic) => relic.sourceBossId === ctx.bossId);
    return { tier, relicId: bossRelic?.id ?? rng.pick(profile.relicPoolIds) };
  });
}
