import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { CURVE_MAX, geometric, linear, polynomial, rounded, stepped } from '../../../src/sim/core';
import {
  calibrateCost,
  gamblePrice,
  redactionPriceFor,
  rerollCost,
  scrapValue,
  stimPrice,
} from '../../../src/sim/economy';
import {
  computeDynamicRarityDistribution,
  computeValue,
  DYNAMIC_RARITY_TIERS,
  tierWeights,
} from '../../../src/sim/items';
import {
  CALIBRATION_BONUS,
  clampLevel,
  levelScale,
  REDACTION_FRICTION_STEP,
  TAPE_BASE,
  TAPE_PER_LEVEL,
  TIER_SCRAP,
  TIER_VALUE,
  VALUE_GROWTH,
  VALUE_PER_AFFIX,
  VALUE_PER_CALIBRATION,
} from '../../../src/sim/items/tuning';
import type { Item, Tier } from '../../../src/sim/items/types';
import { elitePromotionChance, levelMult } from '../../../src/sim/systems/combat';
import { restockLevelFor, sceneLevel } from '../../../src/sim/systems/flow';
import { streakAttackSpeedPct, weaponLevelMult } from '../../../src/sim/systems/player';
import { killCompliance, killXp, maxHpFor, xpForLevel } from '../../../src/sim/systems/rating';
import { ENEMY, LEVEL_DAMAGE_GROWTH, PLAYER, RATING, TRAVEL } from '../../../src/sim/tuning';

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const LEVELS = range(1, 30);
const TIERS = [1, 2, 3, 4, 5, 6] as const satisfies readonly Tier[];
const COUNTS = range(0, 200);

describe('curves: totality and examples', () => {
  test('start value at n = 0, negative and NaN steps', () => {
    for (const n of [0, -5, Number.NaN, -Infinity]) {
      expect(linear(3, 2, n)).toBe(3);
      expect(geometric(100, 1.22, n)).toBe(100);
      expect(polynomial(5, 2, 2, n)).toBe(5);
      expect(stepped(2, 1, n, 3)).toBe(2);
    }
  });

  // Scenario: Hostile input
  test('no NaN, no negative, bounded, for hostile inputs', () => {
    const weird = [Number.NaN, Infinity, -Infinity, -1, 0, 1e308, -1e308, 1e-300];
    for (const a of weird)
      for (const b of weird)
        for (const c of weird) {
          const all = [
            linear(a, b, c),
            geometric(a, b, c),
            polynomial(a, b, c, a),
            stepped(a, b, c, a),
            rounded(a),
          ];
          for (const v of all) {
            expect(Number.isNaN(v)).toBe(false);
            expect(v).toBeLessThanOrEqual(CURVE_MAX);
          }
          for (const v of all.slice(0, 4)) {
            expect(v).toBeGreaterThanOrEqual(0);
          }
        }
  });

  test('an infinite step count gives the limit', () => {
    expect(linear(18, 8, Infinity)).toBe(CURVE_MAX);
    expect(geometric(100, 1.22, Infinity)).toBe(CURVE_MAX);
    expect(stepped(2, 1, Infinity, 1)).toBe(CURVE_MAX);
  });

  test('XP needed per level at levels 1, 10, 50 and 99', () => {
    expect([1, 10, 50, 99].map(xpForLevel)).toEqual([100, 599, 1704636, 29057845221]);
  });

  test('XP per kill of a normal enemy of level 1, 10 and 99, elite 2.5 times, boss 8 times', () => {
    expect([1, 10, 99].map((l) => killXp(l, false, false))).toEqual([26, 98, 810]);
    for (const level of [1, 10, 99]) {
      expect(killXp(level, true, false)).toBe(killXp(level, false, false) * 2.5);
      expect(killXp(level, true, true)).toBe(killXp(level, false, false) * 8);
    }
  });

  test('Item level scale and price: items stop growing at level 30, the stim price goes on', () => {
    expect([1, 11, 51].map((level) => levelScale(level, 0.18))).toEqual([1, 2.8, expect.closeTo(6.22, 6)]);
    expect([1, 11, 51].map(stimPrice)).toEqual([25, 50, 150]);
  });

  test('Calibrate and reroll cost of a level 10 tier 3 item', () => {
    const at = (calibration: number) => item({ level: 10, tier: 3, calibration });
    expect([calibrateCost(at(0)), calibrateCost(at(14))]).toEqual([12, 71]);
    expect(rerollCost(at(0))).toBe(94);
  });

  test('linear honours a floor', () => {
    expect(linear(1, -0.02, 99, 0.3)).toBe(0.3);
    expect(linear(1, -0.02, 10, 0.3)).toBeCloseTo(0.8, 12);
  });
});

describe('curves: properties', () => {
  const num = fc.double({ min: 0, max: 1e4, noNaN: true });

  test('monotonic in n for non-negative slopes and growth >= 1', () => {
    fc.assert(
      fc.property(
        num,
        num,
        fc.integer({ min: 0, max: 300 }),
        fc.integer({ min: 0, max: 300 }),
        (b, s, x, y) => {
          const [lo, hi] = x <= y ? [x, y] : [y, x];
          expect(linear(b, s, lo)).toBeLessThanOrEqual(linear(b, s, hi));
          expect(polynomial(b, s, 1.5, lo)).toBeLessThanOrEqual(polynomial(b, s, 1.5, hi));
          expect(stepped(b, s, lo, 3)).toBeLessThanOrEqual(stepped(b, s, hi, 3));
          const g = 1 + (s % 1);
          expect(geometric(b, g, lo)).toBeLessThanOrEqual(geometric(b, g, hi));
        },
      ),
    );
  });
});

/* ---------- value preservation: the old hand-written formula against the curve-based code ---------- */

const item = (over: Partial<Item>): Item => ({ kind: 'chest', affixes: [], calibration: 0, ...over }) as Item;

describe('refactor preserves values (old formula vs curve code)', () => {
  test('xpForLevel, levels 0 to 30', () => {
    for (const level of [0, ...LEVELS]) {
      expect(xpForLevel(level)).toBe(Math.round(100 * 1.22 ** Math.max(0, level - 1)));
    }
  });

  test('killXp, enemy levels 1 to 30, normal, elite, boss', () => {
    for (const level of LEVELS) {
      expect(killXp(level, false, false)).toBe((18 + level * 8) * 1);
      expect(killXp(level, true, false)).toBe((18 + level * 8) * 2.5);
      expect(killXp(level, true, true)).toBe((18 + level * 8) * 8);
    }
  });

  test('maxHpFor, levels 1 to 30 x retention 0 to 200', () => {
    for (const level of LEVELS)
      for (const ret of COUNTS)
        expect(maxHpFor(level, ret)).toBe(Math.max(1, 100 + 12 * (Math.max(1, level) - 1) + ret));
  });

  test('item level scale, levels 1 to 30 x growth values', () => {
    for (const g of [0.18, VALUE_GROWTH, 0.15, 0.02, 0.03])
      for (const level of LEVELS) expect(levelScale(level, g)).toBe(1 + g * (clampLevel(level) - 1));
  });

  test('item value, tiers 1 to 6 x levels 1 to 30 x calibration 0 to 15 x affixes 0 to 6', () => {
    for (const tier of TIERS)
      for (const level of LEVELS)
        for (const cal of range(0, 15))
          for (const n of range(0, 6)) {
            const it = item({ tier, level, calibration: cal, affixes: new Array(n).fill(null) });
            const base = TIER_VALUE[tier] * (1 + VALUE_GROWTH * (level - 1));
            const mult = (1 + VALUE_PER_AFFIX * n) * (1 + VALUE_PER_CALIBRATION * cal);
            expect(computeValue(it)).toBe(Math.max(1, Math.round(base * mult)));
            const gem = item({ tier, level, kind: 'lens', calibration: cal });
            expect(computeValue(gem)).toBe(Math.max(1, Math.round(base * 0.7)));
          }
  });

  test('calibration multiplier, calibration 0 to 15', () => {
    for (const cal of range(0, 15))
      expect(linear(1, CALIBRATION_BONUS, cal)).toBe(1 + CALIBRATION_BONUS * cal);
  });

  test('scrapValue, tiers 1 to 6 x levels 1 to 30 x calibration 0 to 15', () => {
    for (const tier of TIERS)
      for (const level of LEVELS)
        for (const cal of range(0, 15))
          expect(scrapValue(item({ tier, level, calibration: cal }))).toBe(
            Math.max(1, Math.round((1 + 0.75 * level) * TIER_SCRAP[tier]) + cal),
          );
  });

  test('calibrateCost, levels 1 to 30 x calibration 0 to 15', () => {
    for (const level of LEVELS)
      for (const cal of range(0, 15))
        expect(calibrateCost(item({ level, calibration: cal, tier: 1 }))).toBe(
          Math.max(1, Math.round((2 + level) * (1 + 0.35 * cal))),
        );
  });

  test('rerollCost, tiers 1 to 6 x levels 1 to 30', () => {
    const mult = { 1: 1, 2: 1.3, 3: 1.8, 4: 2.5, 5: 3.5, 6: 5 };
    for (const tier of TIERS)
      for (const level of LEVELS)
        expect(rerollCost(item({ tier, level }))).toBe(Math.round((12 + 4 * level) * mult[tier]));
  });

  test('stim, gamble and redaction prices, levels 0 to 30', () => {
    for (const level of [0, ...LEVELS]) {
      expect(stimPrice(level)).toBe(Math.round(25 * (1 + 0.1 * (Math.max(1, level) - 1))));
      expect(gamblePrice(level)).toBe(Math.round(60 * (1 + 0.15 * (Math.max(1, level) - 1))));
    }
    for (const level of LEVELS) expect(redactionPriceFor(level)).toBe(2 + Math.floor(level / 3) * 1);
  });

  test('tier weights, levels 1 to 30 x friction 0 to 100 x elite x boss', () => {
    for (const level of LEVELS)
      for (const friction of range(0, 100))
        for (const [elite, boss] of [
          [false, false],
          [true, false],
          [false, true],
        ] as const) {
          const w = tierWeights({ level, friction, elite, boss });
          const expected = computeDynamicRarityDistribution({
            characterLevel: level,
            source: boss ? 'boss' : elite ? 'elite' : 'mob',
            friction,
          });
          let total = 0;
          for (const t of TIERS) {
            expect(w[t]).toBe(expected[t]);
            if (level <= 2) {
              expect(w[t]).toBe(t === 1 ? 1 : 0);
            } else if (level < DYNAMIC_RARITY_TIERS[t].unlockLevel) {
              expect(w[t]).toBe(0);
            }
            total += w[t];
          }
          expect(total).toBeCloseTo(1, 9);
        }
  });

  test('tape and redaction drop amounts, levels 1 to 30 and friction 0 to 200', () => {
    for (const level of LEVELS)
      for (const elite of [false, true])
        expect(Math.round(linear(TAPE_BASE, TAPE_PER_LEVEL, level) * (elite ? 2 : 1))).toBe(
          Math.round((1 + 0.5 * level) * (elite ? 2 : 1)),
        );
    for (const f of COUNTS)
      expect(stepped(1, 1, f, REDACTION_FRICTION_STEP)).toBe(1 + Math.floor(f / REDACTION_FRICTION_STEP));
  });

  test('combat, flow, player and rating curves preserve old formulas', () => {
    for (const level of [0, ...LEVELS]) {
      expect(levelMult(level)).toBe(1 + ENEMY.levelScale * Math.max(0, level - 1));
      expect(weaponLevelMult(level)).toBe(1 + Math.max(0, level - 1) * LEVEL_DAMAGE_GROWTH);
    }
    for (const friction of range(0, 100)) {
      expect(elitePromotionChance(friction)).toBeCloseTo(friction / RATING.eliteDiv, 12);
    }
    expect(sceneLevel('stacks')).toBe(ENEMY.levelStacks);
    for (const sectors of range(0, 99))
      expect(restockLevelFor(sectors)).toBe(
        Math.max(1, Math.round(TRAVEL.restockBase + sectors * TRAVEL.restockPerSector)),
      );
    for (const streak of COUNTS) {
      expect(killCompliance(streak)).toBeCloseTo(1 + streak / RATING.streakDiv, 12);
      expect(streakAttackSpeedPct(streak)).toBe(Math.min(36, streak * 3));
    }
    expect(PLAYER.levelHp).toBe(12);
  });
});
