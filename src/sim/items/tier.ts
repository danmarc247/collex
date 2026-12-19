import { linear } from '../curves';
import type { Rng } from '../rng';
import {
  clampLevel,
  TIER_BASE_WEIGHT,
  TIER_BOSS_MULT,
  TIER_ELITE_MULT,
  TIER1_LEVEL_DECAY,
  TIER1_LEVEL_FLOOR,
  TIER6_PER_FRICTION,
  TIERS,
} from './tuning';
import type { Tier } from './types';

export interface TierContext {
  level: number;
  elite: boolean;
  friction: number;
  boss?: boolean;
}

/** Tier weights for a drop context. Tier 6 has weight 0 at friction 0. */
export function tierWeights(ctx: TierContext): Record<Tier, number> {
  const level = clampLevel(ctx.level);
  const friction = Math.max(0, Math.min(100, ctx.friction));
  const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } as Record<Tier, number>;
  for (const t of TIERS) {
    let w = TIER_BASE_WEIGHT[t];
    if (t === 1) w *= linear(1, -TIER1_LEVEL_DECAY, level - 1, TIER1_LEVEL_FLOOR);
    if (t === 6) w = linear(0, TIER6_PER_FRICTION, friction);
    if (ctx.elite) w *= TIER_ELITE_MULT[t];
    if (ctx.boss) w *= TIER_BOSS_MULT[t];
    out[t] = w;
  }
  return out;
}

export function rollTier(rng: Rng, ctx: TierContext): Tier {
  const w = tierWeights(ctx);
  const candidates = TIERS.filter((t) => w[t] > 0);
  return rng.weighted(candidates, (t) => w[t]);
}
