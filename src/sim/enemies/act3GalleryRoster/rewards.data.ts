/** Act III relics and drop profiles. */

import type { Tier } from '../../items';
import type { Act3CapstoneBossId, Act3RewardProfileId, Act3ZoneBossId } from './ids';

export interface Act3RelicMeta {
  readonly id: string;
  readonly name: string;
  readonly slot: 'weapon' | 'chest' | 'head' | 'lanyard';
  readonly tier: 4 | 5;
  readonly sourceBossId: Act3ZoneBossId | Act3CapstoneBossId;
  readonly summary: string;
}

export const ACT3_RELIC_CATALOG: readonly Act3RelicMeta[] = [
  {
    id: 'uv_choreographer_prism',
    name: 'Ultraviolet Stage Prism',
    slot: 'lanyard',
    tier: 4,
    sourceBossId: 'ultraviolet_choreographer',
    summary: 'Splits critical pulse ticks into refracted UV echoes across nearby targets.',
  },
  {
    id: 'triptych_monolith_plate',
    name: 'Three-Panel Barrier Plate',
    slot: 'chest',
    tier: 4,
    sourceBossId: 'three_panel_warden',
    summary: 'Projects a polarized front shield plane that absorbs initial burst damage.',
  },
  {
    id: 'ruby_chevron_optics',
    name: 'Ruby Chevron Refractive Visor',
    slot: 'head',
    tier: 4,
    sourceBossId: 'ruby_chevron_prime',
    summary: 'Highlights split-beam convergence lines and amplifies shock buildup.',
  },
  {
    id: 'chrome_dreadnought_splitter',
    name: 'Chrome Dreadnought Splitter',
    slot: 'weapon',
    tier: 5,
    sourceBossId: 'chrome_dreadnought',
    summary: "Director's Cut optic pole-cannon firing three converging refractive beams.",
  },
] as const;

export interface Act3RewardDropProfile {
  readonly id: Act3RewardProfileId;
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

export const ACT3_REWARD_DROP_BOUNDS = {
  minTier: 3 as Tier,
  maxTier: 5 as Tier,
  maxGuaranteedItems: 5,
  maxScrip: 750,
  maxTape: 60,
} as const;

export const ACT3_REWARD_PROFILES: Readonly<Record<Act3RewardProfileId, Act3RewardDropProfile>> = {
  act3_common: {
    id: 'act3_common',
    minItemTier: 3,
    maxItemTier: 4,
    guaranteedItemCount: 0,
    bonusItemChance: 0.34,
    guaranteedTier5Count: 0,
    tierWeights: { 3: 65, 4: 35 },
    scripMin: 20,
    scripMax: 44,
    tapeMin: 2,
    tapeMax: 5,
    redactionChance: 0.06,
    relicPoolIds: [],
  },
  act3_elite: {
    id: 'act3_elite',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 1,
    bonusItemChance: 0.5,
    guaranteedTier5Count: 0,
    tierWeights: { 4: 80, 5: 20 },
    scripMin: 68,
    scripMax: 128,
    tapeMin: 6,
    tapeMax: 14,
    redactionChance: 0.24,
    relicPoolIds: ['uv_choreographer_prism', 'triptych_monolith_plate', 'ruby_chevron_optics'],
  },
  act3_zone_boss: {
    id: 'act3_zone_boss',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 2,
    bonusItemChance: 0.72,
    guaranteedTier5Count: 0,
    tierWeights: { 4: 65, 5: 35 },
    scripMin: 175,
    scripMax: 290,
    tapeMin: 15,
    tapeMax: 28,
    redactionChance: 0.5,
    relicPoolIds: ['uv_choreographer_prism', 'triptych_monolith_plate', 'ruby_chevron_optics'],
  },
  act3_capstone_boss: {
    id: 'act3_capstone_boss',
    minItemTier: 4,
    maxItemTier: 5,
    guaranteedItemCount: 3,
    bonusItemChance: 1.0,
    guaranteedTier5Count: 1,
    tierWeights: { 4: 40, 5: 60 },
    scripMin: 340,
    scripMax: 560,
    tapeMin: 26,
    tapeMax: 46,
    redactionChance: 0.85,
    relicPoolIds: [
      'chrome_dreadnought_splitter',
      'uv_choreographer_prism',
      'triptych_monolith_plate',
      'ruby_chevron_optics',
    ],
  },
};
