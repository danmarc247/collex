/** Sector II: reward profile and boss relic per Zone. */

import { maxEligibleTierForLevel, type Tier } from '../../items';
import type { EnemyAffixCategory } from '../../systems/enemyAffixes';
import { ACT2_TIER4_RELIC_CATALOG, type Act2RewardProfileId } from '../act2FoundryRoster';
import type { Sector2ZoneId } from './zones.data';

export interface Sector2ZoneLootMapping {
  readonly zoneId: Sector2ZoneId;
  readonly canonicalZoneLevel: 7 | 9 | 11;
  readonly canonicalBossLevel: 10 | 12 | 14;
  readonly maxEligibleTierAtZoneEntry: Tier;
  readonly maxEligibleTierAtBossSpawn: Tier;
  readonly bossSignatureRelicId: string;
  readonly capstoneRelicId: string;
  readonly rewardProfileByCategory: Readonly<Record<EnemyAffixCategory, Act2RewardProfileId>>;
}

const CAPSTONE_RELIC_ID =
  ACT2_TIER4_RELIC_CATALOG.find((r) => r.sourceBossId === 'cobalt_leviathan')?.id ??
  'cobalt_leviathan_polearm';

export const SECTOR2_LOOT_MAPPINGS: Readonly<Record<Sector2ZoneId, Sector2ZoneLootMapping>> = {
  sodium_lightbox: {
    zoneId: 'sodium_lightbox',
    canonicalZoneLevel: 7,
    canonicalBossLevel: 10,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(7),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(10),
    bossSignatureRelicId: 'sodium_arbiter_visor',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act2_common',
      rare: 'act2_elite',
      boss: 'act2_zone_boss',
    },
  },
  ferrofluid_forge: {
    zoneId: 'ferrofluid_forge',
    canonicalZoneLevel: 9,
    canonicalBossLevel: 12,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(9),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(12),
    bossSignatureRelicId: 'copper_ferro_carapace',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act2_common',
      rare: 'act2_elite',
      boss: 'act2_zone_boss',
    },
  },
  amber_dew: {
    zoneId: 'amber_dew',
    canonicalZoneLevel: 11,
    canonicalBossLevel: 14,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(11),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(14),
    bossSignatureRelicId: 'amber_crucible_lanyard',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act2_common',
      rare: 'act2_elite',
      boss: 'act2_zone_boss',
    },
  },
};
