import type { Rng } from '../core';
import { computeDynamicRarityDistribution } from './dynamicRarityScaling';
import { TIERS } from './tuning';
import type { Tier } from './types';

export interface TierContext {
  /** The character's level, never the enemy's. */
  level: number;
  elite: boolean;
  campaignEliteSource?: 'campaign_elite' | 'foundry_elite';
  friction: number;
  boss?: boolean;
}

/** Tier weights for a drop context, enforcing character-level unlock gates. */
export function tierWeights(ctx: TierContext): Record<Tier, number> {
  return computeDynamicRarityDistribution({
    characterLevel: ctx.level,
    campaignKill: ctx.campaignEliteSource !== undefined,
    source: ctx.boss ? 'boss' : ctx.elite ? (ctx.campaignEliteSource ?? 'elite') : 'mob',
    friction: ctx.friction,
  });
}

export function rollTier(rng: Rng, ctx: TierContext): Tier {
  const w = tierWeights(ctx);
  const candidates = TIERS.filter((t) => w[t] > 0);
  return rng.weighted(candidates, (t) => w[t]);
}
