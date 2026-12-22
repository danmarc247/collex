/**
 * Values of `src/sim/ai/bossChoreography.ts` that no other test names. Pinned before the module was
 * split (change `long-term-architecture-modularity-and-dereferencing`, task 4.1).
 */
import { describe, expect, test } from 'vitest';
import * as boss from '../../../src/sim/ai/bossChoreography';

const DEG = Math.PI / 180;

describe('VULC-9', () => {
  test('stagger, phase and payout values', () => {
    expect(boss.SECTOR1_BOSS_STAGGER_MAX).toBe(100);
    expect(boss.SECTOR1_BOSS_STAGGER_GAIN).toEqual({ parrySlam: 25, dodgeSlam: 15 });
    expect(boss.SECTOR1_BOSS_PHASE3_CADENCE_SCALE).toBe(0.7);
    expect(boss.SECTOR1_BOSS_PHASE_THRESHOLDS).toEqual({ phase2BelowRatio: 0.65, phase3BelowRatio: 0.3 });
    expect(boss.SECTOR1_BOSS_PAYOUT).toEqual({ scrip: 250, tape: 12, redactions: 3 });
  });

  test('attack patterns: windup, active, recovery, cooldown, range, arc, width, damage', () => {
    const rows = Object.values(boss.SECTOR1_BOSS_PATTERN_SPECS).map((s) => [
      s.id,
      s.windupSteps,
      s.activeSteps,
      s.recoverySteps,
      s.cooldownSteps,
      s.rangeMeters,
      s.arcRad,
      s.widthMeters,
      s.baseDamage,
      s.isHeavySlam,
    ]);
    expect(rows).toEqual([
      ['heavy_slag_slam', 60, 8, 30, 36, 5.5, Math.PI * 2, 1.4, 34, true],
      ['sweeping_beam', 48, 10, 24, 32, 14, 150 * DEG, 0.9, 24, false],
      ['arc_barrage', 44, 12, 24, 26, 11, 120 * DEG, 0.85, 22, false],
      ['slag_barrage', 40, 10, 22, 24, 9.5, 90 * DEG, 1.1, 26, false],
    ]);
    expect(boss.SECTOR1_PHASE_PATTERNS).toEqual({
      1: ['heavy_slag_slam', 'sweeping_beam'],
      2: ['heavy_slag_slam', 'arc_barrage', 'slag_barrage', 'sweeping_beam'],
      3: ['heavy_slag_slam', 'slag_barrage', 'arc_barrage', 'sweeping_beam'],
    });
  });

  test('the reward weapon is the same for the same seed', () => {
    const rows = [1, 2, 3, 4, 5, 6].map((seed) => {
      const item = boss.createSector1BossRewardItem(seed, seed + 10);
      return [item.id, item.tier, item.stats.damage, item.stats.staggerPct, item.value];
    });
    expect(rows).toMatchInlineSnapshot(`
      [
        [
          11,
          3,
          32,
          23,
          180,
        ],
        [
          12,
          4,
          30,
          29,
          260,
        ],
        [
          13,
          4,
          34,
          23,
          260,
        ],
        [
          14,
          3,
          28,
          24,
          180,
        ],
        [
          15,
          3,
          28,
          26,
          180,
        ],
        [
          16,
          3,
          28,
          25,
          180,
        ],
      ]
    `);
  });
});

describe('attack segments', () => {
  test('ground fissures draw their branches in a fixed random order', () => {
    const plan = boss.resolvePatternPlan('ground_fissure', 2);
    const segments = boss.buildAttackSegments(plan, 1, -2, 0.5, 42, 3);
    expect(segments.map((s) => [s.index, s.endX, s.endZ, s.radiusMeters])).toMatchInlineSnapshot(`
      [
        [
          0,
          -8.0789,
          7.345,
          13.029,
        ],
        [
          1,
          -5.0418,
          8.9723,
          6.254,
        ],
        [
          2,
          2.3991,
          9.8215,
          11.904,
        ],
        [
          3,
          0.3419,
          9.6906,
          5.714,
        ],
        [
          4,
          12.0773,
          5.6709,
          13.474,
        ],
        [
          5,
          13.1892,
          2.6941,
          6.468,
        ],
        [
          6,
          14.0428,
          -4.1817,
          13.224,
        ],
        [
          7,
          13.793,
          -1.0944,
          6.348,
        ],
      ]
    `);
  });
});
