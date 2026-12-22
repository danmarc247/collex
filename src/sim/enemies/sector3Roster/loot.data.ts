/** Sector III: reward profile and boss relic per Zone. */

import { maxEligibleTierForLevel, type Tier } from '../../items';
import type { EnemyAffixCategory } from '../../systems/enemyAffixes';
import { ACT3_RELIC_CATALOG, type Act3RewardProfileId } from '../act3GalleryRoster';
import type { Sector3ZoneId } from './zones.data';

export interface Sector3ZoneLootMapping {
  readonly zoneId: Sector3ZoneId;
  readonly canonicalZoneLevel: 13 | 15 | 17;
  readonly canonicalBossLevel: 16 | 18 | 20;
  readonly maxEligibleTierAtZoneEntry: Tier;
  readonly maxEligibleTierAtBossSpawn: Tier;
  readonly bossSignatureRelicId: string;
  readonly capstoneRelicId: string;
  readonly rewardProfileByCategory: Readonly<Record<EnemyAffixCategory, Act3RewardProfileId>>;
}

const CAPSTONE_RELIC_ID =
  ACT3_RELIC_CATALOG.find((r) => r.sourceBossId === 'chrome_dreadnought')?.id ??
  'chrome_dreadnought_splitter';

export const SECTOR3_LOOT_MAPPINGS: Readonly<Record<Sector3ZoneId, Sector3ZoneLootMapping>> = {
  bloom_gallery: {
    zoneId: 'bloom_gallery',
    canonicalZoneLevel: 13,
    canonicalBossLevel: 16,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(13),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(16),
    bossSignatureRelicId: 'uv_choreographer_prism',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act3_common',
      rare: 'act3_elite',
      boss: 'act3_zone_boss',
    },
  },
  triptych_monolith: {
    zoneId: 'triptych_monolith',
    canonicalZoneLevel: 15,
    canonicalBossLevel: 18,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(15),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(18),
    bossSignatureRelicId: 'triptych_monolith_plate',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act3_common',
      rare: 'act3_elite',
      boss: 'act3_zone_boss',
    },
  },
  polarized_prism: {
    zoneId: 'polarized_prism',
    canonicalZoneLevel: 17,
    canonicalBossLevel: 20,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(17),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(20),
    bossSignatureRelicId: 'ruby_chevron_optics',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act3_common',
      rare: 'act3_elite',
      boss: 'act3_zone_boss',
    },
  },
};
