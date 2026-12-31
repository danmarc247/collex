import type { Tier } from './types';

export type DynamicDropSource =
  'mob' | 'elite' | 'campaign_elite' | 'foundry_elite' | 'boss' | 'rare_chest' | 'vendor';
export interface DynamicRarityTierMetadata {
  readonly tier: Tier;
  readonly label: string;
  readonly designation: string;
  readonly unlockLevel: number;
  readonly peakLevel: number;
  readonly startShare: number;
  readonly capShare: number;
  readonly logCurvature?: number;
  /** A second, straight rise from `capShare` at `peakLevel` to `share` at `level`. */
  readonly late?: { readonly level: number; readonly share: number };
}

export const DYNAMIC_RARITY_TIERS: Readonly<Record<Tier, DynamicRarityTierMetadata>> = {
  1: {
    tier: 1,
    label: 'Common',
    designation: 'Issue',
    unlockLevel: 1,
    peakLevel: 1,
    startShare: 1.0,
    capShare: 1.0,
  },
  2: {
    tier: 2,
    label: 'Uncommon',
    designation: 'Field-Modified',
    unlockLevel: 3,
    peakLevel: 22,
    startShare: 0.012,
    capShare: 0.34,
    logCurvature: 0.003,
    // Without it the items above Common stop rising in Sector V, where the rarer tiers are still small.
    late: { level: 27, share: 0.38 },
  },
  3: {
    tier: 3,
    label: 'Rare',
    designation: 'Contraband',
    unlockLevel: 6,
    peakLevel: 30,
    startShare: 0.01,
    capShare: 0.11,
    logCurvature: 0.25,
  },
  4: {
    tier: 4,
    label: 'Epic',
    designation: 'Experimental Prototype',
    unlockLevel: 12,
    peakLevel: 30,
    startShare: 0.004,
    capShare: 0.045,
    logCurvature: 0.22,
  },
  5: {
    tier: 5,
    label: 'Legendary',
    designation: 'Socketed Rig Frame',
    unlockLevel: 18,
    peakLevel: 30,
    startShare: 0.0015,
    capShare: 0.018,
    logCurvature: 0.2,
  },
  6: {
    tier: 6,
    label: 'Artifact',
    designation: 'Unredacted Paradox',
    unlockLevel: 25,
    peakLevel: 30,
    startShare: 0.0004,
    capShare: 0.0045,
    logCurvature: 0.18,
  },
};

export const DYNAMIC_SOURCE_MULTIPLIERS: Readonly<Record<DynamicDropSource, number>> = {
  mob: 1.0,
  elite: 1.6,
  // Guaranteed elite gear now accounts for most campaign drops. Preserve the zone rarity curve.
  campaign_elite: 1.04,
  // Foundry uses a single tier roll instead of the mixed roster with double-rolling heretics.
  foundry_elite: 1.25,
  boss: 2.8,
  rare_chest: 2.0,
  vendor: 0.85,
};

const NON_COMMON_TIERS: readonly Tier[] = [2, 3, 4, 5, 6];
const NON_COMMON_SHARE_CAP = 0.85;
const FLOOR_BONUS_PER_INDEX = 0.1;
const TIER6_FRICTION_BONUS_PER_POINT = 0.015;

export interface DynamicRarityOptions {
  campaignKill?: boolean;
  characterLevel: number;
  source?: DynamicDropSource;
  floorIndex?: number;
  friction?: number;
}

function normalizeCharacterLevel(level: number): number {
  if (!Number.isFinite(level) || level <= 1) return 1;
  return Math.floor(level);
}

function normalizeFloorIndex(floorIndex: number | undefined): number {
  if (floorIndex === undefined || !Number.isFinite(floorIndex) || floorIndex <= 1) return 1;
  return Math.floor(floorIndex);
}

function normalizeFriction(friction: number | undefined): number {
  if (friction === undefined || !Number.isFinite(friction) || friction <= 0) return 0;
  return friction;
}

/**
 * Returns the highest rarity tier unlocked at `characterLevel`.
 * - Lv 1-2: Tier 1 (Common)
 * - Lv 3-5: Tier 2 (Uncommon)
 * - Lv 6-11: Tier 3 (Rare)
 * - Lv 12-17: Tier 4 (Epic)
 * - Lv 18-24: Tier 5 (Legendary)
 * - Lv 25+: Tier 6 (Artifact)
 */
export function maxEligibleTierForLevel(characterLevel: number): Tier {
  const level = normalizeCharacterLevel(characterLevel);
  if (level >= DYNAMIC_RARITY_TIERS[6].unlockLevel) return 6;
  if (level >= DYNAMIC_RARITY_TIERS[5].unlockLevel) return 5;
  if (level >= DYNAMIC_RARITY_TIERS[4].unlockLevel) return 4;
  if (level >= DYNAMIC_RARITY_TIERS[3].unlockLevel) return 3;
  if (level >= DYNAMIC_RARITY_TIERS[2].unlockLevel) return 2;
  return 1;
}

/** `tier`, or the highest tier unlocked at `characterLevel` when that is lower. */
export function capTierForLevel(tier: Tier, characterLevel: number): Tier {
  return Math.min(tier, maxEligibleTierForLevel(characterLevel)) as Tier;
}

function computeBaseNonCommonShare(tier: Tier, level: number): number {
  if (tier === 1) return 1.0;
  const meta = DYNAMIC_RARITY_TIERS[tier];
  if (level < meta.unlockLevel) return 0;
  if (meta.late && level > meta.peakLevel) {
    const done = Math.min(1, (level - meta.peakLevel) / (meta.late.level - meta.peakLevel));
    return meta.capShare + (meta.late.share - meta.capShare) * done;
  }
  const curvature = meta.logCurvature ?? 0.25;
  const span = Math.max(1, meta.peakLevel - meta.unlockLevel);
  const denom = Math.log(1 + span * curvature);
  if (denom <= 0) return meta.capShare;
  const numer = Math.log(1 + (level - meta.unlockLevel) * curvature);
  const raw = meta.startShare + (meta.capShare - meta.startShare) * (numer / denom);
  // Ease the Uncommon rise as Epics unlock, then catch up before Legendary gear.
  // The maximum slope adjustment stays below the base gain per level.
  const ease = tier === 2 ? Math.max(0, 2 - Math.abs(level - 14)) * 0.014 : 0;
  return Math.max(0, Math.min(meta.capShare, raw - ease));
}

/**
 * Computes normalized rarity drop probabilities across Tiers 1..6 for the given character level and drop context.
 * Character levels 1-2 strictly yield 100% Common regardless of source, floor, or friction.
 */
export function computeDynamicRarityDistribution(options: DynamicRarityOptions): Record<Tier, number> {
  const level = normalizeCharacterLevel(options.characterLevel);
  if (level <= 2) {
    return { 1: 1, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  }

  const source = options.source ?? 'mob';
  const sourceMult = DYNAMIC_SOURCE_MULTIPLIERS[source];
  const floorIndex = normalizeFloorIndex(options.floorIndex);
  const floorBonus = 1 + Math.max(0, floorIndex - 1) * FLOOR_BONUS_PER_INDEX;
  const friction = normalizeFriction(options.friction);
  const tier6FrictionBonus = 1 + friction * TIER6_FRICTION_BONUS_PER_POINT;

  const shares: Record<Tier, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  let nonCommonSum = 0;

  for (const tier of NON_COMMON_TIERS) {
    let base = computeBaseNonCommonShare(tier, level);
    if (options.campaignKill && tier === 6 && base > 0) {
      // Reuse the level curve while keeping non-kill sources on their original shares.
      const { startShare, capShare } = DYNAMIC_RARITY_TIERS[6];
      base = 0.007 + (0.002 * (base - startShare)) / (capShare - startShare);
    }
    if (base <= 0) {
      shares[tier] = 0;
      continue;
    }
    const rank = !options.campaignKill ? 1 : source === 'boss' ? 7 : source.includes('elite') ? 2 : 1;
    const tierMult = tier === 6 ? tier6FrictionBonus * rank : 1;
    const scaled = base * sourceMult * floorBonus * tierMult;
    shares[tier] = scaled;
    nonCommonSum += scaled;
  }

  if (nonCommonSum > NON_COMMON_SHARE_CAP && nonCommonSum > 0) {
    const compression = NON_COMMON_SHARE_CAP / nonCommonSum;
    let adjustedSum = 0;
    for (const tier of NON_COMMON_TIERS) {
      shares[tier] *= compression;
      adjustedSum += shares[tier];
    }
    shares[1] = Math.max(0, 1 - adjustedSum);
  } else {
    shares[1] = Math.max(0, 1 - nonCommonSum);
  }

  return shares;
}
