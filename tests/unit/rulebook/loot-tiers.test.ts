import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { applyEconomyCommand, type EconomyCtx } from '../../../src/sim/economy';
import { RELICS } from '../../../src/sim/items/flavor';
import {
  AFFIX_BY_ID,
  BASE_BY_ID,
  type DropContext,
  type DropRoll,
  describeItem,
  type GenOptions,
  generateItem,
  makeGem,
  makePropBrick,
  rerollAffix,
  rollDrops,
  rollTier,
  scaledBaseStats,
  sheet,
  starterInventory,
  TIER_COLORS,
  TIER_NAMES,
  tierWeights,
} from '../../../src/sim/items/index';
import { AFFIX_COUNT, DROP_TABLE, TIER_STAT_MULT, TIER_VALUE } from '../../../src/sim/items/tuning';
import type { InventoryState, Item, Tier } from '../../../src/sim/items/types';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { refreshStats, travel } from '../../../src/sim/systems/flow';
import { spawnDrops } from '../../../src/sim/systems/loot';
import { breakProp, spawnProps } from '../../../src/sim/systems/props';
import type { Command } from '../../../src/sim/world/actions';
import { Drop, Position, PropEntity } from '../../../src/sim/world/traits';
import { addBagKit } from '../fixtures/bagKit';
import { actions, inv, must, placePlayer, playerPos, refSim, run, runState } from '../sim/helpers';

/* ---------- shared helpers ---------- */

const SEED = 7;
const KINDS: readonly EnemyKind[] = ['standin', 'drone', 'enforcer', 'heretic', 'runner', 'understudy'];
const TIER_LIST: readonly Tier[] = [1, 2, 3, 4, 5, 6];
const TIER_NAME_LIST = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Artifact'];
const REFUND_IDS = ['leech', 'cooldown_refund'];

const freshInv = (): InventoryState => starterInventory(createRng(SEED));

function genItems(n: number, opts: GenOptions, seed = SEED): Item[] {
  const rng = createRng(seed);
  const inv = freshInv();
  const out: Item[] = [];
  for (let i = 0; i < n; i++) out.push(generateItem(rng, inv, opts));
  return out;
}

const cache = new Map<string, Item[]>();
function cached(key: string, make: () => Item[]): Item[] {
  let v = cache.get(key);
  if (!v) {
    v = make();
    cache.set(key, v);
  }
  return v;
}

function groupOf(id: string): string | undefined {
  return AFFIX_BY_ID.get(id)?.group;
}

function valuesOf(items: Item[], id: string): number[] {
  return items.flatMap((it) => it.affixes.filter((a) => a.id === id).map((a) => a.value));
}

/** Min must equal lo. Max must reach hi (or hi - topSlack when the top unit is only hit at an excluded endpoint). */
function expectRange(values: number[], lo: number, hi: number, topSlack = 0): void {
  expect(values.length, 'the affix was rolled at least once').toBeGreaterThan(0);
  const min = values.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY);
  const max = values.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY);
  expect(min).toBe(lo);
  expect(max).toBeGreaterThanOrEqual(hi - topSlack);
  expect(max).toBeLessThanOrEqual(hi);
}

/** Count of a binomial outcome must lie within 5 standard deviations of n * p. */
function expectWithin5Sigma(count: number, n: number, p: number): void {
  const sigma = Math.sqrt(n * p * (1 - p));
  expect(Math.abs(count - n * p), `count ${count}, expected about ${n * p}`).toBeLessThanOrEqual(5 * sigma);
}

/** Tier shares of a list of tiers against probabilities for tiers 1 to 6. */
function expectTierShares(tiers: Tier[], probs: readonly number[]): void {
  for (const t of TIER_LIST) {
    const count = tiers.filter((x) => x === t).length;
    expectWithin5Sigma(count, tiers.length, probs[t - 1] ?? 0);
  }
}

function rollMany(
  n: number,
  ctx: Partial<DropContext> & Pick<DropContext, 'enemyKind'>,
  seed = SEED,
): DropRoll[][] {
  const rng = createRng(seed);
  const inv = freshInv();
  const base = {
    elite: false,
    level: 1,
    characterLevel: ctx.level ?? 1,
    friction: 0,
    compliance: 0,
    scripPct: 0,
  };
  const out: DropRoll[][] = [];
  for (let i = 0; i < n; i++) out.push(rollDrops(rng, inv, { ...base, ...ctx }));
  return out;
}

const countWhat = (rolls: DropRoll[][], what: DropRoll['what']) =>
  rolls.reduce((n, r) => n + r.filter((d) => d.what === what).length, 0);
const itemsOf = (rolls: DropRoll[][]): Item[] =>
  rolls.flatMap((r) => r.flatMap((d) => (d.item ? [d.item] : [])));
const amountsOf = (rolls: DropRoll[][], what: DropRoll['what']): Set<number> =>
  new Set(rolls.flatMap((r) => r.filter((d) => d.what === what).map((d) => d.amount)));

function baseOf(id: string) {
  const b = BASE_BY_ID.get(id);
  if (!b) throw new Error(`no base ${id}`);
  return b;
}

const econ = (inv: InventoryState): EconomyCtx => ({
  inv,
  stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 0, stimPrice: 0 },
  rng: createRng(1),
  near: 'proptable',
  events: [],
  level: 1,
  characterLevel: 1,
  friction: 0,
});

/* ---------- Requirement: Six tiers and their shape ---------- */

describe('Six tiers and their shape', () => {
  test('Tier table: colours, affix counts, base multipliers and level 1 plain values', () => {
    expect(TIER_COLORS).toEqual({
      1: 0xe8e8e8,
      2: 0x36d96a,
      3: 0x3b8cff,
      4: 0xb455ff,
      5: 0xff8a1f,
      6: 0xff2442,
    });
    expect(AFFIX_COUNT).toEqual({ 1: [0, 0], 2: [1, 2], 3: [3, 4], 4: [3, 4], 5: [4, 5], 6: [5, 6] });
    expect(TIER_STAT_MULT).toEqual({ 1: 1, 2: 1.14, 3: 1.32, 4: 1.56, 5: 1.88, 6: 2.35 });
    expect(TIER_VALUE).toEqual({ 1: 8, 2: 20, 3: 60, 4: 220, 5: 600, 6: 1500 });
  });

  test('Tier 1 has zero affixes (pure base): 200 items generated', () => {
    for (const it of genItems(200, { tier: 1, level: 1 }, 101)) {
      expect(it.affixes).toHaveLength(0);
    }
  });

  test('Tier 2 has 1-2 direct (flat/plain) affixes and no conditionals: 200 items generated', () => {
    for (const it of genItems(200, { tier: 2, level: 1 }, 102)) {
      expect([1, 2]).toContain(it.affixes.length);
      const groups = it.affixes.map((a) => groupOf(a.id));
      expect(groups.filter((g) => g === 'conditional')).toHaveLength(0);
      expect(groups.every((g) => g === 'flat' || g === 'plain')).toBe(true);
    }
  });

  test('Tier 3 has a refund: 200 items generated', () => {
    for (const it of genItems(200, { tier: 3, level: 1 }, 103)) {
      expect([3, 4]).toContain(it.affixes.length);
      expect(it.affixes.some((a) => REFUND_IDS.includes(a.id))).toBe(true);
    }
  });

  test('Tier 4 carries a relic rule: 200 items generated', () => {
    const relicNames = RELICS.map((r) => r.name);
    for (const it of genItems(200, { tier: 4, level: 1 }, 104)) {
      expect([3, 4]).toContain(it.affixes.length);
      expect(it.effects).toHaveLength(1);
      expect(relicNames).toContain(it.name);
    }
  });

  test('Tiers 5 and 6 have sockets: tier 5 and tier 6 items generated', () => {
    for (const tier of [5, 6] as const) {
      for (const it of genItems(100, { tier, level: 1 }, 110 + tier)) {
        expect(it.sockets).toEqual({ lens: null, cue: null });
      }
    }
    for (const tier of [1, 2, 3, 4] as const) {
      for (const it of genItems(50, { tier, level: 1 }, 120 + tier)) expect(it.sockets).toBeNull();
    }
  });

  test('No affix twice: items of every tier, each affix allowed for its kind and class', () => {
    for (const tier of TIER_LIST) {
      for (const it of genItems(300, { tier, level: 1 }, 130 + tier)) {
        const ids = it.affixes.map((a) => a.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const a of it.affixes) {
          const def = AFFIX_BY_ID.get(a.id);
          expect(def, a.id).toBeDefined();
          expect(def?.kinds).toContain(it.kind);
          if (def?.classes) expect(def.classes).toContain(it.weaponClass);
        }
      }
    }
  });

  test('Tier is not colour alone: the tier name is in the description', () => {
    const rng = createRng(SEED);
    const inv = freshInv();
    for (const tier of TIER_LIST) {
      const it = generateItem(rng, inv, { tier, level: 1 });
      expect(describeItem(it).tierName).toBe(TIER_NAME_LIST[tier - 1]);
      expect(TIER_NAMES[tier]).toBe(TIER_NAME_LIST[tier - 1]);
    }
  });
});

/* ---------- Requirement: Affix groups and roll ranges ---------- */

describe('Affix groups and roll ranges', () => {
  const LEVEL1_RANGES: [string, string, number, number, number?][] = [
    ['flat damage', 'flat_damage', 2, 5],
    ['flat armour', 'flat_armor', 2, 4],
    ['flat move speed', 'flat_move_speed', 2, 4],
    ['damage percent', 'pct_damage', 5, 12],
    ['crit chance', 'crit_chance', 3, 8],
    ['crit damage', 'crit_damage', 10, 25],
    ['attack speed', 'attack_speed', 4, 10],
    ['retention', 'retention', 8, 20],
    ['caffeine', 'caffeine', 5, 12],
    ['dodge distance', 'dodge_distance', 5, 12],
    ['detection', 'detection', 1, 3],
    ['splatter', 'splatter', 8, 20],
    ['scrip find', 'scrip_find', 5, 12],
    ['stagger', 'stagger', 8, 18],
    ['leech', 'leech', 1, 3],
    ['dodge cooldown refund', 'cooldown_refund', 5, 12],
  ];

  /** Tier 4 covers every non-paradox group (including conditionals); rifles are added for the rifle-only conditional. */
  const level1Sample = () =>
    cached('t4', () => genItems(20000, { tier: 4, level: 1 }, 31)).concat(
      cached('t4rifle', () =>
        genItems(3000, { tier: 4, level: 1, kind: 'weapon', weaponClass: 'rifle' }, 32),
      ),
    );

  test('Affix ranges at level 1: every flat, plain and refund roll range', () => {
    const items = level1Sample();
    for (const [, id, lo, hi] of LEVEL1_RANGES) expectRange(valuesOf(items, id), lo, hi ?? 0);
  });

  test('Flat damage growth: maxima at levels 1, 10 and 20', () => {
    const maxAt = (tier: Tier, level: number) =>
      valuesOf(genItems(3000, { tier, level, kind: 'weapon' }, 200 + level), 'flat_damage').reduce(
        (a, b) => Math.max(a, b),
        0,
      );
    expect([1, 10, 20].map((level) => maxAt(3, level))).toEqual([5, 12, 19]);
    // A peak roll of Tier 2 goes up to a quarter higher.
    expect([1, 10, 20].map((level) => maxAt(2, level))).toEqual([6, 15, 24]);
  });

  test('Conditional and refund ranges: conditional affixes at level 1', () => {
    const items = level1Sample();
    expectRange(valuesOf(items, 'crit_vs_staggered'), 10, 22);
    expectRange(valuesOf(items, 'dmg_vs_elites'), 8, 18);
    expectRange(valuesOf(items, 'crit_still'), 12, 26);
    expectRange(valuesOf(items, 'armor_in_paint'), 3, 7);
    expectRange(valuesOf(items, 'speed_after_dodge'), 4, 9);
  });

  test('Value of a plain item: level 1 tier 3 with 3 affixes and calibration 0 is 82', () => {
    const rng = createRng(12);
    const inv = freshInv();
    let found: Item | undefined;
    for (let i = 0; i < 200 && !found; i++) {
      const it = generateItem(rng, inv, { tier: 3, level: 1, kind: 'chest' });
      if (it.affixes.length === 3) found = it;
    }
    expect(found, 'a tier 3 item with 3 affixes').toBeDefined();
    expect(found?.calibration).toBe(0);
    expect(found?.value).toBe(82);
  });

  test('Gems and brick: lens gem and cue core of tier 3 are worth 42, the prop brick is worth 0', () => {
    const rng = createRng(SEED);
    const inv = freshInv();
    expect(makeGem(rng, inv, 'lens', 1, 3, 'lens_sodium_overdrive').value).toBe(42);
    expect(makeGem(rng, inv, 'cue', 1, 3).value).toBe(42);
    expect(makePropBrick(rng, inv, 1).value).toBe(0);
  });
});

/* ---------- Requirement: Tier weights by level, source and Friction ---------- */

describe('Tier weights by level, source and Friction', () => {
  test('Lv 1-2 strictly lock drops to Common (Tier 1) regardless of source or Friction', () => {
    for (const level of [1, 2]) {
      expect(tierWeights({ level, elite: false, friction: 0 })).toEqual({
        1: 1,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
        6: 0,
      });
      expect(tierWeights({ level, elite: true, friction: 100, boss: true })).toEqual({
        1: 1,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
        6: 0,
      });
    }
    const items = itemsOf(rollMany(1000, { enemyKind: 'standin', elite: true, level: 2, friction: 100 }));
    expect(items).toHaveLength(1000);
    expect(items.every((i) => i.tier === 1)).toBe(true);
  });

  test('Character-level unlock thresholds: Uncommon at Lv 3, Rare at Lv 6, Epic at Lv 12, Legendary at Lv 18, Artifact at Lv 25', () => {
    const expectedMaxTier: [number, Tier][] = [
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
    ];
    for (const [level, maxTier] of expectedMaxTier) {
      const w = tierWeights({ level, elite: false, friction: 0 });
      for (const t of TIER_LIST) {
        if (t <= maxTier) expect(w[t], `level ${level} tier ${t}`).toBeGreaterThan(0);
        else expect(w[t], `level ${level} tier ${t}`).toBe(0);
      }
      expect(w[3], `Rare stays genuinely rare at level ${level}`).toBeLessThanOrEqual(0.12);
    }
  });

  test('Elite drops at Lv 25 follow the elite shares, not the better boss shares', () => {
    const eliteW = tierWeights({ level: 25, elite: true, friction: 0 });
    const bossW = tierWeights({ level: 25, elite: false, friction: 0, boss: true });
    expect(eliteW[1]).toBeGreaterThan(bossW[1]);
    expect(eliteW[2]).toBeLessThan(bossW[2]);
    const items = itemsOf(rollMany(10000, { enemyKind: 'standin', elite: true, level: 25 }));
    expectTierShares(
      items.map((i) => i.tier),
      TIER_LIST.map((t) => eliteW[t]),
    );
  });

  test('ten thousand rolls at every pre-Artifact ceiling stay in range', () => {
    const rng = createRng(SEED);
    for (const [level, cap] of [
      [1, 1],
      [3, 2],
      [6, 3],
      [12, 4],
      [18, 5],
    ] as const) {
      let max = 0;
      for (let i = 0; i < 10000; i++)
        max = Math.max(max, rollTier(rng, { level, friction: 100, elite: true }));
      expect(max).toBe(cap);
    }
  });
  test('Tier 6 is gated below Lv 25 and scales linearly with Friction at Lv 25+', () => {
    const rng = createRng(SEED);
    for (const level of [1, 24]) {
      let sixes = 0;
      for (let i = 0; i < 10_000; i++) {
        if (rollTier(rng, { level, elite: true, friction: 100 }) === 6) sixes++;
      }
      expect(sixes).toBe(0);
    }
    const base = tierWeights({ level: 25, elite: false, friction: 0 })[6];
    expect(base).toBeCloseTo(0.0004, 9);
    expect(tierWeights({ level: 25, elite: false, friction: 25 })[6]).toBeCloseTo(base * (1 + 25 * 0.015), 9);
    expect(tierWeights({ level: 25, elite: false, friction: 50 })[6]).toBeCloseTo(base * (1 + 50 * 0.015), 9);
    expect(tierWeights({ level: 25, elite: false, friction: 100 })[6]).toBeCloseTo(
      base * (1 + 100 * 0.015),
      9,
    );
  });

  test('Full Tier 1-6 distribution at Lv 25+ with Friction and elite drops', () => {
    const w = tierWeights({ level: 25, elite: false, friction: 100 });
    const total = TIER_LIST.reduce((s, t) => s + w[t], 0);
    expect(total).toBeCloseTo(1, 9);
    const rng = createRng(SEED);
    const rolled: Tier[] = [];
    for (let i = 0; i < 20000; i++) rolled.push(rollTier(rng, { level: 25, elite: false, friction: 100 }));
    expectTierShares(
      rolled,
      TIER_LIST.map((t) => w[t]),
    );

    const eliteW = tierWeights({ level: 30, elite: true, friction: 50 });
    const eliteRolled: Tier[] = [];
    for (let i = 0; i < 20000; i++) eliteRolled.push(rollTier(rng, { level: 30, elite: true, friction: 50 }));
    expectTierShares(
      eliteRolled,
      TIER_LIST.map((t) => eliteW[t]),
    );
  });

  test('Boss kill uses elite weights: the Understudy drops with elite weights at Lv 25', () => {
    const eliteW = tierWeights({ level: 25, elite: true, friction: 0 });
    const items = itemsOf(rollMany(10000, { enemyKind: 'understudy', elite: true, level: 25 }));
    expectTierShares(
      items.map((i) => i.tier),
      TIER_LIST.map((t) => eliteW[t]),
    );
  });
});

/* ---------- Requirement: Drop tables per enemy kind ---------- */

describe('Drop tables per enemy kind', () => {
  test('Table values: scrip, item, stim, tape chances and tier rolls per kind', () => {
    const table = Object.fromEntries(
      KINDS.map((k) => {
        const e = DROP_TABLE[k];
        return [
          k,
          {
            scrip: e.scrip,
            item: Math.round(e.item * 100),
            stim: Math.round(e.stim * 100),
            tape: Math.round(e.tape * 100),
            tierRolls: e.tierRolls,
          },
        ];
      }),
    );
    expect(table).toEqual({
      standin: { scrip: [2, 5], item: 8, stim: 3, tape: 5, tierRolls: 1 },
      drone: { scrip: [3, 7], item: 12, stim: 4, tape: 12, tierRolls: 1 },
      enforcer: { scrip: [5, 10], item: 20, stim: 6, tape: 10, tierRolls: 1 },
      heretic: { scrip: [4, 9], item: 30, stim: 6, tape: 8, tierRolls: 2 },
      runner: { scrip: [2, 6], item: 10, stim: 5, tape: 6, tierRolls: 1 },
      understudy: { scrip: [6, 12], item: 25, stim: 8, tape: 10, tierRolls: 1 },
    });
  });

  test('Elite adjustments: scrip x2.5, items always, stim +15, tape +30 points, tape doubles', () => {
    const N = 20000;
    const normal = rollMany(N, { enemyKind: 'standin' });
    const elite = rollMany(N, { enemyKind: 'standin', elite: true });
    const eliteScrip = elite.flatMap((r) => r.filter((d) => d.what === 'scrip').map((d) => d.amount));
    const normalScrip = normal.flatMap((r) => r.filter((d) => d.what === 'scrip').map((d) => d.amount));
    expect(Math.min(...eliteScrip)).toBe(5);
    expect(Math.max(...eliteScrip)).toBe(14);
    expect(Math.min(...normalScrip)).toBe(2);
    expect(Math.max(...normalScrip)).toBe(5);
    expect(elite.every((r) => r.some((d) => d.what === 'item'))).toBe(true);
    expectWithin5Sigma(countWhat(elite, 'stim'), N, 0.03 + 0.15);
    expectWithin5Sigma(countWhat(elite, 'tape'), N, 0.05 + 0.3);
    const normalLv3 = amountsOf(rollMany(N, { enemyKind: 'standin', level: 3 }), 'tape');
    const eliteLv3 = amountsOf(rollMany(N, { enemyKind: 'standin', level: 3, elite: true }), 'tape');
    expect([...normalLv3]).toEqual([3]);
    expect([...eliteLv3]).toEqual([5]);
  });

  test('Scrip always drops: 100 enemies of any kind each leave scrip of at least 1', () => {
    for (const kind of KINDS) {
      for (const roll of rollMany(100, { enemyKind: kind }, 300 + KINDS.indexOf(kind))) {
        const scrip = roll.filter((d) => d.what === 'scrip');
        expect(scrip.length).toBeGreaterThan(0);
        expect(scrip.every((d) => d.amount >= 1)).toBe(true);
      }
    }
  });

  test('Stand-in item rate: 20000 level 1 stand-ins at Compliance 0 drop about 1600 items', () => {
    const rolls = rollMany(20000, { enemyKind: 'standin' });
    expectWithin5Sigma(countWhat(rolls, 'item'), 20000, 0.08);
  });

  test('Elite always drops an item: 100 elites of any kind each leave an item', () => {
    for (const kind of KINDS) {
      for (const roll of rollMany(100, { enemyKind: kind, elite: true }, 400 + KINDS.indexOf(kind))) {
        expect(roll.some((d) => d.what === 'item')).toBe(true);
      }
    }
  });

  test('Heretic rolls twice: tier shares at Lv 25 against a single roll', () => {
    const w = tierWeights({ level: 25, elite: false, friction: 0 });
    const maxOfTwoProbs: number[] = [];
    let prevCdf = 0;
    for (const t of TIER_LIST) {
      const cdf = prevCdf + w[t];
      maxOfTwoProbs.push(cdf * cdf - prevCdf * prevCdf);
      prevCdf = cdf;
    }
    const items = itemsOf(rollMany(20000, { enemyKind: 'heretic', level: 25 }));
    expectTierShares(
      items.map((i) => i.tier),
      maxOfTwoProbs,
    );
  });

  test('Scrip scaling: level 3 elite stand-in with Scrip found +10 percent is 7 to 23', () => {
    const scrip = rollMany(2000, { enemyKind: 'standin', elite: true, level: 3, scripPct: 10 }).flatMap((r) =>
      r.filter((d) => d.what === 'scrip').map((d) => d.amount),
    );
    expect(Math.min(...scrip)).toBeGreaterThanOrEqual(7);
    expect(Math.max(...scrip)).toBeLessThanOrEqual(23);
  });

  test('Tape amount: non-elite at levels 1 and 3, elite at level 3 give 2, 3 and 5', () => {
    const n = 20000;
    expect([...amountsOf(rollMany(n, { enemyKind: 'standin', level: 1 }), 'tape')]).toEqual([2]);
    expect([...amountsOf(rollMany(n, { enemyKind: 'standin', level: 3 }), 'tape')]).toEqual([3]);
    expect([...amountsOf(rollMany(n, { enemyKind: 'standin', level: 3, elite: true }), 'tape')]).toEqual([5]);
  });

  test('Items carry the enemy level: a level 8 enemy drops level 8 items', () => {
    for (let characterLevel = 1; characterLevel <= 30; characterLevel++) {
      const items = itemsOf(rollMany(500, { enemyKind: 'standin', elite: true, level: 8, characterLevel }));
      expect(items.length).toBeGreaterThan(0);
      expect(
        items.every((i) => i.level === 8),
        String(characterLevel),
      ).toBe(true);
    }
  });
});

/* ---------- Requirement: Compliance boosts item chance ---------- */

describe('Compliance boosts item chance', () => {
  test('Multiplier values: stand-in item chance 8.0, 9.0, 10.0 and 12.0 percent at Compliance 0, 25, 50, 100', () => {
    for (const [compliance, p] of [
      [0, 0.08],
      [25, 0.09],
      [50, 0.1],
      [100, 0.12],
    ] as const) {
      const rolls = rollMany(20000, { enemyKind: 'standin', compliance });
      expectWithin5Sigma(countWhat(rolls, 'item'), 20000, p);
    }
  });

  test('Cap at certainty: a heretic at Compliance 1000 (chance 0.3 times 6) drops an item every time', () => {
    const rolls = rollMany(2000, { enemyKind: 'heretic', compliance: 1000 });
    expect(rolls.every((r) => r.some((d) => d.what === 'item'))).toBe(true);
  });

  test('Elites unaffected: elites drop an item at Compliance 0 and at Compliance 100', () => {
    for (const compliance of [0, 100]) {
      const rolls = rollMany(200, { enemyKind: 'standin', elite: true, compliance });
      expect(rolls.every((r) => r.some((d) => d.what === 'item'))).toBe(true);
    }
  });
});

/* ---------- Requirement: Item kinds, bases and exotics ---------- */

describe('Item kinds, bases and exotics', () => {
  test('Weapon bases: damage of every halberd, baton, shotgun, rifle and Prop-Tool base at level 1 tier 1', () => {
    const damage: [string, number, string][] = [
      ['rebar_halberd', 24, 'Rebar'],
      ['conduit_halberd', 27, 'Pipe'],
      ['boom_halberd', 22, 'Speaker'],
      ['shock_baton', 9, 'Shock'],
      ['taped_shocker', 8, 'Stun Baton'],
      ['cable_truncheon', 10, 'Cable Baton'],
      ['pneumatic_shotgun', 14, 'Pneumatic'],
      ['slurry_shotgun', 12, 'Slurry Shotgun'],
      ['telephoto_rifle', 32, 'Scoped'],
      ['longlens_rifle', 36, 'Sniper'],
      ['leaky_floodlight', 11, 'Floodlight'],
      ['rigged_megaphone', 13, 'Megaphone'],
    ];
    for (const [id, dmg, word] of damage) {
      expect(scaledBaseStats(baseOf(id), 1, 1).damage, id).toBe(dmg);
      expect(baseOf(id).name, id).toContain(word);
    }
  });

  test('Armour bases: armour, retention and caffeine of every head, chest, glove, boot and lanyard base', () => {
    const expected: [string, Record<string, number>][] = [
      ['plastic_visor', { armor: 3 }],
      ['ranging_optic', { armor: 2 }],
      ['safety_goggles', { armor: 4 }],
      ['utility_coat', { armor: 8, retention: 20 }],
      ['kevlar_rig', { armor: 12, retention: 10 }],
      ['hivis_vest', { armor: 5, retention: 35 }],
      ['work_grips', { armor: 2 }],
      ['rigging_gloves', { armor: 3 }],
      ['foam_mitts', { armor: 1 }],
      ['rubber_treads', { armor: 3 }],
      ['steel_toe_treads', { armor: 5 }],
      ['slurry_waders', { armor: 4 }],
      ['visitor_pass', { armor: 1 }],
      ['press_credentials', { retention: 15 }],
      ['unpaid_intern', { retention: 10, caffeine: 5 }],
    ];
    for (const [id, stats] of expected) {
      expect(scaledBaseStats(baseOf(id), 1, 1), id).toMatchObject(stats);
    }
  });

  test('Kind weights: about 3000 of 10000 random items are weapons', () => {
    const items = genItems(10000, { level: 1 }, 501);
    expectWithin5Sigma(items.filter((i) => i.kind === 'weapon').length, 10000, 0.3);
  });

  test('Relic at tier 4: exactly one effect (cardboard_decoy or static_debt) and a relic name', () => {
    const relicNames = RELICS.map((r) => r.name);
    for (const it of genItems(200, { tier: 4, level: 1 }, 502)) {
      expect(it.effects).toHaveLength(1);
      expect(['cardboard_decoy', 'static_debt']).toContain(it.effects[0]);
      expect(relicNames).toContain(it.name);
    }
  });

  test('Exotics are rare: 1000 tier 1 to 3 weapons without the exotic flag include no Prop-Tool', () => {
    const rng = createRng(503);
    const inv = freshInv();
    const tiers: Tier[] = [1, 2, 3];
    for (let i = 0; i < 1000; i++) {
      const it = generateItem(rng, inv, { tier: tiers[i % 3] as Tier, level: 1, kind: 'weapon' });
      expect(it.weaponClass).not.toBe('proptool');
    }
  });

  test('Exotic share at tier 5: about 11 percent of 10000 tier 5 weapon classes are Prop-Tools', () => {
    const items = genItems(10000, { tier: 5, level: 1, kind: 'weapon' }, 504);
    expectWithin5Sigma(items.filter((i) => i.weaponClass === 'proptool').length, 10000, 0.5 / 4.5);
  });
});

/* ---------- Requirement: Rig Frames and sockets ---------- */

describe('Rig Frames and sockets', () => {
  test('Gem stats: Glare Lens, Triple Strike Lens, Cyan, Bleach, Freeze Dodge Cue, Cardboard Pack Cue, Exploding Decoy Cue, Void Tile Cue at levels 1, 10, 30', () => {
    const rng = createRng(SEED);
    const inv = freshInv();
    const cases: [string, 'lens' | 'cue', string, [number, number, number]][] = [
      ['lens_sodium_overdrive', 'lens', 'damagePct', [5, 10, 20]],
      ['lens_chromatic_shearing', 'lens', 'critPct', [3, 5, 9]],
      ['lens_industrial_cyan', 'lens', 'damagePct', [4, 8, 16]],
      ['lens_monochrome_bleach', 'lens', 'damagePct', [4, 8, 16]],
      ['cue_missed_mark', 'cue', 'cooldownPct', [4, 7, 13]],
      ['cue_budget_cut', 'cue', 'cooldownPct', [3, 6, 12]],
      ['cue_second_take', 'cue', 'cooldownPct', [3, 6, 12]],
      ['cue_cut_to_black', 'cue', 'critPct', [3, 5, 9]],
    ];
    for (const [id, kind, key, [l1, l10, l30]] of cases) {
      expect(makeGem(rng, inv, kind, 1, 3, id).stats[key as 'damagePct'], `${id} lv1`).toBe(l1);
      expect(makeGem(rng, inv, kind, 10, 3, id).stats[key as 'damagePct'], `${id} lv10`).toBe(l10);
      expect(makeGem(rng, inv, kind, 30, 3, id).stats[key as 'damagePct'], `${id} lv30`).toBe(l30);
    }
  });

  test('Frame gets its sockets: a tier 5 chest has an empty lens and an empty cue', () => {
    const frame = generateItem(createRng(SEED), freshInv(), { tier: 5, level: 1, kind: 'chest' });
    expect(frame.sockets).toEqual({ lens: null, cue: null });
  });

  test('Gem adds its stat: a level 1 Glare Lens socketed in an equipped frame adds 5 damage percent', () => {
    const rng = createRng(SEED);
    const i = freshInv();
    const frame = generateItem(rng, i, { tier: 5, level: 1, kind: 'chest' });
    i.equipped.chest = frame;
    const gem = makeGem(rng, i, 'lens', 1, 3, 'lens_sodium_overdrive');
    i.items.push(gem);
    const before = sheet(i.equipped).damagePct ?? 0;
    const cmd: Command = { type: 'socket', frameId: frame.id, gemId: gem.id };
    expect(applyEconomyCommand(cmd, econ(i))).toBe(true);
    expect(frame.sockets?.lens?.id).toBe(gem.id);
    expect((sheet(i.equipped).damagePct ?? 0) - before).toBe(5);
  });

  test('Bag frames do nothing: a frame with a socketed gem in the bag leaves the sheet unchanged', () => {
    const rng = createRng(SEED);
    const i = freshInv();
    const before = sheet(i.equipped);
    const frame = generateItem(rng, i, { tier: 5, level: 1, kind: 'chest' });
    frame.sockets = { lens: makeGem(rng, i, 'lens', 1, 3, 'lens_sodium_overdrive'), cue: null };
    i.items.push(frame);
    expect(sheet(i.equipped)).toEqual(before);
  });

  test('Wrong socket: a cue core goes to the cue socket and never the lens socket', () => {
    const rng = createRng(SEED);
    const i = freshInv();
    const frame = generateItem(rng, i, { tier: 5, level: 1, kind: 'boots' });
    i.items.push(frame);
    const cue = makeGem(rng, i, 'cue', 1, 3, 'cue_budget_cut');
    i.items.push(cue);
    expect(applyEconomyCommand({ type: 'socket', frameId: frame.id, gemId: cue.id }, econ(i))).toBe(true);
    expect(frame.sockets?.lens).toBeNull();
    expect(frame.sockets?.cue?.id).toBe(cue.id);
  });
});

/* ---------- Requirement: Tier 6 paradox rules ---------- */

describe('Tier 6 paradox rules', () => {
  /** Tier 6 items spread over every kind, plus rifles for the rifle-only paradox. */
  const paradoxSample = () =>
    cached('t6', () => [
      ...genItems(3000, { tier: 6, level: 1, kind: 'weapon' }, 601),
      ...genItems(3000, { tier: 6, level: 1, kind: 'weapon', weaponClass: 'rifle' }, 602),
      ...genItems(2000, { tier: 6, level: 1, kind: 'gloves' }, 603),
      ...genItems(2000, { tier: 6, level: 1, kind: 'head' }, 604),
      ...genItems(2000, { tier: 6, level: 1, kind: 'chest' }, 605),
      ...genItems(2000, { tier: 6, level: 1, kind: 'boots' }, 606),
      ...genItems(2000, { tier: 6, level: 1, kind: 'lanyard' }, 607),
    ]);

  test('Paradox count: 1 or 2 paradox affixes and 5 or 6 affixes in total, over 200 tier 6 items', () => {
    for (const it of genItems(200, { tier: 6, level: 1 }, 610)) {
      const paradox = it.affixes.filter((a) => a.paradox).length;
      expect([1, 2]).toContain(paradox);
      expect([5, 6]).toContain(it.affixes.length);
    }
  });

  test('Paradox ranges at level 1: splatter, damage, crit damage, crit still, attack speed, retention, armour and leech', () => {
    const items = paradoxSample();
    expectRange(valuesOf(items, 'paradox_splatter'), 160, 280);
    expectRange(valuesOf(items, 'paradox_damage'), 24, 42);
    expectRange(valuesOf(items, 'paradox_crit_damage'), 50, 88, 1);
    expectRange(valuesOf(items, 'paradox_still'), 120, 210);
    expectRange(valuesOf(items, 'paradox_attack_speed'), 20, 35);
    expectRange(valuesOf(items, 'paradox_retention'), 40, 70);
    expectRange(valuesOf(items, 'paradox_armor'), 8, 14);
    expectRange(valuesOf(items, 'paradox_leech'), 6, 11, 1);
  });

  test('Paradox ranges at level 1: move speed 18 to 32', () => {
    expectRange(valuesOf(paradoxSample(), 'paradox_move'), 18, 32, 1);
  });

  test('Paradox beats the ordinary cap: a level 1 paradox damage roll is 24 to 42, the ordinary maximum is 12', () => {
    const values = valuesOf(paradoxSample(), 'paradox_damage');
    expect(AFFIX_BY_ID.get('pct_damage')?.max).toBe(12);
    expect(values.every((v) => v > 12)).toBe(true);
    expectRange(values, 24, 42);
  });

  test('Ordinary affixes stay capped: level 1 non-paradox flat damage affixes never exceed 5', () => {
    const items = [3, 4, 5, 6].flatMap((tier) =>
      genItems(500, { tier: tier as Tier, level: 1, kind: 'weapon' }, 620 + tier),
    );
    const values = valuesOf(items, 'flat_damage');
    expect(values.length).toBeGreaterThan(200);
    expect(values.every((v) => v <= 5)).toBe(true);
    // Only a peak roll of Tier 2 exceeds it, by one at this level.
    const peaks = valuesOf(genItems(2000, { tier: 2, level: 1, kind: 'weapon' }, 620), 'flat_damage');
    expect(Math.max(...peaks)).toBe(6);
  });

  test('Paradox survives a reroll: a rerolled paradox affix is another paradox affix', () => {
    const rng = createRng(SEED);
    const inv = freshInv();
    let rerolled = 0;
    for (let n = 0; n < 300; n++) {
      const it = generateItem(rng, inv, { tier: 6, level: 1 });
      const idx = it.affixes.findIndex((a) => a.paradox);
      if (idx < 0 || !rerollAffix(rng, it, idx)) continue;
      rerolled++;
      expect(it.affixes[idx]?.paradox).toBe(true);
      expect(groupOf(it.affixes[idx]?.id ?? '')).toBe('paradox');
    }
    expect(rerolled).toBeGreaterThan(50);
  });
});

/* ---------- Requirement: Redaction drops ---------- */

describe('Redaction drops', () => {
  test('Chance table: per normal and elite kill at Friction 10, 40 and 100 (2.5, 10, 25 and 7.5, 30, 75 percent), amounts 1, 2, 3', () => {
    const N = 10000;
    for (const [friction, amount] of [
      [10, 1],
      [40, 2],
      [100, 3],
    ] as const) {
      const normal = rollMany(N, { enemyKind: 'standin', friction });
      expectWithin5Sigma(countWhat(normal, 'redaction'), N, (friction / 100) * 0.25);
      expect([...amountsOf(normal, 'redaction')]).toEqual([amount]);
      const elite = rollMany(N, { enemyKind: 'standin', friction, elite: true });
      expectWithin5Sigma(countWhat(elite, 'redaction'), N, (friction / 100) * 0.25 * 3);
    }
  });

  test('No Friction no Redactions: 5000 enemies die at Friction 0', () => {
    for (const kind of KINDS) {
      expect(countWhat(rollMany(800, { enemyKind: kind }, 700), 'redaction')).toBe(0);
      expect(countWhat(rollMany(200, { enemyKind: kind, elite: true }, 701), 'redaction')).toBe(0);
    }
  });

  test('Amount steps: Friction 39, 40 and 80 give 1, 2 and 3 Redactions', () => {
    const at = (friction: number) => [
      ...amountsOf(rollMany(10000, { enemyKind: 'standin', friction }), 'redaction'),
    ];
    expect(at(39)).toEqual([1]);
    expect(at(40)).toEqual([2]);
    expect(at(80)).toEqual([3]);
  });

  test('Camera post: breaking one at Friction 0 leaves one Redaction drop', () => {
    const sim = refSim();
    if (!sim.world.query(PropEntity).some((e) => must(e.get(PropEntity)).kind === 'camera_post'))
      spawnProps(sim);
    const post = sim.world.query(PropEntity).find((e) => must(e.get(PropEntity)).kind === 'camera_post');
    expect(post, 'a camera post in the reference arena').toBeDefined();
    const redactions = () =>
      sim.world.query(Drop).filter((e) => must(e.get(Drop)).what === 'redaction').length;
    const before = redactions();
    breakProp(sim, must(post));
    expect(redactions() - before).toBe(1);
  });
});

/* ---------- Requirement: Pickup, scatter and bag limits ---------- */

describe('Pickup, scatter and bag limits', () => {
  test('Pickup delay: a scrip drop beside the player is picked up no earlier than 14 steps after it landed', () => {
    const sim = refSim();
    const p = playerPos(sim);
    const [d] = spawnDrops(sim, p.x, p.z, [{ what: 'scrip', amount: 3, tier: 0, item: null }]);
    const drop = must(d);
    let steps = 0;
    while (sim.world.has(drop) && steps < 60) {
      run(sim, actions(), 1);
      steps++;
    }
    expect(sim.world.has(drop)).toBe(false);
    expect(steps).toBeGreaterThanOrEqual(14);
  });

  test('Magnet radius: a scrip drop 2.4 m away with detection 0 is collected, at 2.6 m it is not', () => {
    const near = refSim();
    const scrip0 = inv(near).currencies.scrip;
    const [dn] = spawnDrops(near, playerPos(near).x, playerPos(near).z, [
      { what: 'scrip', amount: 9, tier: 0, item: null },
    ]);
    const dpn = must(must(dn).get(Position));
    placePlayer(near, dpn.x + 2.4, dpn.z);
    run(near, actions(), 25);
    expect(inv(near).currencies.scrip).toBe(scrip0 + 9);

    const far = refSim();
    const scrip1 = inv(far).currencies.scrip;
    const [df] = spawnDrops(far, playerPos(far).x, playerPos(far).z, [
      { what: 'scrip', amount: 9, tier: 0, item: null },
    ]);
    const dpf = must(must(df).get(Position));
    placePlayer(far, dpf.x + 2.6, dpf.z);
    run(far, actions(), 25);
    expect(inv(far).currencies.scrip).toBe(scrip1);
    expect(far.world.has(must(df))).toBe(true);
  });

  test('Detection widens the magnet: detection 3 (adds 0.3 m) collects a scrip drop 2.7 m away', () => {
    const sim = refSim();
    const rng = createRng(SEED);
    const i = inv(sim);
    i.equipped.head = generateItem(rng, i, { tier: 1, level: 1, kind: 'head', base: 'ranging_optic' });
    i.equipped.lanyard = generateItem(rng, i, {
      tier: 1,
      level: 1,
      kind: 'lanyard',
      base: 'press_credentials',
    });
    refreshStats(sim);
    expect(sim.p.stats.detection).toBe(3);
    const scrip0 = i.currencies.scrip;
    const [d] = spawnDrops(sim, playerPos(sim).x, playerPos(sim).z, [
      { what: 'scrip', amount: 4, tier: 0, item: null },
    ]);
    const dp = must(must(d).get(Position));
    placePlayer(sim, dp.x + 2.7, dp.z);
    run(sim, actions(), 25);
    expect(i.currencies.scrip).toBe(scrip0 + 4);
  });

  test('UI Clarity text states the pickup reach it really adds', () => {
    const sim = refSim();
    const i = inv(sim);
    const lanyard = generateItem(createRng(SEED), i, {
      tier: 1,
      level: 1,
      kind: 'lanyard',
      base: 'press_credentials',
    });
    lanyard.stats = { detection: 4 };
    i.equipped.lanyard = lanyard;
    refreshStats(sim);
    const line = describeItem(lanyard).lines.find((l) => l.includes('UI Clarity'));
    const metres = Number(line?.match(/\(\+([\d.]+) m pickup reach\)/)?.[1]);
    expect(metres).toBe(0.4);
    const collectedAt = (distance: number) => {
      const before = i.currencies.scrip;
      const [d] = spawnDrops(sim, playerPos(sim).x, playerPos(sim).z, [
        { what: 'scrip', amount: 4, tier: 0, item: null },
      ]);
      const dp = must(must(d).get(Position));
      placePlayer(sim, dp.x + distance, dp.z);
      run(sim, actions(), 25);
      return i.currencies.scrip > before;
    };
    expect(collectedAt(2.5 + metres + 0.05)).toBe(false);
    expect(collectedAt(2.5 + metres - 0.05)).toBe(true);
  });

  test('Full bag leaves items: an item drop stays on the floor while a scrip drop beside it is collected', () => {
    const sim = refSim();
    const i = inv(sim);
    while (i.items.length < 40) i.items.push(generateItem(createRng(i.items.length), i, { level: 1 }));
    const item = generateItem(createRng(SEED), i, { level: 1, kind: 'head', tier: 1 });
    const p = playerPos(sim);
    const [di] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 1, item }]);
    const dp = must(must(di).get(Position));
    const scrip0 = i.currencies.scrip;
    spawnDrops(sim, dp.x, dp.z, [{ what: 'scrip', amount: 6, tier: 0, item: null }]);
    placePlayer(sim, dp.x, dp.z);
    run(sim, actions(), 40);
    expect(sim.world.has(must(di))).toBe(true);
    expect(i.items.length).toBe(40);
    expect(i.currencies.scrip).toBe(scrip0 + 6);
  });

  test('Stims cap at five: a stim drop stays on the floor when the player holds 5', () => {
    const sim = refSim();
    inv(sim).stims = 5;
    const p = playerPos(sim);
    const [d] = spawnDrops(sim, p.x, p.z, [{ what: 'stim', amount: 1, tier: 0, item: null }]);
    placePlayer(sim, must(must(d).get(Position)).x, must(must(d).get(Position)).z);
    run(sim, actions(), 30);
    expect(inv(sim).stims).toBe(5);
    expect(sim.world.has(must(d))).toBe(true);
  });

  test('Dropped item is not re-taken automatically: it requires manual pickup when returning', () => {
    const sim = refSim();
    addBagKit(sim.rng.loot, inv(sim));
    const i = inv(sim);
    const it = must(i.items[0]);
    const onFloor = () => sim.world.query(Drop).find((e) => must(e.get(Drop)).item?.id === it.id);
    run(sim, actions({ commands: [{ type: 'drop', itemId: it.id }] }), 1);
    run(sim, actions(), 60);
    expect(i.items.some((x) => x.id === it.id)).toBe(false);
    const floor = must(onFloor());
    const dp = must(floor.get(Position));
    const away = { x: dp.x > 12 ? dp.x - 4.5 : dp.x + 4.5, z: dp.z };
    run(sim, actions({ moveTo: away }), 240);
    const pp = playerPos(sim);
    expect(Math.hypot(pp.x - dp.x, pp.z - dp.z)).toBeGreaterThan(3.2);
    run(sim, actions({ moveTo: { x: dp.x, z: dp.z } }), 240);
    expect(i.items.some((x) => x.id === it.id)).toBe(false);
    run(sim, actions({ commands: [{ type: 'pickup_item' }] }), 1);
    expect(i.items.some((x) => x.id === it.id)).toBe(true);
  });
});

/* ---------- Requirement: Starter kit ---------- */

describe('Starter kit', () => {
  test('New run inventory: equipped weapon is the Rebar Hammer base, everything else is empty', () => {
    const sim = refSim();
    const i = inv(sim);
    expect(i.equipped.weapon?.base).toBe('rebar_halberd');
    expect(Object.values(i.equipped).filter(Boolean)).toHaveLength(1);
    expect(i.items).toHaveLength(0);
    expect(i.stims).toBe(0);
    expect(i.currencies.scrip).toBe(0);
  });

  test('New run inventory: the equipped weapon is displayed as Rebar Hammer', () => {
    expect(inv(refSim()).equipped.weapon?.name).toBe('Rebar Hammer');
  });

  test('Stim floor in the hub: arriving in the hub with 0 stims gives 2', () => {
    const sim = refSim();
    inv(sim).stims = 0;
    expect(travel(sim, 'hub')).toBe(true);
    expect(runState(sim).scene).toBe('hub');
    expect(inv(sim).stims).toBe(2);
  });

  test('Stim floor does not remove: arriving in the hub with 4 stims leaves 4', () => {
    const sim = refSim();
    inv(sim).stims = 4;
    expect(travel(sim, 'hub')).toBe(true);
    expect(inv(sim).stims).toBe(4);
  });
});
