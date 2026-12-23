import { describe, expect, test } from 'vitest';
import {
  computeDynamicRarityDistribution,
  DYNAMIC_RARITY_TIERS,
  type DynamicDropSource,
  maxEligibleTierForLevel,
} from '../../../src/sim/items/dynamicRarityScaling';
import { TIERS } from '../../../src/sim/items/tuning';
import type { Tier } from '../../../src/sim/items/types';

describe('DYNAMIC_RARITY_TIERS metadata', () => {
  test('exposes canonical 6-tier metadata with expected thresholds and multipliers', () => {
    expect(DYNAMIC_RARITY_TIERS[1]).toEqual({
      tier: 1,
      label: 'Common',
      designation: 'Issue',
      unlockLevel: 1,
      peakLevel: 1,
      startShare: 1.0,
      capShare: 1.0,
      statMultiplier: 1.0,
    });
    expect(DYNAMIC_RARITY_TIERS[2].unlockLevel).toBe(3);
    expect(DYNAMIC_RARITY_TIERS[2].label).toBe('Uncommon');
    expect(DYNAMIC_RARITY_TIERS[3].unlockLevel).toBe(6);
    expect(DYNAMIC_RARITY_TIERS[3].label).toBe('Rare');
    expect(DYNAMIC_RARITY_TIERS[4].unlockLevel).toBe(12);
    expect(DYNAMIC_RARITY_TIERS[4].label).toBe('Epic');
    expect(DYNAMIC_RARITY_TIERS[5].unlockLevel).toBe(18);
    expect(DYNAMIC_RARITY_TIERS[5].label).toBe('Legendary');
    expect(DYNAMIC_RARITY_TIERS[6].unlockLevel).toBe(25);
    expect(DYNAMIC_RARITY_TIERS[6].label).toBe('Artifact');
  });
});

describe('maxEligibleTierForLevel', () => {
  test('returns exact unlock thresholds across levels 1..40', () => {
    const expectedByLevel: Array<[number, Tier]> = [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 2],
      [5, 2],
      [6, 3],
      [11, 3],
      [12, 4],
      [17, 4],
      [18, 5],
      [24, 5],
      [25, 6],
      [30, 6],
      [40, 6],
    ];

    for (const [level, expectedTier] of expectedByLevel) {
      expect(maxEligibleTierForLevel(level)).toBe(expectedTier);
    }
  });
});

describe('computeDynamicRarityDistribution', () => {
  test('Lv 1 and Lv 2 produce strictly 100% Common regardless of source, floor, or friction', () => {
    const sources: DynamicDropSource[] = ['mob', 'elite', 'boss', 'rare_chest', 'vendor'];
    for (const characterLevel of [1, 2]) {
      for (const source of sources) {
        const dist = computeDynamicRarityDistribution({
          characterLevel,
          source,
          floorIndex: 5,
          friction: 100,
        });
        expect(dist).toEqual({ 1: 1, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 });
      }
    }
  });

  test('enforces exact unlock levels in probability distribution', () => {
    const lv2 = computeDynamicRarityDistribution({ characterLevel: 2 });
    expect(lv2[2]).toBe(0);

    const lv3 = computeDynamicRarityDistribution({ characterLevel: 3 });
    expect(lv3[2]).toBeCloseTo(0.012, 9);
    expect(lv3[3]).toBe(0);

    const lv5 = computeDynamicRarityDistribution({ characterLevel: 5 });
    expect(lv5[3]).toBe(0);

    const lv6 = computeDynamicRarityDistribution({ characterLevel: 6 });
    expect(lv6[3]).toBeCloseTo(0.01, 9);
    expect(lv6[4]).toBe(0);

    const lv11 = computeDynamicRarityDistribution({ characterLevel: 11 });
    expect(lv11[4]).toBe(0);

    const lv12 = computeDynamicRarityDistribution({ characterLevel: 12 });
    expect(lv12[4]).toBeCloseTo(0.004, 9);
    expect(lv12[5]).toBe(0);

    const lv17 = computeDynamicRarityDistribution({ characterLevel: 17 });
    expect(lv17[5]).toBe(0);

    const lv18 = computeDynamicRarityDistribution({ characterLevel: 18 });
    expect(lv18[5]).toBeCloseTo(0.0015, 9);
    expect(lv18[6]).toBe(0);

    const lv24 = computeDynamicRarityDistribution({
      characterLevel: 24,
      source: 'boss',
      floorIndex: 5,
      friction: 100,
    });
    expect(lv24[6]).toBe(0);

    const lv25 = computeDynamicRarityDistribution({ characterLevel: 25 });
    expect(lv25[6]).toBeCloseTo(0.0004, 9);
  });

  test('Rare stays genuinely rare (<= 0.12 for normal mobs even at Lv 30 and Lv 40)', () => {
    for (const level of [6, 12, 18, 25, 30, 40]) {
      const dist = computeDynamicRarityDistribution({ characterLevel: level, source: 'mob' });
      expect(dist[3]).toBeLessThanOrEqual(0.12);
    }
    const lv30 = computeDynamicRarityDistribution({ characterLevel: 30, source: 'mob' });
    expect(lv30[3]).toBeCloseTo(0.11, 9);
  });

  test('each non-Common tier grows from unlockLevel to its last level and stays there', () => {
    for (const tier of [2, 3, 4, 5, 6] as const) {
      const meta = DYNAMIC_RARITY_TIERS[tier];
      let prev = -1;
      const last = meta.late ?? { level: meta.peakLevel, share: meta.capShare };
      for (let level = meta.unlockLevel; level <= last.level; level++) {
        const dist = computeDynamicRarityDistribution({ characterLevel: level, source: 'mob' });
        expect(dist[tier]).toBeGreaterThan(prev);
        prev = dist[tier];
      }
      const atPeak = computeDynamicRarityDistribution({ characterLevel: meta.peakLevel, source: 'mob' });
      expect(atPeak[tier]).toBeCloseTo(meta.capShare, 9);

      const pastPeak = computeDynamicRarityDistribution({
        characterLevel: last.level + 5,
        source: 'mob',
      });
      expect(pastPeak[tier]).toBeCloseTo(last.share, 9);
    }
  });

  test('probabilities always sum to 1.0 within 1e-9 across Lv 1..40 and all contexts', () => {
    const sources: DynamicDropSource[] = ['mob', 'elite', 'boss', 'rare_chest', 'vendor'];
    for (let level = 1; level <= 40; level++) {
      for (const source of sources) {
        for (const floorIndex of [1, 3, 6]) {
          for (const friction of [0, 50]) {
            const dist = computeDynamicRarityDistribution({
              characterLevel: level,
              source,
              floorIndex,
              friction,
            });
            const sum = TIERS.reduce((acc, tier) => acc + dist[tier], 0);
            expect(sum).toBeCloseTo(1.0, 9);
            for (const tier of TIERS) {
              expect(dist[tier]).toBeGreaterThanOrEqual(0);
              expect(dist[tier]).toBeLessThanOrEqual(1);
            }
          }
        }
      }
    }
  });

  test('caps combined non-Common share at 0.85 while preserving Common >= 0.15', () => {
    const bossEndgame = computeDynamicRarityDistribution({
      characterLevel: 35,
      source: 'boss',
      floorIndex: 5,
      friction: 100,
    });
    const nonCommonSum = bossEndgame[2] + bossEndgame[3] + bossEndgame[4] + bossEndgame[5] + bossEndgame[6];
    expect(nonCommonSum).toBeCloseTo(0.85, 9);
    expect(bossEndgame[1]).toBeCloseTo(0.15, 9);
  });

  test('applies source multipliers, floor bonus, and Tier 6 friction bonus accurately', () => {
    const base = computeDynamicRarityDistribution({
      characterLevel: 25,
      source: 'mob',
      floorIndex: 1,
      friction: 0,
    });
    const vendor = computeDynamicRarityDistribution({
      characterLevel: 25,
      source: 'vendor',
      floorIndex: 1,
      friction: 0,
    });
    expect(vendor[2]).toBeCloseTo(base[2] * 0.85, 9);

    const floor3 = computeDynamicRarityDistribution({
      characterLevel: 25,
      source: 'mob',
      floorIndex: 3,
      friction: 0,
    });
    expect(floor3[3]).toBeCloseTo(base[3] * 1.2, 9);

    const highFriction = computeDynamicRarityDistribution({
      characterLevel: 25,
      source: 'mob',
      floorIndex: 1,
      friction: 40,
    });
    // Friction only boosts Tier 6; Tiers 2..5 remain unchanged when under the 0.85 non-Common cap.
    expect(highFriction[2]).toBeCloseTo(base[2], 9);
    expect(highFriction[6]).toBeCloseTo(base[6] * (1 + 40 * 0.015), 9);
  });
});
