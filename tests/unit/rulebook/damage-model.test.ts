import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { applyEconomyCommand, type EconomyCtx } from '../../../src/sim/economy';
import { calibratedStats, generateItem, sheet } from '../../../src/sim/items';
import { AFFIX_BY_ID } from '../../../src/sim/items/affixes';
import { unequip } from '../../../src/sim/items/inventory';
import { conditionalStats } from '../../../src/sim/items/stats';
import {
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  type Stats,
  type Tier,
  type WeaponClass,
} from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { damageEnemy, enemyDamage, hurtPlayer, wakePack } from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import { paintCell } from '../../../src/sim/systems/paint';
import { weaponDamage } from '../../../src/sim/systems/player';
import { explosionStep } from '../../../src/sim/systems/props';
import { DODGE, ENEMY_STATS, RIFLE_STILL, SHEARING, STATIC_DEBT, WEAPONS } from '../../../src/sim/tuning';
import { Paint, type SimEvent } from '../../../src/sim/world/events';
import { Enemy, Health, Player, Position, Projectile, Run } from '../../../src/sim/world/traits';
import {
  actions,
  inv,
  must,
  ofType,
  player,
  playerRec,
  refSim,
  run,
  runState,
  spawn,
  tick,
} from '../sim/helpers';

/* ---------- helpers: every sim is seeded and advanced through the real step loop ---------- */

type Foe = Entity;

const fresh = (seed = 7): SimInternal => refSim(seed);

/** Empties every equipment slot and refreshes the stat sheet. */
function bareHands(sim: SimInternal): void {
  const eq = inv(sim).equipped;
  for (const slot of ITEM_SLOTS) eq[slot] = null;
  refreshStats(sim);
}

/** A generated item from the real generator, with its random affixes removed so only base stats count. */
function plainItem(sim: SimInternal, base: string, kind: ItemSlot, tier: Tier, level: number): Item {
  const it = generateItem(sim.rng.loot, inv(sim), { base, kind, tier, level });
  it.affixes = [];
  return it;
}

/** A hand-built item. */
function blank(p: Partial<Item> & Pick<Item, 'kind'>): Item {
  return {
    id: 0,
    base: 'test_item',
    name: 'Test item',
    tier: 1,
    level: 1,
    weaponClass: null,
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 0,
    ...p,
  } as Item;
}

/** Puts an item in its slot and refreshes the stat sheet, as equipping does. */
function wear(sim: SimInternal, item: Item): Item {
  item.id = inv(sim).nextId++;
  inv(sim).equipped[item.kind as ItemSlot] = item;
  refreshStats(sim);
  return item;
}

function weapon(sim: SimInternal, weaponClass: WeaponClass, stats: Stats, extra: Partial<Item> = {}): Item {
  return wear(sim, blank({ kind: 'weapon', weaponClass, base: `test_${weaponClass}`, stats, ...extra }));
}

function setPlayer(sim: SimInternal, patch: Partial<ReturnType<typeof playerRec>>): void {
  const pe = player(sim);
  const P = must(pe.get(Player));
  Object.assign(P, patch);
  pe.set(Player, P);
}

function setRunLevel(sim: SimInternal, level: number): void {
  const r = runState(sim);
  r.level = level;
  sim.world.set(Run, r);
}

/** An enemy that cannot die during the test. */
function tough(e: Foe): Foe {
  e.set(Health, { hp: 1_000_000, max: 1_000_000 });
  return e;
}

const enemyOf = (e: Foe) => must(e.get(Enemy));

/** Writes fields of an enemy's Enemy trait back to the entity (trait reads return copies). */
function patchEnemy(e: Foe, patch: Partial<ReturnType<typeof enemyOf>>): void {
  const E = enemyOf(e);
  Object.assign(E, patch);
  e.set(Enemy, E);
}
const hpOf = (e: Foe) => must(e.get(Health)).hp;

/** Hit with no crit, knockback or stagger unless given. */
function plainHit(
  sim: SimInternal,
  e: Foe,
  raw: number,
  extra: { stagger?: number; leech?: boolean; knockback?: number; armorShare?: number } = {},
): number {
  return damageEnemy(sim, e, raw, {
    crit: false,
    armorShare: extra.armorShare,
    dirX: 1,
    dirZ: 0,
    knockback: extra.knockback ?? 0,
    stagger: extra.stagger ?? 0,
    leech: extra.leech,
  });
}

function critHit(sim: SimInternal, e: Foe, raw: number): number {
  return damageEnemy(sim, e, raw, { crit: true, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
}

const hitEvents = (sim: SimInternal) =>
  sim.events.filter((ev): ev is Extract<SimEvent, { type: 'hit' }> => ev.type === 'hit');

/** Amount of the last hit event, after the last call to the sim. */
function lastHitAmount(sim: SimInternal): number {
  const hits = hitEvents(sim);
  return hits[hits.length - 1]?.amount ?? Number.NaN;
}

/** Damage the player takes from a raw hit with the given armour, starting from full health. */
function hurtAmount(sim: SimInternal, raw: number, armor: number): number {
  sim.p.stats.armor = armor;
  player(sim).set(Health, { hp: 100, max: 100 });
  setPlayer(sim, { iframes: 0 });
  sim.events.length = 0;
  // As a tick, so the grace period after a heavy hit does not hide the next one.
  hurtPlayer(sim, raw, 0, 0, 0, null, { tick: true });
  const hits = sim.events.filter(
    (e): e is Extract<SimEvent, { type: 'hit' }> => e.type === 'hit' && e.player,
  );
  return hits[hits.length - 1]?.amount ?? Number.NaN;
}

/** Share of plain hits (raw 10) that come out critical: a crit is 17.5 on this hit. */
function critShare(sim: SimInternal, n: number): number {
  const foe = tough(spawn(sim, 'standin', 6, 6));
  let crits = 0;
  for (let i = 0; i < n; i++) {
    if (critHit(sim, foe, 10) > 15) crits++;
  }
  return crits / n;
}

/** Player swings at a point in front of them. Returns every event with its tick. */
function swing(sim: SimInternal, tx: number, tz: number) {
  const first = run(sim, actions({ attack: true, aimX: tx, aimZ: tz }), 1);
  return [...first, ...run(sim, actions(), 60)];
}

/** Five sigma band for a count out of n with success chance p. */
function fiveSigma(n: number, p: number): number {
  return 5 * Math.sqrt(n * p * (1 - p));
}

/* ---------- Requirement: Item base stats scale with level and tier ---------- */

describe('Requirement: Item base stats scale with level and tier', () => {
  test('Level one tier one is the base', () => {
    const sim = fresh();
    expect(plainItem(sim, 'rebar_halberd', 'weapon', 1, 1).stats.damage).toBe(24);
  });

  test('Level and tier multiply', () => {
    const sim = fresh();
    // 24 times 1.72 times 1.32 = 54.49, rounded to 54
    expect(plainItem(sim, 'rebar_halberd', 'weapon', 3, 5).stats.damage).toBe(54);
  });

  test('Worked values', () => {
    const sim = fresh();
    const rows: {
      base: string;
      kind: ItemSlot;
      level: number;
      stat: 'damage' | 'armor';
      values: number[];
    }[] = [
      { base: 'rebar_halberd', kind: 'weapon', level: 1, stat: 'damage', values: [24, 32, 45, 56] },
      { base: 'utility_coat', kind: 'chest', level: 1, stat: 'armor', values: [8, 11, 15, 19] },
      { base: 'rebar_halberd', kind: 'weapon', level: 5, stat: 'damage', values: [41, 54, 78, 97] },
      { base: 'shock_baton', kind: 'weapon', level: 5, stat: 'damage', values: [15, 20, 29, 36] },
      { base: 'rebar_halberd', kind: 'weapon', level: 10, stat: 'damage', values: [63, 83, 118, 148] },
      { base: 'utility_coat', kind: 'chest', level: 10, stat: 'armor', values: [21, 28, 39, 49] },
      { base: 'rebar_halberd', kind: 'weapon', level: 20, stat: 'damage', values: [106, 140, 199, 249] },
      { base: 'shock_baton', kind: 'weapon', level: 20, stat: 'damage', values: [40, 53, 75, 93] },
    ];
    const tiers: Tier[] = [1, 3, 5, 6];
    for (const row of rows) {
      tiers.forEach((tier, i) => {
        const it = plainItem(sim, row.base, row.kind, tier, row.level);
        expect(it.stats[row.stat], `${row.base} level ${row.level} tier ${tier}`).toBe(row.values[i]);
      });
    }
  });

  test('Level clamp', () => {
    const sim = fresh();
    const it = plainItem(sim, 'rebar_halberd', 'weapon', 1, 150);
    expect(it.level).toBe(30);
    // 24 times (1 + 0.18 times 29) = 149.28
    expect(it.stats.damage).toBe(149);
  });

  test('Fixed stats do not scale', () => {
    const sim = fresh();
    const it = plainItem(sim, 'rebar_halberd', 'weapon', 1, 20);
    expect(it.stats.attackSpeedPct).toBe(-25);
    expect(it.stats.splatterPct).toBe(10);
  });
});

/* ---------- Requirement: Calibration raises base stats ---------- */

describe('Requirement: Calibration raises base stats', () => {
  test('Calibration three', () => {
    const sim = fresh();
    const it = plainItem(sim, 'rebar_halberd', 'weapon', 5, 1);
    it.stats.damage = 54;
    it.calibration = 3;
    expect(calibratedStats(it).damage).toBeCloseTo(63.72, 6);
  });

  test('Affixes are not calibrated', () => {
    const sim = fresh();
    bareHands(sim);
    const it = plainItem(sim, 'rebar_halberd', 'weapon', 5, 1);
    it.stats.damage = 54;
    it.calibration = 3;
    it.affixes = [{ id: 'flat_damage', stat: 'damage', value: 4, paradox: false }];
    wear(sim, it);
    expect(sheet(inv(sim).equipped).damage).toBeCloseTo(67.72, 6);
  });

  test('Cap', () => {
    const sim = fresh();
    const it = plainItem(sim, 'rebar_halberd', 'weapon', 1, 1);
    it.calibration = 15;
    inv(sim).items.push(it);
    inv(sim).currencies.tape = 1_000_000;
    const before = inv(sim).currencies.tape;
    const ctx = {
      inv: inv(sim),
      stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 0, stimPrice: 0 },
      rng: sim.rng.loot,
      near: 'proptable',
      events: [],
      level: 1,
      characterLevel: 1,
      friction: 0,
    } as EconomyCtx;
    const ok = applyEconomyCommand({ type: 'calibrate', itemId: it.id }, ctx);
    expect(ok).toBe(false);
    expect(it.calibration).toBe(15);
    expect(inv(sim).currencies.tape).toBe(before);
  });

  test('Calibration of armour and retention', () => {
    const sim = fresh();
    const coat = plainItem(sim, 'utility_coat', 'chest', 1, 1);
    coat.calibration = 10;
    const c = calibratedStats(coat);
    expect(c.armor).toBeCloseTo(12.8, 6);
    expect(c.retention).toBeUndefined();
    const badge = plainItem(sim, 'press_credentials', 'lanyard', 1, 1);
    badge.calibration = 10;
    expect(calibratedStats(badge).retention).toBeCloseTo(19.2, 6);
  });
});

/* ---------- Requirement: The stat sheet ---------- */

describe('Requirement: The stat sheet', () => {
  test('Sum of four items', () => {
    const sim = fresh();
    bareHands(sim);
    for (const it of [
      plainItem(sim, 'rebar_halberd', 'weapon', 1, 1),
      plainItem(sim, 'utility_coat', 'chest', 1, 1),
      plainItem(sim, 'plastic_visor', 'head', 1, 1),
      plainItem(sim, 'rubber_treads', 'boots', 1, 1),
    ]) {
      wear(sim, it);
    }
    const s = sheet(inv(sim).equipped);
    expect(s.damage).toBe(24);
    expect(s.armor).toBe(14);
    expect(s.retention ?? 0).toBe(0);
    expect(s.detection ?? 0).toBe(0);
    expect(s.moveSpeedPct ?? 0).toBe(0);
    expect(s.attackSpeedPct).toBe(-25);
    expect(s.splatterPct).toBe(10);
    expect(must(player(sim).get(Health)).max).toBe(100);
  });

  test('Health rises with retention: maximum health rises to 112 without free heal', () => {
    const sim = fresh();
    bareHands(sim);
    player(sim).set(Health, { hp: 100, max: 100 });
    wear(sim, plainItem(sim, 'press_credentials', 'lanyard', 1, 1));
    const h = must(player(sim).get(Health));
    expect(h.max).toBe(112);
    expect(h.hp).toBe(100);
  });

  test('Unequip lowers the maximum', () => {
    const sim = fresh();
    bareHands(sim);
    wear(sim, plainItem(sim, 'utility_coat', 'chest', 1, 1));
    player(sim).set(Health, { hp: 120, max: 120 });
    expect(unequip(inv(sim), 'chest')).toBe(true);
    refreshStats(sim);
    const h = must(player(sim).get(Health));
    expect(h.max).toBe(100);
    expect(h.hp).toBeLessThanOrEqual(100);
  });

  test('Percentages add before multiplying', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(
      sim,
      'halberd',
      { damage: 30, damagePct: 10 },
      { affixes: [{ id: 'damage_pct_b', stat: 'damagePct', value: 5, paradox: false }] },
    );
    expect(weaponDamage(sim)).toBeCloseTo(34.5, 6);
  });
});

/* ---------- Requirement: The damage pipeline ---------- */

describe('Requirement: The damage pipeline', () => {
  test('Stage two and defence', () => {
    // Stage 3 (crit) runs before stage 4 (fragile factor or flat armour); stage 5 floors and rounds to one decimal.
    const sim = fresh();
    const plain = tough(spawn(sim, 'enforcer', 6, 6));
    expect(plainHit(sim, plain, 10.04)).toBeCloseTo(6.0, 6); // 10.04 - 4 = 6.04, rounded to 6.0
    const fragile = tough(spawn(sim, 'enforcer', 8, 6));
    patchEnemy(fragile, { fragile: true });
    expect(plainHit(sim, fragile, 10.04)).toBeCloseTo(16.6, 6); // 10.04 * 1.65 = 16.566, rounded to 16.6
    sim.p.stats.critPct = 100;
    sim.p.stats.critDamagePct = 0;
    const crit = tough(spawn(sim, 'enforcer', 10, 6));
    expect(critHit(sim, crit, 10.04)).toBeCloseTo(13.6, 6); // 10.04 * 1.75 = 17.57, minus 4 = 13.57
  });

  test('Order of stages', () => {
    // ((40 times 1.1) times 1.5) = 66 before the crit. The 1.5 crit multiplier is 1.75 plus a -25 crit damage stat.
    const sim = fresh();
    sim.p.stats.critPct = 100;
    sim.p.stats.critDamagePct = -25;
    const foe = tough(spawn(sim, 'enforcer', 6, 6));
    const raw = 40 * 1.1 * 1.5;
    expect(critHit(sim, foe, raw)).toBeCloseTo(95.0, 6);
  });

  test('Character level multiplies weapon damage', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'halberd', { damage: 24 });
    setRunLevel(sim, 11);
    expect(weaponDamage(sim)).toBeCloseTo(43.2, 6);
  });

  test('Unarmed base', () => {
    const sim = fresh();
    bareHands(sim);
    expect(weaponDamage(sim)).toBeCloseTo(3.5, 6);
  });

  test('Class base when the sheet is empty', () => {
    const sim = fresh();
    const base: Record<'halberd' | 'baton' | 'shotgun' | 'rifle', number> = {
      halberd: 14,
      baton: 7,
      shotgun: 10,
      rifle: 16,
    };
    for (const cls of Object.keys(base) as (keyof typeof base)[]) {
      bareHands(sim);
      weapon(sim, cls, {});
      expect(weaponDamage(sim), cls).toBeCloseTo(base[cls], 6);
      bareHands(sim);
      weapon(sim, cls, { damagePct: 10 });
      expect(weaponDamage(sim), `${cls} with 10 percent`).toBeCloseTo(base[cls] * 1.1, 6);
    }
  });

  test('Rounding', () => {
    const sim = fresh();
    plainHit(sim, tough(spawn(sim, 'standin', 6, 6)), 7.34);
    expect(lastHitAmount(sim)).toBe(7.3);
    plainHit(sim, tough(spawn(sim, 'standin', 8, 6)), 7.36);
    expect(lastHitAmount(sim)).toBe(7.4);
  });

  test('Floor', () => {
    const sim = fresh();
    plainHit(sim, tough(spawn(sim, 'understudy', 6, 6)), 4.9);
    expect(lastHitAmount(sim)).toBe(1.0);
  });
});

/* ---------- Requirement: Critical hits ---------- */

describe('Requirement: Critical hits', () => {
  test('Base chance', () => {
    const sim = fresh();
    sim.p.stats.critPct = 0;
    const n = 10_000;
    const crits = critShare(sim, n) * n;
    expect(Math.abs(crits - 1200)).toBeLessThan(fiveSigma(n, 0.12));
  });

  test('Crit multiplier', () => {
    const sim = fresh();
    sim.p.stats.critPct = 100; // guarantees the roll
    sim.p.stats.critDamagePct = 25;
    expect(critHit(sim, tough(spawn(sim, 'standin', 6, 6)), 24)).toBeCloseTo(48.0, 6);
  });

  test('Chance and multiplier table', () => {
    const sim = fresh();
    const n = 10_000;
    for (const [critPct, p] of [
      [0, 0.12],
      [8, 0.2],
      [20, 0.32],
    ] as const) {
      sim.p.stats.critPct = critPct;
      sim.p.stats.critDamagePct = 0;
      expect(Math.abs(critShare(sim, n) * n - p * n), `chance at crit ${critPct}`).toBeLessThan(
        fiveSigma(n, p),
      );
    }
    for (const [critDamagePct, mult] of [
      [0, 1.75],
      [25, 2.0],
      [100, 2.75],
    ] as const) {
      sim.p.stats.critPct = 100;
      sim.p.stats.critDamagePct = critDamagePct;
      expect(
        critHit(sim, tough(spawn(sim, 'standin', 6, 6)), 24),
        `multiplier at ${critDamagePct}`,
      ).toBeCloseTo(24 * mult, 6);
    }
  });

  test('Shearing tail does not crit', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'halberd', { damage: 24 }, { effects: ['chromatic_shearing'] });
    sim.p.stats.critPct = 100; // the first part always crits
    sim.p.stats.critDamagePct = 0;
    const foe = tough(spawn(sim, 'standin', 12, 13.2));
    const hits = ofType(swing(sim, 12, 13.2), 'hit').filter((l) => l.ev.target === (foe as number));
    expect(hits.map((h) => h.ev.crit)).toEqual([true, false, false]);
  });

  test('Still bonus needs a rifle', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'baton', { damage: 9, stillCritPct: 40 });
    setPlayer(sim, { weaponClass: 'baton', stillSteps: 300 });
    sim.p.stats.critPct = 100;
    sim.p.stats.critDamagePct = 0;
    expect(critHit(sim, tough(spawn(sim, 'standin', 6, 6)), 24)).toBeCloseTo(42.0, 6); // 1.75
  });

  test('Rifle still bonus', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'rifle', { damage: 32, stillCritPct: 40 });
    setPlayer(sim, { weaponClass: 'rifle', stillSteps: 240 });
    sim.p.stats.critPct = 100;
    sim.p.stats.critDamagePct = 0;
    expect(critHit(sim, tough(spawn(sim, 'standin', 6, 6)), 24)).toBeCloseTo(51.6, 6); // 24 times 2.15
  });

  test('Deterministic rolls', () => {
    const rolls = (seed: number) => {
      const sim = fresh(seed);
      sim.p.stats.critPct = 0;
      const foe = tough(spawn(sim, 'standin', 6, 6));
      const out: boolean[] = [];
      for (let i = 0; i < 300; i++) out.push(critHit(sim, foe, 10) > 15);
      return out;
    };
    const a = rolls(7);
    expect(a).toEqual(rolls(7));
    expect(a.some(Boolean)).toBe(true);
  });
});

/* ---------- Requirement: Target defence ---------- */

describe('Requirement: Target defence', () => {
  test('Flat subtraction', () => {
    const sim = fresh();
    expect(plainHit(sim, tough(spawn(sim, 'enforcer', 6, 6)), 36.0)).toBeCloseTo(32.0, 6);
  });

  test('Fragile ignores armour', () => {
    const sim = fresh();
    const foe = tough(spawn(sim, 'enforcer', 6, 6));
    patchEnemy(foe, { fragile: true });
    expect(plainHit(sim, foe, 24.0)).toBeCloseTo(39.6, 6);
  });

  test('Floor of one', () => {
    const sim = fresh();
    expect(plainHit(sim, tough(spawn(sim, 'understudy', 6, 6)), 4.9)).toBe(1.0);
  });

  test('Fragile stays on the pack', () => {
    const sim = fresh();
    const pack = [0, 1, 2, 3, 4].map((i) => tough(spawn(sim, 'standin', 6 + i, 6, { pack: 100 })));
    sim.fragileNext = true; // what Cardboard Pack Cue sets after five kills
    wakePack(sim, 100);
    expect(pack.every((e) => enemyOf(e).fragile)).toBe(true);
    // One pack member dies; the other four keep the 1.65 factor.
    const dying = pack[0] as Foe;
    dying.set(Health, { hp: 1, max: 1 });
    plainHit(sim, dying, 999);
    expect(dying.has(Enemy)).toBe(false);
    for (const e of pack.slice(1)) {
      expect(enemyOf(e).fragile).toBe(true);
      expect(plainHit(sim, e, 24)).toBeCloseTo(39.6, 6);
    }
  });
});

/* ---------- Requirement: Conditional affixes ---------- */

describe('Requirement: Conditional affixes', () => {
  test('Conditions by affix', () => {
    const expected: [string, string, string][] = [
      ['crit_vs_staggered', 'critPct', 'targetStaggered'],
      ['dmg_vs_elites', 'damagePct', 'targetElite'],
      ['crit_still', 'stillCritPct', 'rifleStill'],
      ['armor_in_paint', 'armor', 'inPaint'],
      ['speed_after_dodge', 'moveSpeedPct', 'afterDodge'],
    ];
    for (const [id, stat, condition] of expected) {
      const def = AFFIX_BY_ID.get(id);
      expect(def?.group, id).toBe('conditional');
      expect(def?.stat, id).toBe(stat);
      expect(def?.condition, id).toBe(condition);
    }
  });

  test('Elite bonus only on elites: the elite hit should be 26.9', () => {
    // Damage vs. Elites 12 adds 12 percent only against elites: 24 times 1.12 = 26.88.
    const build = () => {
      const sim = fresh();
      bareHands(sim);
      weapon(
        sim,
        'halberd',
        { damage: 24 },
        { affixes: [{ id: 'dmg_vs_elites', stat: 'damagePct', value: 12, paradox: false }] },
      );
      sim.p.stats.critPct = -12; // the crit roll can never succeed
      return sim;
    };
    const normalSim = build();
    const normal = tough(spawn(normalSim, 'standin', 12, 13.2));
    const normalHit = ofType(swing(normalSim, 12, 13.2), 'hit').find(
      (h) => h.ev.target === (normal as number),
    );
    expect(normalHit?.ev.amount).toBeCloseTo(24.0, 6);

    const eliteSim = build();
    const elite = tough(spawn(eliteSim, 'standin', 12, 13.2, { elite: true }));
    const eliteHit = ofType(swing(eliteSim, 12, 13.2), 'hit').find((h) => h.ev.target === (elite as number));
    expect(eliteHit?.ev.amount).toBeCloseTo(26.9, 6);
  });

  test('Staggered target: crit chance is 30 percent with Crit vs. Staggered 18', () => {
    // Pure rule first: the affix contributes 18 when the target is staggered.
    const sim = fresh();
    bareHands(sim);
    weapon(
      sim,
      'halberd',
      { damage: 24 },
      { affixes: [{ id: 'crit_vs_staggered', stat: 'critPct', value: 18, paradox: false }] },
    );
    expect(sheet(inv(sim).equipped, { targetStaggered: true }).critPct).toBe(18);
    // In combat: a staggered target is hit with 30 percent crit chance (12 plus 18).
    // Awake: a first hit on a sleeping enemy wakes its pack, which sets the state to chase.
    const foe = tough(spawn(sim, 'standin', 6, 6, { awake: true }));
    patchEnemy(foe, { state: 'stagger' });
    const n = 4_000;
    let crits = 0;
    for (let i = 0; i < n; i++) if (critHit(sim, foe, 10) > 15) crits++;
    expect(Math.abs(crits - 0.3 * n)).toBeLessThan(fiveSigma(n, 0.3));
  });

  test('Paint armour: on crimson paint the player armour is 15 (87.0 taken from 100)', () => {
    const sim = fresh();
    bareHands(sim);
    wear(
      sim,
      blank({
        kind: 'chest',
        stats: { armor: 10 },
        affixes: [{ id: 'armor_in_paint', stat: 'armor', value: 5, paradox: false }],
      }),
    );
    // Pure rule: 15 on paint, 10 off paint.
    expect(sheet(inv(sim).equipped, { inPaint: true }).armor).toBe(15);
    expect(sheet(inv(sim).equipped).armor).toBe(10);
    // In combat: standing on a crimson cell, 100 raw damage takes 100 * 100 / 115 = 87.0.
    const pos = must(player(sim).get(Position));
    paintCell(sim, pos.x, pos.z, Paint.CRIMSON);
    expect(hurtAmount(sim, 100, sim.p.stats.armor ?? 0)).toBeCloseTo(87.0, 6);
  });

  test('Dodge window: the bonus applies at 119 steps and not at 121 (in combat, after a dodge)', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(
      sim,
      'baton',
      {},
      {
        kind: 'boots',
        affixes: [{ id: 'speed_after_dodge', stat: 'moveSpeedPct', value: 6, paradox: false }],
      },
    );
    expect(DODGE.iframes).toBeGreaterThan(0);
    expect(conditionalStats(inv(sim).equipped, { stepsSinceDodge: 119 }).moveSpeedPct).toBe(6);
    expect(conditionalStats(inv(sim).equipped, { stepsSinceDodge: 121 }).moveSpeedPct ?? 0).toBe(0);
    // In combat: right after a dodge starts, the player's sheet carries the bonus.
    run(sim, actions({ dodge: true, moveX: 1 }), 1);
    expect(sim.p.stats.moveSpeedPct ?? 0).toBe(6);
  });
});

/* ---------- Requirement: Damage taken by the player ---------- */

describe('Requirement: Damage taken by the player', () => {
  test('Armour 20 against an elite slam', () => {
    const sim = fresh();
    const slam = enemyDamage('enforcer', 3, true); // 26 times 1.24 times 1.4
    expect(slam).toBeCloseTo(45.136, 6);
    expect(hurtAmount(sim, slam, 20)).toBeCloseTo(37.6, 6);
  });

  test('Armour table', () => {
    const sim = fresh();
    expect(hurtAmount(sim, 8.0, 0)).toBeCloseTo(8.0, 6);
    expect(hurtAmount(sim, 11.2, 0)).toBeCloseTo(11.2, 6);
    expect(hurtAmount(sim, 26.0, 0)).toBeCloseTo(26.0, 6);
    expect(hurtAmount(sim, 8.0, 10)).toBeCloseTo(7.3, 6);
    expect(hurtAmount(sim, 11.2, 10)).toBeCloseTo(10.2, 6);
    expect(hurtAmount(sim, 26.0, 10)).toBeCloseTo(23.6, 6);
    expect(hurtAmount(sim, 8.0, 40)).toBeCloseTo(5.7, 6);
    expect(hurtAmount(sim, 11.2, 40)).toBeCloseTo(8.0, 6);
    expect(hurtAmount(sim, 26.0, 40)).toBeCloseTo(18.6, 6);
  });

  test('Armour never reaches immunity', () => {
    const sim = fresh();
    expect(hurtAmount(sim, 8, 500)).toBeCloseTo(1.3, 6);
    expect(hurtAmount(sim, 0.5, 100_000)).toBe(1.0);
  });

  test('Iframes negate', () => {
    const sim = fresh();
    bareHands(sim);
    player(sim).set(Health, { hp: 100, max: 100 });
    // Start a dodge, then four more steps: the hit lands in step 5 of the dodge.
    run(sim, actions({ dodge: true, moveX: 1 }), 1);
    run(sim, actions(), 4);
    sim.events.length = 0;
    expect(hurtPlayer(sim, 30, 0, 0, 0, null)).toBe(false);
    expect(sim.events.some((e) => e.type === 'hit' && e.player)).toBe(false);
    expect(must(player(sim).get(Health)).hp).toBe(100);
  });

  test('Death at zero', () => {
    const sim = fresh();
    bareHands(sim);
    player(sim).set(Health, { hp: 12, max: 100 });
    setPlayer(sim, { iframes: 0 });
    sim.events.length = 0;
    hurtPlayer(sim, 12, 0, 0, 0, null);
    expect(sim.events.some((e) => e.type === 'playerDeath')).toBe(true);
    expect(runState(sim).flow).toBe('dead');
  });
});

/* ---------- Requirement: Stagger and knockback ---------- */

describe('Requirement: Stagger and knockback', () => {
  test('Stagger resistance values', () => {
    expect(ENEMY_STATS.standin.staggerResist).toBe(1);
    expect(ENEMY_STATS.runner.staggerResist).toBe(0.8);
    expect(ENEMY_STATS.drone.staggerResist).toBe(0.6);
    expect(ENEMY_STATS.heretic.staggerResist).toBe(1);
    expect(ENEMY_STATS.enforcer.staggerResist).toBe(3);
    expect(ENEMY_STATS.understudy.staggerResist).toBe(8);
  });

  test('Baton staggers a stand-in in five hits', () => {
    const sim = fresh();
    bareHands(sim);
    sim.p.stats.staggerPct = 25;
    const foe = tough(spawn(sim, 'standin', 6, 6));
    const stagger = WEAPONS.baton.stagger; // 18 per hit, 22.5 with +25 percent
    for (let i = 0; i < 4; i++) plainHit(sim, foe, 4, { stagger });
    expect(enemyOf(foe).stagger).toBeCloseTo(90, 6);
    expect(enemyOf(foe).state).not.toBe('stagger');
    plainHit(sim, foe, 4, { stagger });
    expect(enemyOf(foe).state).toBe('stagger');
  });

  test('Armoured bodies resist', () => {
    const sim = fresh();
    sim.p.stats.staggerPct = 25;
    const foe = tough(spawn(sim, 'enforcer', 6, 6));
    const stagger = WEAPONS.baton.stagger;
    for (let i = 0; i < 13; i++) plainHit(sim, foe, 20, { stagger });
    expect(enemyOf(foe).stagger).toBeCloseTo(97.5, 6); // 7.5 per hit
    expect(enemyOf(foe).state).not.toBe('stagger');
    plainHit(sim, foe, 20, { stagger });
    expect(enemyOf(foe).state).toBe('stagger');
  });

  test.each([
    ['Stagger lasts 40 steps', true, 40],
    ['Flinch of a lesser enemy: 12 steps', false, 12],
  ])('%s', (_, elite, steps) => {
    const sim = fresh();
    const foe = tough(spawn(sim, 'standin', 4, 4, { awake: true, elite }));
    plainHit(sim, foe, 1, { stagger: 200 });
    expect(enemyOf(foe).state).toBe('stagger');
    const t0 = tick(sim);
    run(sim, actions(), steps - 1);
    expect(enemyOf(foe).state).toBe('stagger');
    expect(tick(sim) - t0).toBe(steps - 1);
    run(sim, actions(), 1);
    expect(enemyOf(foe).state).not.toBe('stagger');
  });

  test('Knockback of a halberd', () => {
    const sim = fresh();
    const foes = [
      tough(spawn(sim, 'standin', 6, 6)),
      tough(spawn(sim, 'enforcer', 6, 12)),
      tough(spawn(sim, 'enforcer', 6, 18, { elite: true })),
    ];
    const start = foes.map((e) => ({ e, x0: must(e.get(Position)).x }));
    for (const e of foes) plainHit(sim, e, 1, { knockback: 1.1 });
    const pushed = start.map(({ e, x0 }) => must(e.get(Position)).x - x0);
    expect(pushed[0]).toBeCloseTo(1.1, 2);
    expect(pushed[1]).toBeCloseTo(0.64, 2);
    expect(pushed[2]).toBeCloseTo(0.49, 2);
  });

  test('Frozen does not stagger', () => {
    const sim = fresh();
    // Frozen enemies are always awake attackers (missed_mark freezes the source of a hit), so spawn it awake.
    const foe = tough(spawn(sim, 'standin', 6, 6, { awake: true }));
    patchEnemy(foe, { state: 'frozen' });
    plainHit(sim, foe, 4, { stagger: 30 });
    expect(enemyOf(foe).stagger).toBe(0);
  });
});

/* ---------- Requirement: Leech ---------- */

describe('Requirement: Leech', () => {
  test('Three percent of a big hit', () => {
    const sim = fresh();
    sim.p.stats.leechPct = 3;
    player(sim).set(Health, { hp: 50, max: 100 });
    plainHit(sim, tough(spawn(sim, 'standin', 6, 6)), 113.5, { leech: true });
    expect(hpOf(player(sim))).toBeCloseTo(53.4, 1);
  });

  test('Cap at maximum', () => {
    const sim = fresh();
    sim.p.stats.leechPct = 3;
    player(sim).set(Health, { hp: 99.5, max: 100 });
    plainHit(sim, tough(spawn(sim, 'standin', 6, 6)), 113.5, { leech: true });
    expect(hpOf(player(sim))).toBe(100);
  });

  test('No leech on explosions', () => {
    const sim = fresh();
    sim.p.stats.leechPct = 3;
    player(sim).set(Health, { hp: 50, max: 100 });
    player(sim).set(Position, { x: 2, z: 2 }); // outside the blast, so the player takes no damage
    spawn(sim, 'standin', 12, 12);
    sim.pendingExplosions.push({ x: 12, z: 12 });
    explosionStep(sim);
    expect(hpOf(player(sim))).toBe(50);
  });

  test('Dead players do not heal', () => {
    const sim = fresh();
    sim.p.stats.leechPct = 3;
    player(sim).set(Health, { hp: 0, max: 100 });
    plainHit(sim, tough(spawn(sim, 'standin', 6, 6)), 113.5, { leech: true });
    expect(hpOf(player(sim))).toBe(0);
  });
});

/* ---------- Requirement: Kill shockwave ---------- */

describe('Requirement: Kill shockwave', () => {
  test('Crit kill splashes', () => {
    const sim = fresh();
    sim.p.stats.critPct = 100;
    sim.p.stats.critDamagePct = 0;
    const victim = spawn(sim, 'standin', 12, 14);
    const other = tough(spawn(sim, 'standin', 14, 14));
    other.set(Health, { hp: 22, max: 22 });
    expect(critHit(sim, victim, 24)).toBeCloseTo(42.0, 6);
    const blasts = sim.events.filter(
      (e): e is Extract<SimEvent, { type: 'explosion' }> => e.type === 'explosion',
    );
    expect(blasts.length).toBe(1);
    expect(blasts[0]?.radius).toBe(2.5);
    expect(hpOf(other)).toBe(22 - 13);
  });

  test('Plain kill does not', () => {
    const sim = fresh();
    const victim = spawn(sim, 'standin', 12, 14);
    tough(spawn(sim, 'standin', 14, 14));
    plainHit(sim, victim, 30);
    expect(victim.has(Enemy)).toBe(false);
    expect(sim.events.some((e) => e.type === 'explosion')).toBe(false);
  });

  test('No chain', () => {
    const sim = fresh();
    sim.p.stats.critPct = 100;
    sim.p.stats.critDamagePct = 0;
    const victim = spawn(sim, 'standin', 12, 14);
    const splashed = spawn(sim, 'standin', 14, 14);
    splashed.set(Health, { hp: 13, max: 22 }); // dies to the 13 splash
    const bystander = tough(spawn(sim, 'standin', 15.9, 14)); // 1.9 m from the splashed one, 3.9 m from the victim
    critHit(sim, victim, 24);
    expect(splashed.has(Enemy)).toBe(false);
    expect(sim.events.filter((e) => e.type === 'explosion').length).toBe(1);
    expect(hpOf(bystander)).toBe(1_000_000);
  });

  test('Delayed Shearing hits never cause a shockwave, even on an elite kill', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'halberd', { damage: 24 }, { effects: ['chromatic_shearing'] });
    sim.p.stats.critPct = -12; // no crit roll can succeed
    const elite = spawn(sim, 'standin', 12, 13.2, { elite: true });
    elite.set(Health, { hp: 12, max: 12 }); // survives the first part, dies to a delayed one
    tough(spawn(sim, 'standin', 13.5, 13.2)); // within the 3.2 m elite blast radius
    const events = swing(sim, 12, 13.2);
    const onElite = ofType(events, 'hit').filter((h) => h.ev.target === (elite as number));
    expect(onElite.length).toBeGreaterThan(1);
    expect(onElite[0]?.ev.killed).toBe(false);
    expect(onElite[onElite.length - 1]?.ev.killed).toBe(true);
    expect(events.some((l) => l.ev.type === 'explosion')).toBe(false);
  });
});

/* ---------- Requirement: Worked damage examples ---------- */

describe('Requirement: Worked damage examples', () => {
  test('Example A, starter halberd on a stand-in', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'halberd', { damage: 24 });
    const raw = weaponDamage(sim) * 1.0;
    expect(plainHit(sim, tough(spawn(sim, 'standin', 6, 6)), raw)).toBeCloseTo(24.0, 6);
    sim.p.stats.critPct = 100;
    sim.p.stats.critDamagePct = 0;
    expect(critHit(sim, tough(spawn(sim, 'standin', 8, 6)), raw)).toBeCloseTo(42.0, 6);
  });

  test('Example B, halberd finisher on an enforcer', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'halberd', { damage: 24 });
    const pre = weaponDamage(sim) * 1.5;
    expect(pre).toBeCloseTo(36.0, 6);
    expect(plainHit(sim, tough(spawn(sim, 'enforcer', 6, 6)), pre)).toBeCloseTo(32.0, 6);
    sim.p.stats.critPct = 100;
    sim.p.stats.critDamagePct = 0;
    expect(critHit(sim, tough(spawn(sim, 'enforcer', 8, 6)), pre)).toBeCloseTo(59.0, 6);
  });

  test('Example C, a Contraband halberd at level 5', () => {
    const sim = fresh();
    bareHands(sim);
    const it = plainItem(sim, 'rebar_halberd', 'weapon', 3, 5);
    it.calibration = 3;
    it.affixes = [
      { id: 'flat_damage', stat: 'damage', value: 4, paradox: false },
      { id: 'damage_pct_c', stat: 'damagePct', value: 10, paradox: false },
      { id: 'crit_damage_c', stat: 'critDamagePct', value: 20, paradox: false },
    ];
    wear(sim, it);
    const pre = weaponDamage(sim) * 1.1; // attack 2 multiplier
    expect(pre).toBeCloseTo(81.941, 3);
    expect(plainHit(sim, tough(spawn(sim, 'enforcer', 6, 6, { level: 3 })), pre)).toBeCloseTo(77.9, 6);
    sim.p.stats.critPct = 100;
    expect(critHit(sim, tough(spawn(sim, 'enforcer', 8, 6, { level: 3 })), pre)).toBeCloseTo(155.8, 6);
  });

  test('Example D, shotgun', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'shotgun', { damage: 14 });
    const armorShare = WEAPONS.shotgun.projectile?.share ?? 0;
    const pellet = weaponDamage(sim) * armorShare;
    expect(pellet).toBeCloseTo(4.9, 6);
    const standin = tough(spawn(sim, 'standin', 6, 6));
    const enforcer = tough(spawn(sim, 'enforcer', 8, 6));
    let onStandin = 0;
    let onEnforcer = 0;
    for (let i = 0; i < 9; i++) {
      onStandin += plainHit(sim, standin, pellet);
      onEnforcer += plainHit(sim, enforcer, pellet, { armorShare });
    }
    expect(onStandin).toBeCloseTo(44.1, 6);
    expect(onEnforcer).toBeCloseTo(31.5, 6);
  });

  test('Example E, rifle on the foundry boss: 11.6, 24.8 and 38', () => {
    // A round's damage is 32 times 0.55 times the stillness ramp; the boss has armour 6.
    const shot = (stillStart: number, moving: boolean) => {
      const sim = fresh();
      bareHands(sim);
      weapon(sim, 'rifle', { damage: 32 });
      sim.p.stats.critPct = -12; // no crit roll can succeed
      setPlayer(sim, { stillSteps: stillStart });
      const move = moving ? 1 : 0;
      let a = actions({ attack: true, aimX: 12, aimZ: 17, moveX: move });
      for (let i = 0; i < 200; i++) {
        step(sim, a);
        a = actions({ aimX: 12, aimZ: 17, moveX: move });
        if (sim.events.some((e) => e.type === 'shot')) break;
      }
      const round = must(must([...sim.world.query(Projectile)][0]).get(Projectile));
      return { stillAtShot: playerRec(sim).stillSteps, damage: round.damage };
    };
    expect(shot(0, true).damage * RIFLE_STILL.bossRoundScale - 6).toBeCloseTo(11.6, 6);

    const offset = shot(0, false).stillAtShot; // steps from the start of the attack to the shot
    const at120 = shot(120 - offset, false);
    expect(at120.stillAtShot).toBe(120);
    expect(at120.damage * RIFLE_STILL.bossRoundScale - 6).toBeCloseTo(24.8, 6);
    const at240 = shot(240 - offset, false);
    expect(at240.stillAtShot).toBe(240);
    expect(at240.damage * RIFLE_STILL.bossRoundScale - 6).toBeCloseTo(38, 6);
    expect(RIFLE_STILL.fullSteps).toBe(240);
  });

  test('Example F, Cardboard Pack Cue fragile pack', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'halberd', { damage: 24 });
    const normal = tough(spawn(sim, 'enforcer', 6, 6));
    const fragile = tough(spawn(sim, 'enforcer', 8, 6));
    patchEnemy(fragile, { fragile: true });
    expect(plainHit(sim, normal, weaponDamage(sim))).toBeCloseTo(20.0, 6);
    expect(plainHit(sim, fragile, weaponDamage(sim))).toBeCloseTo(39.6, 6);
  });

  test('Example G, Triple Strike Lens against armour', () => {
    const sim = fresh();
    const part = 24 * SHEARING.share; // 9.6 per part before armour
    const cases: { kind: 'standin' | 'enforcer' | 'understudy'; parts: number; total: number }[] = [
      { kind: 'standin', parts: 9.6, total: 28.8 },
      { kind: 'enforcer', parts: 5.6, total: 16.8 },
      { kind: 'understudy', parts: 3.6, total: 10.8 },
    ];
    cases.forEach((c, i) => {
      const foe = tough(spawn(sim, c.kind, 6 + i * 3, 6));
      const amounts = [0, 1, 2].map(() => plainHit(sim, foe, part));
      for (const a of amounts) expect(a, c.kind).toBeCloseTo(c.parts, 6);
      expect(
        amounts.reduce((s, a) => s + a, 0),
        c.kind,
      ).toBeCloseTo(c.total, 6);
    });
  });

  test('Example H, Static Charge detonation', () => {
    const sim = fresh();
    bareHands(sim);
    weapon(sim, 'baton', { damage: 9 });
    const detonation = weaponDamage(sim) * STATIC_DEBT.damageMult;
    expect(detonation).toBeCloseTo(27, 6);
    expect(plainHit(sim, tough(spawn(sim, 'standin', 6, 6)), detonation)).toBeCloseTo(27.0, 6);
    expect(plainHit(sim, tough(spawn(sim, 'enforcer', 8, 6)), detonation)).toBeCloseTo(23.0, 6);
  });

  test('Example I, unarmed against the boss', () => {
    const sim = fresh();
    bareHands(sim);
    const raw = weaponDamage(sim);
    expect(raw).toBeCloseTo(3.5, 6);
    expect(plainHit(sim, tough(spawn(sim, 'understudy', 6, 6)), raw)).toBe(1.0);
  });

  test('Example J, damage taken', () => {
    const sim = fresh();
    const slam = enemyDamage('enforcer', 3, true);
    expect(slam).toBeCloseTo(45.136, 6);
    expect(hurtAmount(sim, slam, 0)).toBeCloseTo(45.1, 6);
    expect(hurtAmount(sim, slam, 8)).toBeCloseTo(41.8, 6);
    expect(hurtAmount(sim, slam, 20)).toBeCloseTo(37.6, 6);
    expect(hurtAmount(sim, slam, 40)).toBeCloseTo(32.2, 6);
  });
});
