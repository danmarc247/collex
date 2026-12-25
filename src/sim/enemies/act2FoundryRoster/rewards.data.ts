/** Sector II Tier 4 relics, their aliases and drop profiles. */

import type { Tier } from '../../items';
import type { Act2CapstoneBossId, Act2RewardProfileId, Act2ZoneBossId } from './constants';

export interface Act2Tier4RelicMeta {
  readonly id: string;
  readonly name: string;
  readonly slot: 'weapon' | 'chest' | 'head' | 'lanyard';
  readonly tier: 4;
  readonly sourceBossId: Act2ZoneBossId | Act2CapstoneBossId;
  /** Shown on the item. The effect line is added by the item itself, so this promises nothing. */
  readonly flavor: string;
}

export const ACT2_TIER4_RELIC_CATALOG: readonly Act2Tier4RelicMeta[] = [
  {
    id: 'sodium_arbiter_visor',
    name: 'Arbiter Sodium Visor',
    slot: 'head',
    tier: 4,
    sourceBossId: 'monolith_arbiter',
    flavor: 'The lenses still hold the last verdict of the Arbiter. It was about you.',
  },
  {
    id: 'copper_ferro_carapace',
    name: 'Copper-Oxide Ferro Carapace',
    slot: 'chest',
    tier: 4,
    sourceBossId: 'copper_oxide_king',
    flavor: 'Cast in one pour from the forge floor. The dent in the front was there before the fight.',
  },
  {
    id: 'amber_crucible_lanyard',
    name: 'Crucible Calibration Lanyard',
    slot: 'lanyard',
    tier: 4,
    sourceBossId: 'amber_hydra',
    flavor: 'Stamped "calibrated" by a machine that was never switched on.',
  },
  {
    id: 'cobalt_leviathan_polearm',
    name: 'Leviathan Cobalt Polearm',
    slot: 'weapon',
    tier: 4,
    sourceBossId: 'cobalt_leviathan',
    flavor: 'Rated for a crew of four. You carry it alone, and nobody has asked why.',
  },
] as const;

export const ACT2_RELIC_ALIASES: Readonly<Record<string, string>> = {
  sodium_arbiter_visor: 'sodium_arbiter_visor',
  copper_ferro_carapace: 'copper_ferro_carapace',
  ferro_core_capacitor: 'copper_ferro_carapace',
  amber_crucible_lanyard: 'amber_crucible_lanyard',
  amber_manifold_lens: 'amber_crucible_lanyard',
  cobalt_leviathan_polearm: 'cobalt_leviathan_polearm',
};

export interface Act2RewardDropProfile {
  readonly id: Act2RewardProfileId;
  readonly minItemTier: Tier;
  readonly maxItemTier: Tier;
  readonly guaranteedItemCount: number;
  readonly bonusItemChance: number;
  readonly guaranteedTier4Count: number;
  readonly tierWeights: Readonly<Partial<Record<Tier, number>>>;
  readonly scripMin: number;
  readonly scripMax: number;
  readonly tapeMin: number;
  readonly tapeMax: number;
  readonly redactionChance: number;
  readonly relicPoolIds: readonly string[];
}

export const ACT2_REWARD_DROP_BOUNDS = {
  minTier: 2 as Tier,
  maxTier: 4 as Tier,
  maxGuaranteedItems: 4,
  maxScrip: 500,
  maxTape: 40,
} as const;

export const ACT2_REWARD_PROFILES: Readonly<Record<Act2RewardProfileId, Act2RewardDropProfile>> = {
  act2_common: {
    id: 'act2_common',
    minItemTier: 2,
    maxItemTier: 3,
    guaranteedItemCount: 0,
    bonusItemChance: 0.28,
    guaranteedTier4Count: 0,
    tierWeights: { 2: 65, 3: 35 },
    scripMin: 12,
    scripMax: 28,
    tapeMin: 1,
    tapeMax: 3,
    redactionChance: 0.04,
    relicPoolIds: [],
  },
  act2_elite: {
    id: 'act2_elite',
    minItemTier: 3,
    maxItemTier: 4,
    guaranteedItemCount: 1,
    bonusItemChance: 0.45,
    guaranteedTier4Count: 0,
    tierWeights: { 3: 82, 4: 18 },
    scripMin: 42,
    scripMax: 84,
    tapeMin: 4,
    tapeMax: 9,
    redactionChance: 0.18,
    relicPoolIds: ['sodium_arbiter_visor', 'copper_ferro_carapace', 'amber_crucible_lanyard'],
  },
  act2_zone_boss: {
    id: 'act2_zone_boss',
    minItemTier: 3,
    maxItemTier: 4,
    guaranteedItemCount: 2,
    bonusItemChance: 0.65,
    guaranteedTier4Count: 0,
    tierWeights: { 3: 55, 4: 45 },
    scripMin: 110,
    scripMax: 185,
    tapeMin: 10,
    tapeMax: 18,
    redactionChance: 0.4,
    relicPoolIds: ['sodium_arbiter_visor', 'copper_ferro_carapace', 'amber_crucible_lanyard'],
  },
  act2_capstone_boss: {
    id: 'act2_capstone_boss',
    minItemTier: 3,
    maxItemTier: 4,
    guaranteedItemCount: 3,
    bonusItemChance: 1.0,
    guaranteedTier4Count: 1,
    tierWeights: { 3: 30, 4: 70 },
    scripMin: 220,
    scripMax: 360,
    tapeMin: 18,
    tapeMax: 32,
    redactionChance: 0.75,
    relicPoolIds: [
      'cobalt_leviathan_polearm',
      'sodium_arbiter_visor',
      'copper_ferro_carapace',
      'amber_crucible_lanyard',
    ],
  },
};
