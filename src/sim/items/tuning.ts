import { linear } from '../curves';
import type { StatKey, Tier } from './types';

/** All item and loot tuning in one place. */

export const TIER_NAMES: Record<Tier, string> = {
  1: 'Common',
  2: 'Uncommon',
  3: 'Rare',
  4: 'Epic',
  5: 'Legendary',
  6: 'Artifact',
};

export const TIER_COLORS: Record<Tier, number> = {
  1: 0xe8e8e8, // White
  2: 0x36d96a, // Green
  3: 0x3b8cff, // Blue
  4: 0xb455ff, // Purple
  5: 0xff8a1f, // Orange
  6: 0xff2442, // Red (extremely rare Artifact)
};

export const TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6];

export const MAX_CALIBRATION = 15;
/** Calibration adds this fraction per level to damage, armor and retention base stats. */
export const CALIBRATION_BONUS = 0.06;
export const CALIBRATED_STATS: readonly StatKey[] = ['damage', 'armor', 'retention'];

/** Growth per item level for base stats (damage, armor, retention). Items stay fixed at drop level. */
export const BASE_GROWTH = 0.18;
/** Growth per item level for scrip-denominated numbers. */
export const VALUE_GROWTH = 0.2;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 99;

export function clampLevel(level: number): number {
  return Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.floor(level)));
}

export function levelScale(level: number, growth: number = BASE_GROWTH): number {
  return linear(1, growth, clampLevel(level) - 1);
}

/** Multiplier on level-scaled base stats (damage, armor, retention) by tier. */
export const TIER_STAT_MULT: Record<Tier, number> = {
  1: 1.0,
  2: 1.14,
  3: 1.32,
  4: 1.56,
  5: 1.88,
  6: 2.35,
};

/** Stats that scale with item level and tier. Others are fixed per base. */
export const LEVEL_SCALED_STATS: readonly StatKey[] = ['damage', 'armor', 'retention'];

/** Scrip value of a plain level 1 item by tier. */
export const TIER_VALUE: Record<Tier, number> = { 1: 8, 2: 20, 3: 60, 4: 220, 5: 600, 6: 1500 };
export const VALUE_PER_AFFIX = 0.12;
export const VALUE_PER_CALIBRATION = 0.1;
export const GEM_VALUE_FACTOR = 0.7;

/** Alloy & Bolts from scrapping outdated gear, per tier. */
export const TIER_SCRAP: Record<Tier, number> = { 1: 2, 2: 4, 3: 8, 4: 15, 5: 28, 6: 50 };
export const SCRAP_PER_LEVEL = 0.75;
/** Tier 1 weight floor as a share of its level 1 weight. */
export const TIER1_LEVEL_FLOOR = 0.3;
/** Redaction drop stacks: 1 plus 1 per this much Friction. */
export const REDACTION_PER_STEP = 1;

/** Affix counts per tier: [min, max]. */
export const AFFIX_COUNT: Record<Tier, [number, number]> = {
  1: [0, 0],
  2: [1, 2],
  3: [3, 4],
  4: [3, 4],
  5: [4, 5],
  6: [5, 6],
};
export const PARADOX_COUNT: [number, number] = [1, 2];
/** Paradox affix values are the normal maximum times a factor in this range. */
export const PARADOX_FACTOR: [number, number] = [2, 3.5];

/** Which gear kind a random item is, by weight. */
export const KIND_WEIGHTS = [
  ['weapon', 30],
  ['head', 14],
  ['chest', 16],
  ['gloves', 12],
  ['boots', 14],
  ['lanyard', 14],
] as const;

/** Chance weight of the exotic Prop-Tool class when exotics are allowed. */
export const EXOTIC_WEIGHT = 0.5;

/* ---------- tier rolls ---------- */

export const TIER_BASE_WEIGHT: Record<Tier, number> = { 1: 58, 2: 28, 3: 10.5, 4: 2.8, 5: 0.65, 6: 0 };
export const TIER_ELITE_MULT: Record<Tier, number> = { 1: 0.4, 2: 1, 3: 2, 4: 3, 5: 4, 6: 2 };
export const TIER_BOSS_MULT: Record<Tier, number> = { 1: 0, 2: 0.5, 3: 3, 4: 8, 5: 10, 6: 3 };
/** Tier 1 weight loses this fraction per level, down to a floor of 30 %. */
export const TIER1_LEVEL_DECAY = 0.02;
/** Extremely rare Tier 6 (Artifact) weight per point of Entropy. Zero Entropy means zero weight. */
export const TIER6_PER_FRICTION = 0.015;

/* ---------- drops ---------- */

export interface DropTableEntry {
  scrip: [number, number];
  item: number;
  stim: number;
  tape: number;
  /** Item tier rolls; the best one is kept. */
  tierRolls: number;
}

import type { EnemyKind } from '../level/schema';

export const DROP_TABLE: Record<EnemyKind, DropTableEntry> = {
  standin: { scrip: [2, 5], item: 0.08, stim: 0.03, tape: 0.05, tierRolls: 1 },
  drone: { scrip: [3, 7], item: 0.12, stim: 0.04, tape: 0.12, tierRolls: 1 },
  enforcer: { scrip: [5, 10], item: 0.2, stim: 0.06, tape: 0.1, tierRolls: 1 },
  heretic: { scrip: [4, 9], item: 0.3, stim: 0.06, tape: 0.08, tierRolls: 2 },
  runner: { scrip: [2, 6], item: 0.1, stim: 0.05, tape: 0.06, tierRolls: 1 },
  understudy: { scrip: [6, 12], item: 0.25, stim: 0.08, tape: 0.1, tierRolls: 1 },
};
export const ELITE_SCRIP_MULT = 2.5;
export const ELITE_STIM_BONUS = 0.15;
export const ELITE_TAPE_BONUS = 0.3;
export const ELITE_TAPE_MULT = 2;
/** Item drop chance is multiplied by 1 + compliance / this. */
export const COMPLIANCE_LOOT_DIVISOR = 200;
export const TAPE_BASE = 1;
export const TAPE_PER_LEVEL = 0.5;
export const REDACTION_CHANCE = 0.25;
export const REDACTION_ELITE_MULT = 3;
export const REDACTION_FRICTION_STEP = 40;

/* ---------- starter ---------- */

export const STARTER_SCRIP = 40;
export const STARTER_STIMS = 2;
