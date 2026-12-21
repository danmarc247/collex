/** Sector III: loot roll, deterministic per seed. */

import { maxEligibleTierForLevel, rollDynamicRarity, type Tier } from '../../items';
import { createRng, deriveSeed } from '../../rng';
import type { EnemyAffixCategory } from '../../systems/enemyAffixes';
import { ACT3_REWARD_PROFILES, type Act3RewardProfileId } from '../act3GalleryRoster';
import { SECTOR3_LOOT_MAPPINGS } from './loot.data';
import type { Sector3ZoneId } from './zones.data';

export interface RollSector3LootInput {
  readonly seed: number;
  readonly zoneId: Sector3ZoneId;
  readonly category: EnemyAffixCategory;
  readonly unitLevel: number;
  readonly floorIndex?: number;
  readonly friction?: number;
}

export interface Sector3LootItemDrop {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Sector3LootOutcome {
  readonly zoneId: Sector3ZoneId;
  readonly category: EnemyAffixCategory;
  readonly isBoss: boolean;
  readonly rewardProfileId: Act3RewardProfileId;
  readonly maxEligibleTier: Tier;
  readonly items: readonly Sector3LootItemDrop[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/**
 * Deterministically rolls Sector 3 Gallery loot metadata respecting canonical rarity unlock
 * levels (Tier 4 Epic unlocked at Lv 12, Tier 5 Legendary unlocked at Lv 18) and Zone Boss
 * guaranteed `isBoss` loot profile + signature optical hardware.
 */
export function rollSector3ZoneLoot(input: RollSector3LootInput): Sector3LootOutcome {
  const mapping = SECTOR3_LOOT_MAPPINGS[input.zoneId];
  const isBoss = input.category === 'boss';
  const rewardProfileId = mapping.rewardProfileByCategory[input.category];
  const profile = ACT3_REWARD_PROFILES[rewardProfileId];
  const rng = createRng(
    deriveSeed(input.seed, `s3_loot:${input.zoneId}:${input.category}:${input.unitLevel}`),
  );
  const maxEligibleTier = maxEligibleTierForLevel(input.unitLevel);

  const dynamicSource = isBoss ? 'boss' : input.category === 'rare' ? 'elite' : 'mob';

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

  const items: Sector3LootItemDrop[] = [];
  const minFloorTier: Tier = isBoss ? (Math.min(4, maxEligibleTier) as Tier) : 1;

  for (let i = 0; i < profile.guaranteedItemCount; i++) {
    const tier = rollCappedTier(minFloorTier);
    const relicId = isBoss && i === 0 && maxEligibleTier >= 4 ? mapping.bossSignatureRelicId : null;
    items.push({ tier, relicId });
  }

  if (rng.chance(profile.bonusItemChance)) {
    const tier = rollCappedTier(minFloorTier);
    const relicId =
      isBoss && tier >= 4 && !items.some((it) => it.relicId !== null) ? mapping.bossSignatureRelicId : null;
    items.push({ tier, relicId });
  }

  const scrip = rng.int(profile.scripMin, profile.scripMax);
  const tape = rng.int(profile.tapeMin, profile.tapeMax);
  const redactions = rng.chance(profile.redactionChance) ? 1 : 0;

  return {
    zoneId: input.zoneId,
    category: input.category,
    isBoss,
    rewardProfileId,
    maxEligibleTier,
    items,
    scrip,
    tape,
    redactions,
  };
}
