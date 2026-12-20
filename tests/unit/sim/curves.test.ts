import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import {
  CURVE_MAX,
  geometric,
  geometricLevelsAffordable,
  geometricSum,
  levelsAffordable,
  linear,
  linearLevelsAffordable,
  linearSum,
  polynomial,
  rounded,
  softCapped,
  stepped,
} from '../../../src/sim/curves';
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
const LEVELS = range(1, 99);
const DEPTHS = range(1, 30);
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
            softCapped(a, b, c),
            geometricSum(a, b, c, a),
            linearSum(a, b, c, a),
            rounded(a),
          ];
          for (const v of all) {
            expect(Number.isNaN(v)).toBe(false);
            expect(v).toBeLessThanOrEqual(CURVE_MAX);
          }
          for (const v of [
            linear(a, b, c),
            geometric(a, b, c),
            geometricSum(a, b, c, a),
            linearSum(a, b, c, a),
          ]) {
            expect(v).toBeGreaterThanOrEqual(0);
          }
        }
  });

  test('linear honours a floor', () => {
    expect(linear(1, -0.02, 99, 0.3)).toBe(0.3);
    expect(linear(1, -0.02, 10, 0.3)).toBeCloseTo(0.8, 12);
  });

  test('worked cost example: five levels from step 2 at 100 * 1.5^n', () => {
    // 225 + 337.5 + 506.25 + 759.375 + 1139.0625
    expect(geometricSum(100, 1.5, 2, 5)).toBeCloseTo(2967.1875, 9);
    expect(geometricLevelsAffordable(3000, 100, 1.5, 2)).toBe(5);
    expect(geometricLevelsAffordable(2967, 100, 1.5, 2)).toBe(4);
    expect(linearSum(10, 5, 0, 4)).toBe(10 + 15 + 20 + 25);
  });

  test('soft cap', () => {
    expect(softCapped(50, 100, 200)).toBe(50);
    expect(softCapped(100, 100, 200)).toBe(100);
    expect(softCapped(1e6, 100, 200)).toBeLessThanOrEqual(200);
    expect(softCapped(300, 100, 100)).toBe(100);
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

  test('soft cap is monotonic, identity under the knee and below the cap', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1e5, noNaN: true }),
        fc.double({ min: 0, max: 1e5, noNaN: true }),
        fc.double({ min: 0, max: 500, noNaN: true }),
        fc.double({ min: 1, max: 500, noNaN: true }),
        (a, b, knee, room) => {
          const cap = knee + room;
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          expect(softCapped(lo, knee, cap)).toBeLessThanOrEqual(softCapped(hi, knee, cap));
          expect(softCapped(hi, knee, cap)).toBeLessThanOrEqual(cap);
          if (lo <= knee) expect(softCapped(lo, knee, cap)).toBe(lo);
        },
      ),
    );
  });

  test('closed-form sums equal the loop sums', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 500, noNaN: true }),
        fc.double({ min: 1, max: 1.5, noNaN: true }),
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 30 }),
        (base, growth, from, n) => {
          let loop = 0;
          for (let i = from; i < from + n; i++) loop += geometric(base, growth, i);
          const closed = geometricSum(base, growth, from, n);
          expect(Math.abs(closed - loop)).toBeLessThanOrEqual(1e-9 * Math.max(1, loop));
          let lloop = 0;
          for (let i = from; i < from + n; i++) lloop += linear(base, growth, i);
          const lclosed = linearSum(base, growth, from, n);
          expect(Math.abs(lclosed - lloop)).toBeLessThanOrEqual(1e-9 * Math.max(1, lloop));
        },
      ),
    );
  });

  test('affordable levels never exceed the budget and are maximal', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 200, noNaN: true }),
        fc.double({ min: 1, max: 1.4, noNaN: true }),
        fc.integer({ min: 0, max: 40 }),
        fc.double({ min: 0, max: 1e5, noNaN: true }),
        (base, growth, from, budget) => {
          const k = geometricLevelsAffordable(budget, base, growth, from);
          expect(geometricSum(base, growth, from, k)).toBeLessThanOrEqual(budget);
          expect(geometricSum(base, growth, from, k + 1)).toBeGreaterThan(budget);
          const m = linearLevelsAffordable(budget, base, growth, from);
          expect(linearSum(base, growth, from, m)).toBeLessThanOrEqual(budget);
          expect(linearSum(base, growth, from, m + 1)).toBeGreaterThan(budget);
        },
      ),
    );
  });

  test('affordable levels grow with the budget; zero budget buys nothing', () => {
    expect(geometricLevelsAffordable(0, 10, 1.2, 0)).toBe(0);
    expect(levelsAffordable(5, (k) => k * 10)).toBe(0);
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1e6, noNaN: true }),
        fc.double({ min: 0, max: 1e6, noNaN: true }),
        (a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          expect(geometricLevelsAffordable(lo, 100, 1.22, 0)).toBeLessThanOrEqual(
            geometricLevelsAffordable(hi, 100, 1.22, 0),
          );
        },
      ),
    );
  });
});

/* ---------- value preservation: the old hand-written formula against the curve-based code ---------- */

const item = (over: Partial<Item>): Item => ({ kind: 'chest', affixes: [], calibration: 0, ...over }) as Item;

describe('refactor preserves values (old formula vs curve code)', () => {
  test('xpForLevel, levels 0 to 99', () => {
    for (const level of [0, ...LEVELS]) {
      expect(xpForLevel(level)).toBe(Math.round(100 * 1.22 ** Math.max(0, level - 1)));
    }
  });

  test('killXp, enemy levels 1 to 99, normal, elite, boss', () => {
    for (const level of LEVELS) {
      expect(killXp(level, false, false)).toBe((18 + level * 8) * 1);
      expect(killXp(level, true, false)).toBe((18 + level * 8) * 2.5);
      expect(killXp(level, true, true)).toBe((18 + level * 8) * 8);
    }
  });

  test('maxHpFor, levels 1 to 99 x retention 0 to 200', () => {
    for (const level of LEVELS)
      for (const ret of COUNTS)
        expect(maxHpFor(level, ret)).toBe(Math.max(1, 100 + 12 * (Math.max(1, level) - 1) + ret));
  });

  test('item level scale, levels 1 to 99 x growth values', () => {
    for (const g of [0.18, VALUE_GROWTH, 0.15, 0.02, 0.03])
      for (const level of LEVELS) expect(levelScale(level, g)).toBe(1 + g * (clampLevel(level) - 1));
  });

  test('item value, tiers 1 to 6 x levels 1 to 99 x calibration 0 to 15 x affixes 0 to 6', () => {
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

  test('scrapValue, tiers 1 to 6 x levels 1 to 99 x calibration 0 to 15', () => {
    for (const tier of TIERS)
      for (const level of LEVELS)
        for (const cal of range(0, 15))
          expect(scrapValue(item({ tier, level, calibration: cal }))).toBe(
            Math.max(1, Math.round((1 + 0.75 * level) * TIER_SCRAP[tier]) + cal),
          );
  });

  test('calibrateCost, levels 1 to 99 x calibration 0 to 15', () => {
    for (const level of LEVELS)
      for (const cal of range(0, 15))
        expect(calibrateCost(item({ level, calibration: cal, tier: 1 }))).toBe(
          Math.max(1, Math.round((2 + level) * (1 + 0.35 * cal))),
        );
  });

  test('rerollCost, tiers 1 to 6 x levels 1 to 99', () => {
    const mult = { 1: 1, 2: 1.3, 3: 1.8, 4: 2.5, 5: 3.5, 6: 5 };
    for (const tier of TIERS)
      for (const level of LEVELS)
        expect(rerollCost(item({ tier, level }))).toBe(Math.round((12 + 4 * level) * mult[tier]));
  });

  test('stim, gamble and redaction prices, levels 0 to 99', () => {
    for (const level of [0, ...LEVELS]) {
      expect(stimPrice(level)).toBe(Math.round(25 * (1 + 0.1 * (Math.max(1, level) - 1))));
      expect(gamblePrice(level)).toBe(Math.round(60 * (1 + 0.15 * (Math.max(1, level) - 1))));
    }
    for (const level of LEVELS) expect(redactionPriceFor(level)).toBe(2 + Math.floor(level / 3) * 1);
  });

  test('tier weights, levels 1 to 99 x friction 0 to 100 x elite x boss', () => {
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

  test('tape and redaction drop amounts, levels 1 to 99 and friction 0 to 200', () => {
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
    for (const depth of DEPTHS) {
      expect(sceneLevel('stacks', depth)).toBe(
        Math.round(ENEMY.levelStacksBase + depth * ENEMY.levelStacksPerDepth),
      );
    }
    for (const sectors of range(0, 99)) {
      for (const depth of [0, ...DEPTHS]) {
        expect(restockLevelFor(sectors, depth)).toBe(
          Math.max(
            1,
            Math.round(
              TRAVEL.restockBase + sectors * TRAVEL.restockPerSector + depth * TRAVEL.restockPerDepth,
            ),
          ),
        );
      }
    }
    for (const streak of COUNTS) {
      expect(killCompliance(streak)).toBeCloseTo(1 + streak / RATING.streakDiv, 12);
      expect(streakAttackSpeedPct(streak)).toBe(Math.min(36, streak * 3));
    }
    expect(PLAYER.levelHp).toBe(12);
  });
});
