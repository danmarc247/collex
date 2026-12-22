/** Act III reward roll, deterministic per seed. */

import type { Tier } from '../../items';
import { createRng, deriveSeed } from '../../rng';
import type { Act3CapstoneBossId, Act3RewardProfileId, Act3ZoneBossId } from './ids';
import { ACT3_RELIC_CATALOG, ACT3_REWARD_PROFILES } from './rewards.data';

export interface Act3RolledItemMeta {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Act3RolledRewardMetadata {
  readonly profileId: Act3RewardProfileId;
  readonly seed: number;
  readonly items: readonly Act3RolledItemMeta[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/** Deterministically rolls Act III Tier 4-5 reward metadata for a given profile and seed. */
export function rollAct3RewardDrop(
  profileId: Act3RewardProfileId,
  seed: number,
  options: { bossId?: Act3ZoneBossId | Act3CapstoneBossId } = {},
): Act3RolledRewardMetadata {
  const profile = ACT3_REWARD_PROFILES[profileId];
  const rng = createRng(deriveSeed(seed, `act3_reward:${profileId}:${options.bossId ?? 'default'}`));

  const weightedTiers = (Object.entries(profile.tierWeights) as [string, number | undefined][])
    .filter((entry): entry is [string, number] => (entry[1] ?? 0) > 0)
    .map(([tierStr, weight]) => ({ tier: Number(tierStr) as Tier, weight }));

  const pickTier = (): Tier => rng.weighted(weightedTiers, (entry) => entry.weight).tier;
  const pickRelic = (tier: Tier): string | null => {
    if (tier < 4) return null;
    if (options.bossId) {
      const bossRelic = ACT3_RELIC_CATALOG.find(
        (relic) => relic.sourceBossId === options.bossId && (tier === 5 ? relic.tier === 5 : true),
      );
      if (bossRelic) return bossRelic.id;
    }
    const matching = ACT3_RELIC_CATALOG.filter(
      (relic) => relic.tier === tier && profile.relicPoolIds.includes(relic.id),
    );
    if (matching.length > 0) return rng.pick(matching).id;
    if (profile.relicPoolIds.length === 0) return null;
    return rng.pick(profile.relicPoolIds);
  };

  const items: Act3RolledItemMeta[] = [];
  for (let i = 0; i < profile.guaranteedTier5Count; i++) {
    items.push({ tier: 5, relicId: pickRelic(5) });
  }

  const remainingGuaranteed = Math.max(0, profile.guaranteedItemCount - profile.guaranteedTier5Count);
  for (let i = 0; i < remainingGuaranteed; i++) {
    const tier = pickTier();
    items.push({ tier, relicId: pickRelic(tier) });
  }

  if (rng.chance(profile.bonusItemChance)) {
    const tier = pickTier();
    items.push({ tier, relicId: pickRelic(tier) });
  }

  const scrip = rng.int(profile.scripMin, profile.scripMax);
  const tape = rng.int(profile.tapeMin, profile.tapeMax);
  const redactions = rng.chance(profile.redactionChance) ? 1 : 0;

  return {
    profileId,
    seed,
    items,
    scrip,
    tape,
    redactions,
  };
}
