import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import {
  AFFIX_BY_ID,
  AFFIXES,
  addItem,
  calibratedStats,
  describeItem,
  equip,
  generateItem,
  isConditional,
  itemEffects,
  removeItem,
  rerollAffix,
  rollDrops,
  rollTier,
  sheet,
  starterInventory,
  TIER_COLORS,
  TIER_NAMES,
  unequip,
} from '../../../src/sim/items';
import { BASES, GEMS } from '../../../src/sim/items/bases';
import { levelScale } from '../../../src/sim/items/tuning';
import {
  INVENTORY_CAPACITY,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type Tier,
} from '../../../src/sim/items/types';

function freshInv(): InventoryState {
  return {
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: 2,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    nextId: 1,
  };
}
const TIERS: Tier[] = [1, 2, 3, 4, 5, 6];

describe('seeded item generation', () => {
  test('Same roll, same item', () => {
    for (const tier of TIERS) {
      const a = generateItem(createRng(77), freshInv(), { tier, level: 7, friction: 50 });
      const b = generateItem(createRng(77), freshInv(), { tier, level: 7, friction: 50 });
      expect(a).toEqual(b);
    }
  });

  test('generator is a pure function of the seed (property)', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.integer({ min: 1, max: 30 }),
        fc.integer({ min: 0, max: 100 }),
        (seed, level, friction) => {
          const a = generateItem(createRng(seed), freshInv(), { level, friction });
          const b = generateItem(createRng(seed), freshInv(), { level, friction });
          expect(a).toEqual(b);
        },
      ),
      { numRuns: 100 },
    );
  });

  test('Tier shapes the item', () => {
    const rng = createRng(3);
    for (let i = 0; i < 300; i++) {
      for (const tier of TIERS) {
        const it = generateItem(rng, freshInv(), { tier, level: 1 + (i % 20) });
        expect(it.tier).toBe(tier);
        const conditional = it.affixes.filter((a) => isConditional(a.id)).length;
        const paradox = it.affixes.filter((a) => a.paradox).length;
        if (tier === 1) expect(conditional).toBe(0);
        if (tier === 2) expect(conditional).toBe(0);
        if (tier >= 5) {
          expect(it.sockets).toEqual({ lens: null, cue: null });
        } else {
          expect(it.sockets).toBeNull();
        }
        if (tier === 6) {
          expect(paradox).toBeGreaterThanOrEqual(1);
          expect(paradox).toBeLessThanOrEqual(2);
        } else {
          expect(paradox).toBe(0);
        }
        if (tier === 4) {
          expect(it.effects).toHaveLength(1);
          assert(
            it.effects[0] === 'cardboard_decoy' || it.effects[0] === 'static_debt',
            'a tier 4 item must carry a cardboard decoy or static debt effect',
          );
        }
        expect(it.flavor.length).toBeGreaterThan(10);
        expect(it.flavor).not.toMatch(/\{\w+\}/);
        expect(it.name).not.toMatch(/\{\w+\}/);
      }
    }
  });

  test('affix counts grow with tier and tier 3 carries leech or cooldown', () => {
    const rng = createRng(11);
    const counts: Record<number, number[]> = {};
    for (let i = 0; i < 200; i++) {
      for (const tier of TIERS) {
        const it = generateItem(rng, freshInv(), { tier, level: 5 });
        counts[tier] = [...(counts[tier] ?? []), it.affixes.length];
        if (tier === 3) {
          assert(
            it.affixes.some((a) => a.id === 'leech' || a.id === 'cooldown_refund'),
            'a tier 3 item must carry leech or cooldown refund',
          );
        }
        // affixes are valid and unique
        const ids = it.affixes.map((a) => a.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const a of it.affixes)
          assert(AFFIX_BY_ID.has(a.id), 'every affix on a generated item must be a known affix');
      }
    }
    const mean = (xs: number[] = []) => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(mean(counts[1])).toBeLessThan(mean(counts[3]));
    expect(mean(counts[3])).toBeGreaterThan(2.9);
    expect(mean(counts[6])).toBeGreaterThan(3.9);
  });

  test('paradox affixes exceed the normal cap', () => {
    const rng = createRng(5);
    for (let i = 0; i < 100; i++) {
      const level = 1 + (i % 25);
      const it = generateItem(rng, freshInv(), { tier: 6, level });
      for (const a of it.affixes.filter((x) => x.paradox)) {
        const def = AFFIX_BY_ID.get(a.id);
        expect(def).toBeDefined();
        expect(a.value).toBeGreaterThan(Math.round((def?.max ?? 0) * levelScale(level, def?.perLevel)));
      }
    }
  });

  test('exotic prop-tool only from tier 5 up or when allowed', () => {
    const rng = createRng(8);
    for (let i = 0; i < 400; i++) {
      const it = generateItem(rng, freshInv(), {
        tier: (1 + (i % 4)) as Tier,
        level: 3,
        kind: 'weapon',
      });
      expect(it.weaponClass).not.toBe('proptool');
    }
    let seenTier5 = false;
    for (let i = 0; i < 400; i++) {
      const it = generateItem(rng, freshInv(), { tier: 5, level: 3, kind: 'weapon' });
      if (it.weaponClass === 'proptool') seenTier5 = true;
    }
    assert(seenTier5, 'exotic prop tools must be able to roll from tier 5 up');
    let seen = false;
    for (let i = 0; i < 400; i++) {
      const it = generateItem(rng, freshInv(), { tier: 3, level: 3, kind: 'weapon', allowExotic: true });
      if (it.weaponClass === 'proptool') seen = true;
    }
    assert(seen, 'exotic prop tools must be able to roll when exotic is allowed');
  });

  test('gems carry one effect and are not equippable', () => {
    const rng = createRng(2);
    const inv = freshInv();
    for (const kind of ['lens', 'cue'] as const) {
      const g = generateItem(rng, inv, { kind, level: 4 });
      expect(g.kind).toBe(kind);
      expect(g.effects).toHaveLength(1);
      addItem(inv, g);
      assert(!equip(inv, g.id), 'should not hold: equip(inv, g.id)');
    }
  });

  test('every weapon class has two bases, every armour slot has two or three', () => {
    for (const c of ['halberd', 'baton', 'shotgun', 'rifle'] as const) {
      expect(BASES.filter((b) => b.weaponClass === c).length).toBeGreaterThanOrEqual(2);
    }
    for (const s of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
      const n = BASES.filter((b) => b.kind === s).length;
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(3);
    }
    expect(GEMS.map((g) => g.effect).sort()).toEqual(
      [
        'sodium_overdrive',
        'chromatic_shearing',
        'industrial_cyan',
        'monochrome_bleach',
        'missed_mark',
        'budget_cut',
        'second_take',
        'cut_to_black',
      ].sort(),
    );
    expect(BASES.filter((b) => b.kind === 'weapon').map((b) => b.id)).toContain('rebar_halberd');
  });

  test('tier names and colours', () => {
    expect(TIER_NAMES[1]).toBe('Common');
    expect(TIER_NAMES[2]).toBe('Uncommon');
    expect(TIER_NAMES[3]).toBe('Rare');
    expect(TIER_NAMES[4]).toBe('Epic');
    expect(TIER_NAMES[5]).toBe('Legendary');
    expect(TIER_NAMES[6]).toBe('Artifact');
    expect(TIER_COLORS[6]).toBe(0xff2442);
  });
});

describe('tier rolls', () => {
  test('Tier 6 is gated below level 25 even at high Friction', () => {
    const rng = createRng(9);
    for (const level of [1, 2]) {
      for (let i = 0; i < 500; i++) {
        expect(rollTier(rng, { level, elite: true, friction: 100, boss: true })).toBe(1);
      }
    }
    for (const level of [10, 24]) {
      for (let i = 0; i < 3000; i++) {
        expect(rollTier(rng, { level, elite: i % 2 === 0, friction: 100, boss: i % 7 === 0 })).not.toBe(6);
      }
      const inv = freshInv();
      for (let i = 0; i < 1500; i++) {
        const drops = rollDrops(rng, inv, {
          enemyKind: 'heretic',
          elite: true,
          level,
          characterLevel: level,
          friction: 100,
          compliance: 50,
          scripPct: 0,
        });
        for (const d of drops) expect(d.tier).not.toBe(6);
      }
    }
  });

  test('tier 6 does occur at level 25+ with high Friction', () => {
    const rng = createRng(9);
    let n = 0;
    for (let i = 0; i < 20_000; i++) if (rollTier(rng, { level: 25, elite: false, friction: 100 }) === 6) n++;
    expect(n).toBeGreaterThan(8);
    expect(n).toBeLessThan(40);
  });
});

describe('drops (pure part of Kill drops loot)', () => {
  test('Kill drops loot: an elite always yields scrip and an item', () => {
    const rng = createRng(21);
    for (const kind of ['standin', 'drone', 'enforcer', 'heretic', 'runner', 'understudy'] as const) {
      const inv = freshInv();
      const d = rollDrops(rng, inv, {
        enemyKind: kind,
        elite: true,
        level: 3,
        characterLevel: 3,
        friction: 0,
        compliance: 0,
        scripPct: 10,
      });
      expect(d.length).toBeGreaterThanOrEqual(2);
      assert(
        d.some((x) => x.what === 'item' && x.item),
        'an elite kill must drop an item',
      );
      expect(d[0]?.what).toBe('scrip');
      expect(d[0]?.amount).toBeGreaterThan(0);
    }
  });

  test('drop rolls are deterministic and ids unique', () => {
    const run = () => {
      const rng = createRng(4);
      const inv = freshInv();
      const out = [];
      for (let i = 0; i < 40; i++)
        out.push(
          rollDrops(rng, inv, {
            enemyKind: 'drone',
            elite: i % 5 === 0,
            level: 4,
            characterLevel: 4,
            friction: 30,
            compliance: 20,
            scripPct: 0,
          }),
        );
      return out;
    };
    expect(run()).toEqual(run());
    const ids = run()
      .flat()
      .map((d) => d.item?.id)
      .filter((x) => x !== undefined);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('equipment and stats', () => {
  function bagWith(...items: Item[]): InventoryState {
    const inv = freshInv();
    for (const it of items) addItem(inv, it);
    return inv;
  }

  test('Equip swaps', () => {
    const rng = createRng(1);
    const inv = freshInv();
    const a = generateItem(rng, inv, { tier: 1, level: 1, kind: 'weapon' });
    const b = generateItem(rng, inv, { tier: 2, level: 1, kind: 'weapon' });
    addItem(inv, a);
    addItem(inv, b);
    assert(equip(inv, a.id), 'equipping an item from the bag must succeed');
    expect(inv.equipped.weapon).toBe(a);
    assert(equip(inv, b.id), 'equipping a second item must swap it in for the first');
    expect(inv.equipped.weapon).toBe(b);
    expect(inv.items).toContain(a);
    expect(inv.items).not.toContain(b);
    expect(inv.items).toHaveLength(1);
    assert(!equip(inv, 9999), 'should not hold: equip(inv, 9999)');
  });

  test('Stats follow equipment', () => {
    const rng = createRng(1);
    const inv = freshInv();
    const chest = generateItem(rng, inv, { tier: 1, level: 5, kind: 'chest', base: 'hivis_vest' });
    const retention = chest.stats.retention ?? 0;
    expect(retention).toBeGreaterThan(0);
    const before = sheet(inv.equipped).retention ?? 0;
    addItem(inv, chest);
    equip(inv, chest.id);
    const after = sheet(inv.equipped).retention ?? 0;
    const affixRet = chest.affixes.filter((a) => a.stat === 'retention').reduce((s, a) => s + a.value, 0);
    expect(after - before).toBe(retention + affixRet);
  });

  test('calibration raises damage and armor by 6 percent per level', () => {
    const inv = starterInventory(createRng(1));
    const w = inv.equipped.weapon as Item;
    const base = w.stats.damage ?? 0;
    w.calibration = 10;
    expect(calibratedStats(w).damage).toBeCloseTo(base * 1.6);
    expect(sheet(inv.equipped).damage).toBeCloseTo(
      base * 1.6 + w.affixes.filter((a) => a.stat === 'damage').reduce((s, a) => s + a.value, 0),
    );
  });

  test('socketed gems add stats and effects', () => {
    const rng = createRng(6);
    const inv = freshInv();
    const frame = generateItem(rng, inv, { tier: 5, level: 8, kind: 'chest' });
    const lens = generateItem(rng, inv, { kind: 'lens', level: 8 });
    const cue = generateItem(rng, inv, { kind: 'cue', level: 8 });
    const frameEffectless = sheet({ ...freshInv().equipped, chest: frame });
    if (frame.sockets) {
      frame.sockets.lens = lens;
      frame.sockets.cue = cue;
    }
    const withGems = sheet({ ...freshInv().equipped, chest: frame });
    expect(JSON.stringify(withGems)).not.toBe(JSON.stringify(frameEffectless));
    expect(itemEffects({ ...freshInv().equipped, chest: frame })).toEqual([
      ...frame.effects,
      ...lens.effects,
      ...cue.effects,
    ]);
  });

  test('unequip fails when the bag is full or the slot empty', () => {
    const inv = starterInventory(createRng(1));
    assert(!unequip(inv, 'head'), "should not hold: unequip(inv, 'head')");
    const rng = createRng(1);
    while (inv.items.length < INVENTORY_CAPACITY)
      addItem(inv, generateItem(rng, inv, { tier: 1, level: 1, kind: 'head' }));
    assert(!unequip(inv, 'weapon'), "should not hold: unequip(inv, 'weapon')");
    assert(
      !addItem(inv, generateItem(rng, inv, { level: 1 })),
      'should not hold: addItem(inv, generateItem(rng, inv, { level: 1 }))',
    );
    removeItem(inv, inv.items[0]?.id ?? -1);
    assert(unequip(inv, 'weapon'), 'unequipping the weapon must succeed once the bag has room');
    expect(inv.equipped.weapon).toBeNull();
    expect(bagWith().items).toHaveLength(0);
  });

  test('starter inventory', () => {
    const inv = starterInventory(createRng(0));
    expect(inv.equipped.weapon?.base).toBe('rebar_halberd');
    expect(inv.equipped.weapon?.tier).toBe(1);
    expect(inv.equipped.weapon?.affixes).toEqual([]);
    expect(Object.values(inv.equipped).filter(Boolean)).toHaveLength(1);
    expect(inv.items).toEqual([]);
    expect(inv.stims).toBe(0);
    expect(inv.currencies).toEqual({ scrip: 0, tape: 0, redactions: 0 });
  });
});

describe('reroll and describe', () => {
  test('rerollAffix swaps for a different valid affix and keeps the count', () => {
    const rng = createRng(13);
    for (let i = 0; i < 100; i++) {
      const it = generateItem(rng, freshInv(), { tier: (3 + (i % 4 === 3 ? 3 : 0)) as Tier, level: 6 });
      const n = it.affixes.length;
      const old = it.affixes[0]?.id;
      assert(rerollAffix(rng, it, 0), 'rerolling an affix on any generated item must succeed');
      expect(it.affixes).toHaveLength(n);
      expect(it.affixes[0]?.id).not.toBe(old);
      expect(new Set(it.affixes.map((a) => a.id)).size).toBe(n);
    }
  });

  test('describeItem has text for every tier', () => {
    const rng = createRng(17);
    for (const tier of TIERS) {
      const it = generateItem(rng, freshInv(), { tier, level: 9 });
      it.calibration = 3;
      const d = describeItem(it);
      expect(d.tierName).toBe(TIER_NAMES[tier]);
      expect(d.title).toBe(it.name);
      expect(d.flavor).toBe(it.flavor);
      expect(d.lines.length).toBeGreaterThanOrEqual(it.affixes.length);
      expect(d.lines.join('\n')).toContain('Rig Calibration +3');
      expect(d.lines.join('\n')).not.toMatch(/\{v\}/);
    }
  });

  test('affix table is self-consistent', () => {
    for (const a of AFFIXES) {
      expect(a.max).toBeGreaterThanOrEqual(a.min);
      expect(a.text).toContain('{v}');
    }
    expect(ITEM_SLOTS).toHaveLength(6);
  });
});
