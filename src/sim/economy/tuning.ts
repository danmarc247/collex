import type { Tier } from '../items';

/** All economy tuning in one place. */

/** Merchant buy price is the sell value times this. */
export const BUY_MARKUP = 2.5;
export const MERCHANT_COUNT: [number, number] = [6, 8];
export const GAFFER_COUNT: [number, number] = [3, 4];
export const SUPERVISOR_COUNT: [number, number] = [3, 4];
/** Merchant tiers 1 to 3 by weight. */
export const MERCHANT_TIER_WEIGHT: Record<1 | 2 | 3, number> = { 1: 50, 2: 35, 3: 15 };
export const GAFFER_TIER: Tier = 3;
export const SUPERVISOR_TIER: Tier = 3;
/** After a death the merchant picks armour kinds this much more often. */
export const DEATH_ARMOR_BIAS = 4;
/** After a death armour pieces are stocked pre-calibrated: min(deaths, this). */
export const DEATH_MAX_CALIBRATION = 5;
export const REDACTION_PRICE_BASE = 2;
export const REDACTION_PRICE_PER_3_LEVELS = 1;
/** The Redaction price rises every this many levels. */
export const REDACTION_PRICE_STEP = 3;

export const STIM_PRICE_BASE = 25;
export const STIM_PRICE_GROWTH = 0.1;
export const GAMBLE_PRICE_BASE = 60;
export const GAMBLE_PRICE_GROWTH = 0.15;
/** A restock ordered at Outpost II costs this at restock level 1 and rises like the gamble price. */
export const RESTOCK_PRICE_BASE = 120;
/** Gamble tier weights for tiers 2 to 5; tier 6 is friction * TIER6_PER_FRICTION. */
export const GAMBLE_TIER_WEIGHT: Record<2 | 3 | 4 | 5, number> = { 2: 52, 3: 30, 4: 12, 5: 4 };
export const GAMBLE_BRICK_CHANCE = 0.05;

export const CALIBRATE_BASE = 2;
/** Calibration cost: (CALIBRATE_BASE + CALIBRATE_PER_LEVEL * level) * (1 + CALIBRATE_STEP * calibration). */
export const CALIBRATE_PER_LEVEL = 1;
export const CALIBRATE_STEP = 0.35;
export const REROLL_BASE = 12;
export const REROLL_PER_LEVEL = 4;
export const REROLL_TIER_MULT: Record<Tier, number> = { 1: 1, 2: 1.3, 3: 1.8, 4: 2.5, 5: 3.5, 6: 5 };
