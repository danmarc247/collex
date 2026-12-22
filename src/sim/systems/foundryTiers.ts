import {
  ACT2_REWARD_PROFILES,
  ACT2_TIER4_RELIC_CATALOG,
  type Act2RewardProfileId,
  type Act2RolledItemMeta,
} from '../enemies/act2FoundryRoster';
import { capTierForLevel, rollTier } from '../items';
import type { Rng } from '../rng';

export interface FoundryTierContext {
  readonly profileId: Act2RewardProfileId;
  readonly bossId?: string;
  readonly characterLevel: number;
  readonly friction: number;
}

/**
 * Tiers of one Foundry reward. The loot table decides how many items fall and which relics can be
 * among them; the rarity comes from the same curve as everywhere else, read at the character's
 * level. The items a boss guarantees keep their tier as far as that level allows it.
 */
export function foundryItemTiers(
  rng: Rng,
  rolled: readonly Act2RolledItemMeta[],
  ctx: FoundryTierContext,
): Act2RolledItemMeta[] {
  const profile = ACT2_REWARD_PROFILES[ctx.profileId];
  return rolled.map((entry, index) => {
    if (index < profile.guaranteedTier4Count) {
      const tier = capTierForLevel(entry.tier, ctx.characterLevel);
      return { tier, relicId: tier === entry.tier ? entry.relicId : null };
    }
    const tier = rollTier(rng, {
      level: ctx.characterLevel,
      elite: ctx.profileId === 'act2_elite',
      boss: ctx.profileId === 'act2_zone_boss' || ctx.profileId === 'act2_capstone_boss',
      friction: ctx.friction,
    });
    if (tier !== 4 || profile.relicPoolIds.length === 0) return { tier, relicId: null };
    const bossRelic = ACT2_TIER4_RELIC_CATALOG.find((relic) => relic.sourceBossId === ctx.bossId);
    return { tier, relicId: bossRelic?.id ?? rng.pick(profile.relicPoolIds) };
  });
}
