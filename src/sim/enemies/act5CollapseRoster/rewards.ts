/** Sector V reward roll and finale payout, deterministic per seed. */

import { createRng, deriveSeed } from '../../core';
import type { Tier } from '../../items';
import {
  ACT5_FINALE_BOSS_ID,
  type Act5FinaleBossId,
  type Act5RewardProfileId,
  type Act5ZoneBossId,
} from './constants';
import {
  ACT5_RELIC_CATALOG,
  ACT5_REWARD_PROFILES,
  ACT5_STAT_CATALYST_CATALOG,
  type Act5ParadoxRelicMeta,
  type Act5StatCatalystMeta,
} from './rewards.data';

export interface Act5RolledItemMeta {
  readonly tier: Tier;
  readonly relicId: string | null;
  readonly paradox: boolean;
  readonly paradoxAffixId: string | null;
}

export interface Act5RolledRewardMetadata {
  readonly profileId: Act5RewardProfileId;
  readonly seed: number;
  readonly friction: number;
  readonly tier6Unlocked: boolean;
  readonly paradoxGateReason: 'friction_required' | null;
  readonly items: readonly Act5RolledItemMeta[];
  readonly catalysts: readonly Act5StatCatalystMeta[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
  readonly triggersEndingTransition: boolean;
}

/**
 * Deterministically rolls Sector V Tier 5-6 Paradox reward metadata.
 * Tier 6 Unredacted Paradox items are strictly gated behind `friction > 0`.
 */
export function rollAct5RewardDrop(
  profileId: Act5RewardProfileId,
  seed: number,
  options: { bossId?: Act5ZoneBossId | Act5FinaleBossId; friction?: number } = {},
): Act5RolledRewardMetadata {
  const profile = ACT5_REWARD_PROFILES[profileId];
  const friction = Math.max(0, Math.min(100, Math.round(options.friction ?? 0)));
  const tier6Unlocked = friction > 0 && profile.frictionGatedMaxTier === 6;
  const rng = createRng(
    deriveSeed(seed, `act5_reward:${profileId}:${options.bossId ?? 'default'}:f${friction}`),
  );

  const weightedTiers: { tier: Tier; weight: number }[] = [];
  for (const [tierStr, weight] of Object.entries(profile.baseTierWeights)) {
    if (weight && weight > 0) {
      weightedTiers.push({ tier: Number(tierStr) as Tier, weight });
    }
  }
  if (tier6Unlocked && profile.frictionTier6WeightBonus > 0) {
    weightedTiers.push({
      tier: 6,
      weight: Math.round(profile.frictionTier6WeightBonus * (0.6 + (friction / 100) * 0.8)),
    });
  }

  const pickTier = (): Tier => rng.weighted(weightedTiers, (entry) => entry.weight).tier;
  const pickRelicForTier = (tier: Tier): Act5ParadoxRelicMeta | null => {
    const eligible = ACT5_RELIC_CATALOG.filter(
      (relic) =>
        relic.tier === tier &&
        relic.minFriction <= friction &&
        (profile.relicPoolIds.length === 0 || profile.relicPoolIds.includes(relic.id)),
    );
    if (options.bossId) {
      const bossSpecific = eligible.filter((relic) => relic.sourceBossId === options.bossId);
      if (bossSpecific.length > 0) return rng.pick(bossSpecific);
    }
    if (eligible.length > 0) return rng.pick(eligible);
    const anyTierMatch = ACT5_RELIC_CATALOG.filter(
      (relic) => relic.tier === tier && relic.minFriction <= friction,
    );
    return anyTierMatch.length > 0 ? rng.pick(anyTierMatch) : null;
  };

  const awarded = new Set<string>();
  const toItemMeta = (tier: Tier): Act5RolledItemMeta => {
    let relic = pickRelicForTier(tier);
    // Keep the same tier count and RNG draws, but spend repeat finale rolls on generic gear.
    if (profileId === 'act5_finale_boss' && relic) {
      if (awarded.has(relic.id)) {
        relic =
          ACT5_RELIC_CATALOG.find(
            (other) =>
              other.sourceBossId === ACT5_FINALE_BOSS_ID &&
              other.tier === tier &&
              other.minFriction <= friction &&
              !awarded.has(other.id),
          ) ?? null;
      }
      if (relic) awarded.add(relic.id);
    }
    return {
      tier,
      relicId: relic ? relic.id : null,
      paradox: tier === 6,
      paradoxAffixId: tier === 6 ? (relic?.paradoxAffixId ?? 'paradox_crit_overload') : null,
    };
  };

  const items: Act5RolledItemMeta[] = [];
  const guaranteedT6 = tier6Unlocked ? profile.guaranteedTier6CountWhenFriction : 0;
  for (let i = 0; i < guaranteedT6; i++) {
    items.push(toItemMeta(6));
  }

  const guaranteedT5 = Math.max(0, profile.guaranteedTier5Count);
  for (let i = 0; i < guaranteedT5; i++) {
    items.push(toItemMeta(5));
  }

  const remainingGuaranteed = Math.max(0, profile.guaranteedItemCount - items.length);
  for (let i = 0; i < remainingGuaranteed; i++) {
    items.push(toItemMeta(pickTier()));
  }

  if (rng.chance(profile.bonusItemChance)) {
    items.push(toItemMeta(pickTier()));
  }

  const catalysts = profile.grantsCatalysts
    ? ACT5_STAT_CATALYST_CATALOG.filter((c) => c.minFriction <= friction)
    : [];

  const scrip = rng.int(profile.scripMin, profile.scripMax);
  const tape = rng.int(profile.tapeMin, profile.tapeMax);
  const redactions = rng.int(profile.redactionMin, profile.redactionMax);

  return {
    profileId,
    seed,
    friction,
    tier6Unlocked,
    paradoxGateReason: profile.frictionGatedMaxTier === 6 && !tier6Unlocked ? 'friction_required' : null,
    items,
    catalysts,
    scrip,
    tape,
    redactions,
    triggersEndingTransition: profileId === 'act5_finale_boss',
  };
}

/** Resolves the Wet Room Finale Capstone Boss victory payout once the 300-step singularity completes. */
export function resolveAct5FinaleVictoryPayout(seed: number, friction = 0): Act5RolledRewardMetadata {
  return rollAct5RewardDrop('act5_finale_boss', seed, {
    bossId: ACT5_FINALE_BOSS_ID,
    friction,
  });
}
