/** Act IV reward roll, deterministic per seed. */

import type { Tier } from '../../items';
import { createRng, deriveSeed } from '../../rng';
import type { Act4CapstoneBossId, Act4RewardProfileId, Act4ZoneBossId } from './ids';
import { ACT4_RELIC_CATALOG, ACT4_REWARD_PROFILES } from './rewards.data';

export interface Act4RolledItemMeta {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Act4RolledRewardMetadata {
  readonly profileId: Act4RewardProfileId;
  readonly seed: number;
  readonly items: readonly Act4RolledItemMeta[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/** Deterministically rolls Act IV Tier 5 reward metadata for a given profile and seed. */
export function rollAct4RewardDrop(
  profileId: Act4RewardProfileId,
  seed: number,
  options: { bossId?: Act4ZoneBossId | Act4CapstoneBossId } = {},
): Act4RolledRewardMetadata {
  const profile = ACT4_REWARD_PROFILES[profileId];
  const rng = createRng(deriveSeed(seed, `act4_reward:${profileId}:${options.bossId ?? 'default'}`));

  const weightedTiers = (Object.entries(profile.tierWeights) as [string, number | undefined][])
    .filter((entry): entry is [string, number] => (entry[1] ?? 0) > 0)
    .map(([tierStr, weight]) => ({ tier: Number(tierStr) as Tier, weight }));

  const pickTier = (): Tier => rng.weighted(weightedTiers, (entry) => entry.weight).tier;
  const pickRelic = (tier: Tier): string | null => {
    if (tier < 5) return null;
    if (options.bossId) {
      const bossRelic = ACT4_RELIC_CATALOG.find((relic) => relic.sourceBossId === options.bossId);
      if (bossRelic) return bossRelic.id;
    }
    const matching = ACT4_RELIC_CATALOG.filter(
      (relic) => relic.tier === tier && profile.relicPoolIds.includes(relic.id),
    );
    if (matching.length > 0) return rng.pick(matching).id;
    if (profile.relicPoolIds.length === 0) return null;
    return rng.pick(profile.relicPoolIds);
  };

  const items: Act4RolledItemMeta[] = [];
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
