import { describe, expect, test } from 'vitest';
import {
  computeDynamicEncounterScaling,
  computeDynamicRarityDistribution,
  DYNAMIC_RARITY_TIERS,
  type DynamicDropSource,
  formatRarityProbabilityTable,
  maxEligibleTierForLevel,
  rollDynamicRarity,
} from '../../../src/sim/items/dynamicRarityScaling';
import { TIERS } from '../../../src/sim/items/tuning';
import type { Tier } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';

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

describe('rollDynamicRarity', () => {
  test('is deterministic for identical RNG seed and options', () => {
    const options = { characterLevel: 26, source: 'elite' as const, floorIndex: 2, friction: 25 };
    const rngA = createRng(1337);
    const rngB = createRng(1337);

    const rollsA = Array.from({ length: 100 }, () => rollDynamicRarity(rngA, options));
    const rollsB = Array.from({ length: 100 }, () => rollDynamicRarity(rngB, options));
    expect(rollsA).toEqual(rollsB);
  });

  test('never rolls a tier above maxEligibleTierForLevel', () => {
    const rng = createRng(42);
    for (const characterLevel of [1, 2, 3, 6, 12, 18, 25]) {
      const cap = maxEligibleTierForLevel(characterLevel);
      for (let i = 0; i < 150; i++) {
        const rolled = rollDynamicRarity(rng, {
          characterLevel,
          source: 'boss',
          floorIndex: 4,
          friction: 80,
        });
        expect(rolled).toBeLessThanOrEqual(cap);
        expect(rolled).toBeGreaterThanOrEqual(1);
      }
    }
  });

  test('Lv 1 and Lv 2 always roll Common across many draws', () => {
    const rng = createRng(99);
    for (const characterLevel of [1, 2]) {
      for (let i = 0; i < 100; i++) {
        expect(rollDynamicRarity(rng, { characterLevel, source: 'boss', floorIndex: 5, friction: 100 })).toBe(
          1,
        );
      }
    }
  });
});

describe('computeDynamicEncounterScaling', () => {
  test('computes baseline scaling at Lv 1 mob on floor 1', () => {
    const res = computeDynamicEncounterScaling({ characterLevel: 1 });
    expect(res).toEqual({
      effectiveLevel: 1,
      itemLevel: 1,
      itemPowerMultiplier: 1,
      enemyHpMultiplier: 1,
      enemyDamageMultiplier: 1,
      xpRewardMultiplier: 1,
    });
  });

  test('scales monotonically with characterLevel and satisfies exact itemPowerMultiplier formula', () => {
    let prev = computeDynamicEncounterScaling({ characterLevel: 1 });
    for (let level = 2; level <= 35; level++) {
      const curr = computeDynamicEncounterScaling({ characterLevel: level });
      expect(curr.effectiveLevel).toBe(level);
      expect(curr.itemLevel).toBe(level);
      const expectedPower = 1 + 0.14 * (curr.itemLevel - 1) + 0.004 * (curr.itemLevel - 1) ** 2;
      expect(curr.itemPowerMultiplier).toBeCloseTo(expectedPower, 9);
      expect(curr.itemPowerMultiplier).toBeGreaterThan(prev.itemPowerMultiplier);
      expect(curr.enemyHpMultiplier).toBeGreaterThan(prev.enemyHpMultiplier);
      expect(curr.enemyDamageMultiplier).toBeGreaterThan(prev.enemyDamageMultiplier);
      expect(curr.xpRewardMultiplier).toBeGreaterThan(prev.xpRewardMultiplier);
      prev = curr;
    }
  });

  test('clamps effectiveLevel to sectorBand while preserving floor and source bonuses', () => {
    const overLeveled = computeDynamicEncounterScaling({
      characterLevel: 20,
      sectorBand: [1, 6],
    });
    expect(overLeveled.effectiveLevel).toBe(6);
    expect(overLeveled.itemLevel).toBe(6);

    const underLeveled = computeDynamicEncounterScaling({
      characterLevel: 3,
      sectorBand: [7, 12],
    });
    expect(underLeveled.effectiveLevel).toBe(7);
    expect(underLeveled.itemLevel).toBe(7);

    const mob = computeDynamicEncounterScaling({ characterLevel: 10, floorIndex: 1, source: 'mob' });
    const elite = computeDynamicEncounterScaling({ characterLevel: 10, floorIndex: 1, source: 'elite' });
    const boss = computeDynamicEncounterScaling({ characterLevel: 10, floorIndex: 3, source: 'boss' });

    expect(elite.itemLevel).toBeGreaterThan(mob.itemLevel);
    expect(elite.enemyHpMultiplier).toBeGreaterThan(mob.enemyHpMultiplier);
    expect(elite.enemyDamageMultiplier).toBeGreaterThan(mob.enemyDamageMultiplier);
    expect(elite.xpRewardMultiplier).toBeGreaterThan(mob.xpRewardMultiplier);

    expect(boss.itemLevel).toBeGreaterThan(elite.itemLevel);
    expect(boss.enemyHpMultiplier).toBeGreaterThan(elite.enemyHpMultiplier);
    expect(boss.enemyDamageMultiplier).toBeGreaterThan(elite.enemyDamageMultiplier);
    expect(boss.xpRewardMultiplier).toBeGreaterThan(elite.xpRewardMultiplier);
  });
});

describe('formatRarityProbabilityTable', () => {
  test('produces structured rows for HUD, debug, and inspection', () => {
    const rows = formatRarityProbabilityTable([1, 3, 6, 12, 18, 25, 30]);
    expect(rows).toHaveLength(7);

    expect(rows[0]?.level).toBe(1);
    expect(rows[0]?.maxEligibleTier).toBe(1);
    expect(rows[0]?.maxEligibleLabel).toBe('Common');
    expect(rows[0]?.maxEligibleDesignation).toBe('Issue');
    expect(rows[0]?.percentages[1]).toBe('100.00%');
    expect(rows[0]?.percentages[2]).toBe('0.00%');

    expect(rows[5]?.level).toBe(25);
    expect(rows[5]?.maxEligibleTier).toBe(6);
    expect(rows[5]?.maxEligibleLabel).toBe('Artifact');
    expect(rows[5]?.maxEligibleDesignation).toBe('Unredacted Paradox');

    const lv30Row = rows[6];
    expect(lv30Row?.level).toBe(30);
    const sum = TIERS.reduce((acc, t) => acc + (lv30Row?.probabilities[t] ?? 0), 0);
    expect(sum).toBeCloseTo(1.0, 9);
  });
});
