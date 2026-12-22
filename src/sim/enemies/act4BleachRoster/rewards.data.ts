/** Act IV relics and drop profiles. */

import type { Tier } from '../../items';
import type { Act4CapstoneBossId, Act4RewardProfileId, Act4ZoneBossId } from './ids';

export interface Act4RelicMeta {
  readonly id: string;
  readonly name: string;
  readonly slot: 'weapon' | 'chest' | 'gloves' | 'lanyard';
  readonly tier: 5;
  readonly sourceBossId: Act4ZoneBossId | Act4CapstoneBossId;
  readonly summary: string;
}

export const ACT4_RELIC_CATALOG: readonly Act4RelicMeta[] = [
  {
    id: 'alabaster_coral_aperture',
    name: 'Alabaster Coral Aperture',
    slot: 'lanyard',
    tier: 5,
    sourceBossId: 'alabaster_coral',
    summary: 'Converts excess Compliance buildup into bleached overexposure shockwaves.',
  },
  {
    id: 'compass_vector_drafting_rig',
    name: 'Compass Vector Drafting Rig',
    slot: 'gloves',
    tier: 5,
    sourceBossId: 'compass_vector',
    summary: 'Projects predictive intercept markers and accelerates ranged volley cadence.',
  },
  {
    id: 'gold_veined_cryo_plate',
    name: 'Gold-Veined Cryo Plate',
    slot: 'chest',
    tier: 5,
    sourceBossId: 'gold_veined_titan',
    summary: 'Surrounds the rig with a regenerating cryo-lock barrier that chills attackers.',
  },
  {
    id: 'ink_colossus_overexposure_cannon',
    name: 'Ink Colossus Overexposure Cannon',
    slot: 'weapon',
    tier: 5,
    sourceBossId: 'ink_colossus',
    summary: "Director's Cut high-voltage rail-cannon firing sweeping bleached-ink arcs.",
  },
] as const;

export interface Act4RewardDropProfile {
  readonly id: Act4RewardProfileId;
  readonly minItemTier: Tier;
  readonly maxItemTier: Tier;
  readonly guaranteedItemCount: number;
  readonly bonusItemChance: number;
  readonly guaranteedTier5Count: number;
  readonly tierWeights: Readonly<Partial<Record<Tier, number>>>;
  readonly scripMin: number;
  readonly scripMax: number;
  readonly tapeMin: number;
  readonly tapeMax: number;
  readonly redactionChance: number;
  readonly relicPoolIds: readonly string[];
}

export const ACT4_REWARD_DROP_BOUNDS = {
  minTier: 4 as Tier,
  maxTier: 5 as Tier,
  maxGuaranteedItems: 5,
  maxScrip: 1100,
  maxTape: 90,
} as const;

export const ACT4_REWARD_PROFILES: Readonly<Record<Act4RewardProfileId, Act4RewardDropProfile>> = {
  act4_common: {
    id: 'act4_common',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 0,
    bonusItemChance: 0.38,
    guaranteedTier5Count: 0,
    tierWeights: { 4: 75, 5: 25 },
    scripMin: 32,
    scripMax: 68,
    tapeMin: 3,
    tapeMax: 8,
    redactionChance: 0.1,
    relicPoolIds: [],
  },
  act4_elite: {
    id: 'act4_elite',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 1,
    bonusItemChance: 0.56,
    guaranteedTier5Count: 0,
    tierWeights: { 4: 55, 5: 45 },
    scripMin: 110,
    scripMax: 195,
    tapeMin: 9,
    tapeMax: 19,
    redactionChance: 0.34,
    relicPoolIds: ['alabaster_coral_aperture', 'compass_vector_drafting_rig', 'gold_veined_cryo_plate'],
  },
  act4_zone_boss: {
    id: 'act4_zone_boss',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 2,
    bonusItemChance: 0.8,
    guaranteedTier5Count: 1,
    tierWeights: { 4: 35, 5: 65 },
    scripMin: 260,
    scripMax: 420,
    tapeMin: 22,
    tapeMax: 38,
    redactionChance: 0.65,
    relicPoolIds: ['alabaster_coral_aperture', 'compass_vector_drafting_rig', 'gold_veined_cryo_plate'],
  },
  act4_capstone_boss: {
    id: 'act4_capstone_boss',
    minItemTier: 5,
    maxItemTier: 5,
    guaranteedItemCount: 3,
    bonusItemChance: 1.0,
    guaranteedTier5Count: 3,
    tierWeights: { 5: 100 },
    scripMin: 520,
    scripMax: 860,
    tapeMin: 38,
    tapeMax: 68,
    redactionChance: 0.95,
    relicPoolIds: [
      'ink_colossus_overexposure_cannon',
      'alabaster_coral_aperture',
      'compass_vector_drafting_rig',
      'gold_veined_cryo_plate',
    ],
  },
};
