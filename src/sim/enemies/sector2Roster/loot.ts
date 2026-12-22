/** Sector II: loot roll, deterministic per seed. */

import { maxEligibleTierForLevel, rollDynamicRarity, type Tier } from '../../items';
import { createRng, deriveSeed } from '../../rng';
import type { EnemyAffixCategory } from '../../systems/enemyAffixes';
import { ACT2_REWARD_PROFILES, type Act2RewardProfileId } from '../act2FoundryRoster';
import { SECTOR2_LOOT_MAPPINGS } from './loot.data';
import type { Sector2ZoneId } from './zones.data';

export interface RollSector2LootInput {
  readonly seed: number;
  readonly zoneId: Sector2ZoneId;
  readonly category: EnemyAffixCategory;
  readonly unitLevel: number;
  readonly floorIndex?: number;
  readonly friction?: number;
}

export interface Sector2LootItemDrop {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Sector2LootOutcome {
  readonly zoneId: Sector2ZoneId;
  readonly category: EnemyAffixCategory;
  readonly rewardProfileId: Act2RewardProfileId;
  readonly maxEligibleTier: Tier;
  readonly items: readonly Sector2LootItemDrop[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/**
 * Deterministically rolls Sector 2 Foundry loot metadata respecting canonical rarity unlock
 * levels (Tier 3 Rare unlocked at Lv 6, Tier 4 Epic unlocked at Lv 12) and Zone Boss signature hardware.
 */
export function rollSector2ZoneLoot(input: RollSector2LootInput): Sector2LootOutcome {
  const mapping = SECTOR2_LOOT_MAPPINGS[input.zoneId];
  const rewardProfileId = mapping.rewardProfileByCategory[input.category];
  const profile = ACT2_REWARD_PROFILES[rewardProfileId];
  const rng = createRng(
    deriveSeed(input.seed, `s2_loot:${input.zoneId}:${input.category}:${input.unitLevel}`),
  );
  const maxEligibleTier = maxEligibleTierForLevel(input.unitLevel);

  const dynamicSource = input.category === 'boss' ? 'boss' : input.category === 'rare' ? 'elite' : 'mob';

  const rollCappedTier = (minFloorTier: Tier): Tier => {
    const rolled = rollDynamicRarity(rng, {
      characterLevel: input.unitLevel,
      source: dynamicSource,
      floorIndex: input.floorIndex ?? 1,
      friction: input.friction ?? 0,
    });
    const clamped = Math.min(maxEligibleTier, Math.max(minFloorTier, rolled)) as Tier;
    return Math.min(maxEligibleTier, clamped) as Tier;
  };

  const items: Sector2LootItemDrop[] = [];
  const minFloorTier: Tier = input.category === 'boss' ? (Math.min(3, maxEligibleTier) as Tier) : 1;

  for (let i = 0; i < profile.guaranteedItemCount; i++) {
    const tier = rollCappedTier(minFloorTier);
    const relicId =
      input.category === 'boss' && i === 0 && maxEligibleTier >= 4 ? mapping.bossSignatureRelicId : null;
    items.push({ tier, relicId });
  }

  if (rng.chance(profile.bonusItemChance)) {
    const tier = rollCappedTier(minFloorTier);
    const relicId =
      input.category === 'boss' && tier >= 4 && !items.some((it) => it.relicId !== null)
        ? mapping.bossSignatureRelicId
        : null;
    items.push({ tier, relicId });
  }

  const scrip = rng.int(profile.scripMin, profile.scripMax);
  const tape = rng.int(profile.tapeMin, profile.tapeMax);
  const redactions = rng.chance(profile.redactionChance) ? 1 : 0;

  return {
    zoneId: input.zoneId,
    category: input.category,
    rewardProfileId,
    maxEligibleTier,
    items,
    scrip,
    tape,
    redactions,
  };
}
