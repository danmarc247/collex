/** Sector II relic lookup and reward roll, deterministic per seed. */

import { createRng, deriveSeed } from '../../core';
import type { Tier } from '../../items';
import { resolveAct2BossId } from './bosses.data';
import type { Act2AnyBossId, Act2RewardProfileId } from './constants';
import {
  ACT2_RELIC_ALIASES,
  ACT2_REWARD_PROFILES,
  ACT2_TIER4_RELIC_CATALOG,
  type Act2Tier4RelicMeta,
} from './rewards.data';

/** Resolves a Tier 4 Foundry relic entry by catalog ID or canonical alias. */
export function resolveAct2Tier4Relic(idOrAlias: string): Act2Tier4RelicMeta | undefined {
  const canonical = ACT2_RELIC_ALIASES[idOrAlias.trim().toLowerCase()];
  if (!canonical) return undefined;
  return ACT2_TIER4_RELIC_CATALOG.find((relic) => relic.id === canonical);
}

export interface Act2RolledItemMeta {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Act2RolledRewardMetadata {
  readonly profileId: Act2RewardProfileId;
  readonly seed: number;
  readonly items: readonly Act2RolledItemMeta[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/** Deterministically rolls Sector II Tier 3-4 reward metadata for a given profile and seed. */
export function rollAct2RewardDrop(
  profileId: Act2RewardProfileId,
  seed: number,
  options: { bossId?: Act2AnyBossId } = {},
): Act2RolledRewardMetadata {
  const profile = ACT2_REWARD_PROFILES[profileId];
  const resolvedBossId = options.bossId ? (resolveAct2BossId(options.bossId) ?? options.bossId) : undefined;
  const rng = createRng(deriveSeed(seed, `act2_reward:${profileId}:${resolvedBossId ?? 'default'}`));

  const weightedTiers = (Object.entries(profile.tierWeights) as [string, number | undefined][])
    .filter((entry): entry is [string, number] => (entry[1] ?? 0) > 0)
    .map(([tierStr, weight]) => ({ tier: Number(tierStr) as Tier, weight }));

  const pickTier = (): Tier => rng.weighted(weightedTiers, (entry) => entry.weight).tier;
  const pickRelicForTier4 = (): string | null => {
    if (resolvedBossId) {
      const bossRelic = ACT2_TIER4_RELIC_CATALOG.find((relic) => relic.sourceBossId === resolvedBossId);
      if (bossRelic) return bossRelic.id;
    }
    if (profile.relicPoolIds.length === 0) return null;
    return rng.pick(profile.relicPoolIds);
  };

  const items: Act2RolledItemMeta[] = [];
  for (let i = 0; i < profile.guaranteedTier4Count; i++) {
    items.push({ tier: 4, relicId: pickRelicForTier4() });
  }

  const remainingGuaranteed = Math.max(0, profile.guaranteedItemCount - profile.guaranteedTier4Count);
  for (let i = 0; i < remainingGuaranteed; i++) {
    const tier = pickTier();
    items.push({ tier, relicId: tier === 4 ? pickRelicForTier4() : null });
  }

  if (rng.chance(profile.bonusItemChance)) {
    const tier = pickTier();
    items.push({ tier, relicId: tier === 4 ? pickRelicForTier4() : null });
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
