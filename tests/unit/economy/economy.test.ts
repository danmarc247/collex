import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import {
  applyEconomyCommand,
  buyStim,
  calibrateCost,
  type EconomyCtx,
  previewWorkshop,
  priceOf,
  rerollCost,
  restock,
  type StockShape,
  scrapValue,
} from '../../../src/sim/economy';
import { addItem, generateItem, sheet, starterInventory, tierWeights } from '../../../src/sim/items';
import { INVENTORY_CAPACITY, type Item, MAX_STIMS } from '../../../src/sim/items/types';
import type { StationKind } from '../../../src/sim/level/schema';
import type { Command } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import { addBagKit } from '../fixtures/bagKit';

function makeCtx(seed = 1, near: StationKind | '' = ''): EconomyCtx {
  const rng = createRng(seed);
  const inv = starterInventory(rng);
  addBagKit(rng, inv);
  const stock: StockShape = { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 };
  restock(rng, stock, inv, { level: 3, characterLevel: 6, deaths: 0 });
  return { inv, stock, rng, near, events: [], level: 3, characterLevel: 6, friction: 0 };
}
const lastVendor = (ctx: EconomyCtx) =>
  ctx.events.filter((e): e is Extract<SimEvent, { type: 'vendor' }> => e.type === 'vendor').at(-1);

describe('vendors', () => {
  test('restock fills all three vendors within spec ranges', () => {
    for (let s = 0; s < 50; s++) {
      const ctx = makeCtx(s);
      expect(ctx.stock.merchant.length).toBeGreaterThanOrEqual(6);
      expect(ctx.stock.merchant.length).toBeLessThanOrEqual(8);
      assert(
        ctx.stock.merchant.some((e) => e.item.kind === 'weapon'),
        'the merchant must stock at least one weapon after a restock',
      );
      assert(
        ctx.stock.merchant.every((e) => e.item.tier <= 3 && e.currency === 'scrip'),
        'merchant stock must be tier 3 or lower and priced in scrip',
      );
      expect(ctx.stock.gaffer.length).toBeGreaterThanOrEqual(3);
      expect(ctx.stock.gaffer.length).toBeLessThanOrEqual(4);
      assert(
        ctx.stock.gaffer.every((e) => e.item.kind === 'lens'),
        'the gaffer must stock only lenses',
      );
      expect(ctx.stock.supervisor.length).toBeGreaterThanOrEqual(3);
      expect(ctx.stock.supervisor.every((e) => e.item.kind === 'cue' && e.currency === 'redactions')).toBe(
        true,
      );
    }
  });

  test('Buy from the merchant', () => {
    const ctx = makeCtx(2, 'merchant');
    ctx.inv.currencies.scrip = 100000;
    const entry = ctx.stock.merchant[1];
    if (!entry) throw new Error('no stock');
    const n = ctx.stock.merchant.length;
    const before = ctx.inv.currencies.scrip;
    assert(
      applyEconomyCommand({ type: 'buy', station: 'merchant', index: 1 }, ctx),
      'a valid merchant purchase must succeed',
    );
    expect(ctx.inv.currencies.scrip).toBe(before - entry.price);
    expect(ctx.inv.items).toContain(entry.item);
    expect(ctx.stock.merchant).toHaveLength(n - 1);
    expect(ctx.stock.merchant).not.toContain(entry);
    expect(lastVendor(ctx)).toMatchObject({ station: 'merchant', action: 'buy' });
  });

  test('buy from the gaffer and the supervisor uses the right currency', () => {
    const g = makeCtx(3, 'gaffer');
    g.inv.currencies.scrip = 100000;
    assert(
      applyEconomyCommand({ type: 'buy', station: 'gaffer', index: 0 }, g),
      'a gaffer purchase must succeed',
    );
    const s = makeCtx(3, 'supervisor');
    assert(
      !applyEconomyCommand({ type: 'buy', station: 'supervisor', index: 0 }, s),
      "should not hold: applyEconomyCommand({ type: 'buy', station: 'supervisor', index: 0 }, s)",
    );
    s.inv.currencies.redactions = 50;
    const price = s.stock.supervisor[0]?.price ?? 0;
    assert(
      applyEconomyCommand({ type: 'buy', station: 'supervisor', index: 0 }, s),
      'a supervisor purchase must succeed',
    );
    expect(s.inv.currencies.redactions).toBe(50 - price);
  });

  test('Cannot afford', () => {
    const ctx = makeCtx(2, 'merchant');
    ctx.inv.currencies.scrip = 0;
    const snapshot = JSON.stringify([ctx.inv, ctx.stock]);
    assert(
      !applyEconomyCommand({ type: 'buy', station: 'merchant', index: 0 }, ctx),
      "should not hold: applyEconomyCommand({ type: 'buy', station: 'merchant', index: 0 }, ctx)",
    );
    expect(JSON.stringify([ctx.inv, ctx.stock])).toBe(snapshot);
    expect(lastVendor(ctx)).toEqual({ type: 'vendor', station: 'merchant', action: 'denied', item: null });
  });

  test('buying out of range is denied', () => {
    const ctx = makeCtx(2, 'vending');
    ctx.inv.currencies.scrip = 100000;
    assert(
      !applyEconomyCommand({ type: 'buy', station: 'merchant', index: 0 }, ctx),
      "should not hold: applyEconomyCommand({ type: 'buy', station: 'merchant', index: 0 }, ctx)",
    );
    expect(lastVendor(ctx)?.action).toBe('denied');
  });

  test('buying with a full bag is denied', () => {
    const ctx = makeCtx(2, 'merchant');
    ctx.inv.currencies.scrip = 100000;
    while (ctx.inv.items.length < INVENTORY_CAPACITY)
      addItem(ctx.inv, generateItem(ctx.rng, ctx.inv, { level: 1, tier: 1, kind: 'head' }));
    assert(
      !applyEconomyCommand({ type: 'buy', station: 'merchant', index: 0 }, ctx),
      "should not hold: applyEconomyCommand({ type: 'buy', station: 'merchant', index: 0 }, ctx)",
    );
    expect(ctx.inv.currencies.scrip).toBe(100000);
  });

  test('Sell', () => {
    const ctx = makeCtx(4, 'merchant');
    const item = ctx.inv.items[0] as Item;
    const before = ctx.inv.currencies.scrip;
    assert(applyEconomyCommand({ type: 'sell', itemId: item.id }, ctx), 'selling an owned item must succeed');
    expect(ctx.inv.items).not.toContain(item);
    expect(ctx.inv.currencies.scrip).toBe(before + item.value);
    ctx.near = 'vending';
    const other = ctx.inv.items[0] as Item;
    assert(
      !applyEconomyCommand({ type: 'sell', itemId: other.id }, ctx),
      "should not hold: applyEconomyCommand({ type: 'sell', itemId: other.id }, ctx)",
    );
    expect(ctx.inv.items).toContain(other);
  });

  test('stims: buy one for the stim price up to the maximum', () => {
    const ctx = makeCtx(4, 'merchant');
    ctx.inv.currencies.scrip = 1000;
    ctx.inv.stims = 2;
    assert(
      applyEconomyCommand({ type: 'buy', station: 'merchant', index: -1 }, ctx),
      'a stim purchase must succeed while under the stim maximum',
    );
    expect(ctx.inv.stims).toBe(3);
    expect(ctx.inv.currencies.scrip).toBe(1000 - ctx.stock.stimPrice);
    ctx.inv.stims = MAX_STIMS;
    assert(!buyStim(ctx), 'should not hold: buyStim(ctx)');
    expect(ctx.inv.stims).toBe(MAX_STIMS);
  });

  test('Restock after death: stock differs and leans to armour', () => {
    const rng = createRng(31);
    const inv = starterInventory(rng);
    const stock: StockShape = { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 };
    restock(rng, stock, inv, { level: 5, characterLevel: 5, deaths: 0 });
    const before = stock.merchant.map((e) => e.item.name).join('|');
    let armour = 0;
    let weapons = 0;
    let calibrated = 0;
    for (let i = 0; i < 40; i++) {
      restock(rng, stock, inv, { level: 5, characterLevel: 5, deaths: 2 });
      for (const e of stock.merchant) {
        if (e.item.kind === 'weapon') weapons++;
        else {
          armour++;
          if (e.item.calibration === 2) calibrated++;
        }
      }
    }
    expect(stock.merchant.map((e) => e.item.name).join('|')).not.toBe(before);
    expect(armour).toBeGreaterThan(weapons * 2);
    expect(calibrated).toBe(armour);
  });
});

describe('vending machine', () => {
  test('Gamble', () => {
    const ctx = makeCtx(5, 'vending');
    ctx.inv.currencies.scrip = 1000;
    const n = ctx.inv.items.length;
    assert(applyEconomyCommand({ type: 'gamble' }, ctx), 'a gamble must succeed when the player can pay');
    expect(ctx.inv.currencies.scrip).toBe(1000 - ctx.stock.gamblePrice);
    expect(ctx.inv.items).toHaveLength(n + 1);
    const got = ctx.inv.items.at(-1) as Item;
    assert(got.kind === 'prop' || got.tier >= 2, 'a gamble must return a prop or a tier 2 or higher item');
    expect(lastVendor(ctx)).toMatchObject({ station: 'vending', action: 'gamble' });
  });

  test('gamble needs money and range; bricks about 5 percent; tier 6 only with friction', () => {
    const ctx = makeCtx(5, 'merchant');
    ctx.inv.currencies.scrip = 1000;
    assert(
      !applyEconomyCommand({ type: 'gamble' }, ctx),
      "should not hold: applyEconomyCommand({ type: 'gamble' }, ctx)",
    );
    ctx.near = 'vending';
    ctx.inv.currencies.scrip = 10;
    assert(
      !applyEconomyCommand({ type: 'gamble' }, ctx),
      "should not hold: applyEconomyCommand({ type: 'gamble' }, ctx)",
    );
    let bricks = 0;
    let t6 = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      ctx.inv.currencies.scrip = 1000;
      ctx.inv.items.length = 0;
      applyEconomyCommand({ type: 'gamble' }, ctx);
      const it = ctx.inv.items[0] as Item;
      if (it.kind === 'prop') {
        bricks++;
        expect(it.base).toBe('prop_brick');
        expect(it.value).toBe(0);
      }
      if (it.tier === 6) t6++;
    }
    expect(bricks / N).toBeGreaterThan(0.03);
    expect(bricks / N).toBeLessThan(0.07);
    expect(t6).toBe(0);
    // Strict Lv < 25 gating: even at Friction 100, Lv 1..24 never rolls Tier 6
    ctx.friction = 100;
    for (let i = 0; i < N; i++) {
      ctx.inv.currencies.scrip = 1000;
      ctx.inv.items.length = 0;
      applyEconomyCommand({ type: 'gamble' }, ctx);
      if ((ctx.inv.items[0] as Item).tier === 6) t6++;
    }
    expect(t6).toBe(0);

    // At Lv 25+, Tier 6 unlocks and Friction boosts Tier 6 weight 2.5x
    const w0 = tierWeights({ level: 35, elite: false, friction: 0 })[6];
    const w100 = tierWeights({ level: 35, elite: false, friction: 100 })[6];
    expect(w100).toBeCloseTo(w0 * 2.5, 9);
    ctx.characterLevel = 35;
    let t6HighLevel = 0;
    for (let i = 0; i < 40000; i++) {
      ctx.inv.currencies.scrip = 1000;
      ctx.inv.items.length = 0;
      applyEconomyCommand({ type: 'gamble' }, ctx);
      if ((ctx.inv.items[0] as Item).tier === 6) t6HighLevel++;
    }
    expect(t6HighLevel).toBeGreaterThan(0);
  });
});

describe('prop table', () => {
  test('Scrap', () => {
    const ctx = makeCtx(6, 'proptable');
    const item = ctx.inv.items[0] as Item;
    const expected = scrapValue(item);
    expect(expected).toBeGreaterThan(0);
    assert(
      applyEconomyCommand({ type: 'scrap', itemId: item.id }, ctx),
      'scrapping an owned item must succeed',
    );
    expect(ctx.inv.items).not.toContain(item);
    expect(ctx.inv.currencies.tape).toBe(expected);
  });

  test('scrap value rises with tier and level', () => {
    const rng = createRng(1);
    const inv = starterInventory(rng);
    const lo = generateItem(rng, inv, { tier: 1, level: 1, kind: 'head' });
    const hi = generateItem(rng, inv, { tier: 5, level: 12, kind: 'head' });
    expect(scrapValue(hi)).toBeGreaterThan(scrapValue(lo));
  });

  test('Calibrate', () => {
    const ctx = makeCtx(7, 'proptable');
    const w = ctx.inv.equipped.weapon as Item;
    const cost = calibrateCost(w);
    ctx.inv.currencies.tape = cost;
    const dmg = sheet(ctx.inv.equipped).damage ?? 0;
    assert(
      applyEconomyCommand({ type: 'calibrate', itemId: w.id }, ctx),
      'calibrating a weapon must succeed',
    );
    expect(w.calibration).toBe(1);
    expect(ctx.inv.currencies.tape).toBe(0);
    expect(sheet(ctx.inv.equipped).damage ?? 0).toBeGreaterThan(dmg);
    assert(
      !applyEconomyCommand({ type: 'calibrate', itemId: w.id }, ctx),
      "should not hold: applyEconomyCommand({ type: 'calibrate', itemId: w.id }, ctx)",
    );
    expect(lastVendor(ctx)?.action).toBe('denied');
  });

  test('Calibration cap', () => {
    const ctx = makeCtx(7, 'proptable');
    const w = ctx.inv.equipped.weapon as Item;
    w.calibration = 15;
    ctx.inv.currencies.tape = 100000;
    assert(
      !applyEconomyCommand({ type: 'calibrate', itemId: w.id }, ctx),
      "should not hold: applyEconomyCommand({ type: 'calibrate', itemId: w.id }, ctx)",
    );
    expect(w.calibration).toBe(15);
    expect(ctx.inv.currencies.tape).toBe(100000);
  });

  test('calibrate cost rises with level and calibration', () => {
    const rng = createRng(1);
    const inv = starterInventory(rng);
    const a = generateItem(rng, inv, { tier: 2, level: 2, kind: 'chest' });
    const b = generateItem(rng, inv, { tier: 2, level: 20, kind: 'chest' });
    expect(calibrateCost(b)).toBeGreaterThan(calibrateCost(a));
    const before = calibrateCost(a);
    a.calibration = 8;
    expect(calibrateCost(a)).toBeGreaterThan(before);
  });

  test('Socket a lens', () => {
    const ctx = makeCtx(8, 'proptable');
    const frame = generateItem(ctx.rng, ctx.inv, { tier: 5, level: 6, kind: 'chest' });
    const lens = generateItem(ctx.rng, ctx.inv, { kind: 'lens', level: 6 });
    const lens2 = generateItem(ctx.rng, ctx.inv, { kind: 'lens', level: 6 });
    const cue = generateItem(ctx.rng, ctx.inv, { kind: 'cue', level: 6 });
    for (const it of [frame, lens, lens2, cue]) addItem(ctx.inv, it);
    lens.junk = true;
    assert(
      applyEconomyCommand({ type: 'socket', frameId: frame.id, gemId: lens.id }, ctx),
      'socketing a lens into a frame must succeed',
    );
    expect(frame.sockets?.lens).toBe(lens);
    expect(ctx.inv.items).not.toContain(lens);
    // cue goes into the cue socket, replacing returns the old gem
    assert(
      applyEconomyCommand({ type: 'socket', frameId: frame.id, gemId: cue.id }, ctx),
      'socketing a cue into a frame must succeed',
    );
    expect(frame.sockets?.cue).toBe(cue);
    assert(
      applyEconomyCommand({ type: 'socket', frameId: frame.id, gemId: lens2.id }, ctx),
      'a second lens must replace the first one in its socket',
    );
    expect(frame.sockets?.lens).toBe(lens2);
    expect(ctx.inv.items).toContain(lens);
    expect(lens.junk).toBe(false);
    // a tier 1 item has no sockets
    const plain = ctx.inv.items.find((i) => i.tier === 1) as Item;
    const spare = generateItem(ctx.rng, ctx.inv, { kind: 'lens', level: 1 });
    addItem(ctx.inv, spare);
    assert(
      !applyEconomyCommand({ type: 'socket', frameId: plain.id, gemId: spare.id }, ctx),
      "should not hold: applyEconomyCommand({ type: 'socket', frameId: plain.id, gemId: spare.id }, ctx)",
    );
  });
});

describe('dubbing booth', () => {
  test('Reroll', () => {
    const ctx = makeCtx(9, 'dubbing');
    const it = generateItem(ctx.rng, ctx.inv, { tier: 3, level: 5, kind: 'weapon' });
    addItem(ctx.inv, it);
    ctx.inv.currencies.scrip = 1000;
    const n = it.affixes.length;
    const cost = rerollCost(it);
    const reroll = (affix: number) => {
      const order = { op: 'reroll', itemId: it.id, affix } as const;
      const { token } = previewWorkshop(ctx.inv, order);
      return applyEconomyCommand({ type: 'workshop', order, token }, ctx);
    };
    expect(reroll(0)).toBe(true);
    expect(it.affixes).toHaveLength(n);
    expect(ctx.inv.currencies.scrip).toBe(1000 - cost);
    ctx.inv.currencies.scrip = 0;
    expect(reroll(1)).toBe(false);
    ctx.inv.currencies.scrip = 1000;
    expect(reroll(99)).toBe(false);
    ctx.near = 'proptable';
    expect(reroll(1)).toBe(false);
  });
});

describe('other commands and equipment', () => {
  test('equip and unequip work anywhere and emit an equip event', () => {
    const ctx = makeCtx(10, '');
    const baton = ctx.inv.items.find((i) => i.weaponClass === 'baton') as Item;
    assert(
      applyEconomyCommand({ type: 'equip', itemId: baton.id }, ctx),
      'equipping an owned item must succeed outside any station',
    );
    expect(ctx.inv.equipped.weapon).toBe(baton);
    expect(ctx.events).toContainEqual({ type: 'equip', item: baton });
    assert(
      applyEconomyCommand({ type: 'unequip', slot: 'weapon' }, ctx),
      'unequipping the weapon must succeed outside any station',
    );
    expect(ctx.inv.equipped.weapon).toBeNull();
    assert(
      !applyEconomyCommand({ type: 'equip', itemId: 99999 }, ctx),
      "should not hold: applyEconomyCommand({ type: 'equip', itemId: 99999 }, ctx)",
    );
  });

  test('unhandled commands change nothing', () => {
    const ctx = makeCtx(10, 'merchant');
    const snap = JSON.stringify(ctx.inv);
    const cmds: Command[] = [
      { type: 'drop', itemId: 1 },
      { type: 'useStim' },
      { type: 'travel', to: 'hub' },
      { type: 'respawn' },
    ];
    for (const c of cmds)
      assert(!applyEconomyCommand(c, ctx), 'should not hold: applyEconomyCommand(c, ctx)');
    expect(JSON.stringify(ctx.inv)).toBe(snap);
    expect(ctx.events).toHaveLength(0);
  });

  test('price helpers are positive', () => {
    const ctx = makeCtx(11);
    for (const e of ctx.stock.merchant) {
      expect(priceOf(e.item)).toBeGreaterThan(0);
      expect(e.price).toBe(priceOf(e.item));
    }
  });
});

describe('properties', () => {
  const stations: StationKind[] = [
    'merchant',
    'gaffer',
    'supervisor',
    'vending',
    'proptable',
    'dubbing',
    'stash' as StationKind,
  ];
  const stationArb = fc.constantFrom(...stations.slice(0, 6), '' as const);
  const cmdArb: fc.Arbitrary<Command> = fc.oneof(
    fc.record({ type: fc.constant('equip' as const), itemId: fc.integer({ min: 0, max: 80 }) }),
    fc.record({
      type: fc.constant('unequip' as const),
      slot: fc.constantFrom('weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard' as const),
    }),
    fc.record({
      type: fc.constant('buy' as const),
      station: fc.constantFrom('merchant', 'gaffer', 'supervisor' as const),
      index: fc.integer({ min: -2, max: 9 }),
    }),
    fc.record({ type: fc.constant('sell' as const), itemId: fc.integer({ min: 0, max: 80 }) }),
    fc.record({ type: fc.constant('gamble' as const) }),
    fc.record({ type: fc.constant('scrap' as const), itemId: fc.integer({ min: 0, max: 80 }) }),
    fc.record({ type: fc.constant('calibrate' as const), itemId: fc.integer({ min: 0, max: 80 }) }),
    fc.record({
      type: fc.constant('workshop' as const),
      order: fc.record({
        op: fc.constantFrom('extract', 'imprint', 'protect', 'overclock', 'reroll', 'take', 'keep' as const),
        itemId: fc.integer({ min: 0, max: 80 }),
        affix: fc.integer({ min: -1, max: 6 }),
        choice: fc.integer({ min: -1, max: 3 }),
        replace: fc.boolean(),
      }),
      // The property fills in the token that fits.
      token: fc.constant(0),
    }),
    fc.record({
      type: fc.constant('socket' as const),
      frameId: fc.integer({ min: 0, max: 80 }),
      gemId: fc.integer({ min: 0, max: 80 }),
    }),
  ) as fc.Arbitrary<Command>;

  function allIds(ctx: EconomyCtx): number[] {
    const ids: number[] = [];
    const walk = (it: Item | null) => {
      if (!it) return;
      ids.push(it.id);
      if (it.sockets) {
        walk(it.sockets.lens);
        walk(it.sockets.cue);
      }
    };
    for (const it of ctx.inv.items) walk(it);
    for (const it of Object.values(ctx.inv.equipped)) walk(it);
    return ids;
  }

  test('currencies never negative, bag within capacity, ids unique under any command sequence', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.array(fc.tuple(cmdArb, stationArb), { maxLength: 80 }),
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 400 }),
        (seed, cmds, friction, scrip) => {
          const ctx = makeCtx(seed);
          ctx.friction = friction;
          ctx.inv.currencies.scrip = scrip;
          ctx.inv.currencies.tape = scrip;
          ctx.inv.currencies.redactions = 3;
          for (const [cmd, near] of cmds) {
            ctx.near = near;
            const token = cmd.type === 'workshop' ? previewWorkshop(ctx.inv, cmd.order).token : 0;
            applyEconomyCommand(cmd.type === 'workshop' ? { ...cmd, token } : cmd, ctx);
            const c = ctx.inv.currencies;
            if (c.scrip < 0 || c.tape < 0 || c.redactions < 0) throw new Error('negative currency');
            if (ctx.inv.items.length > INVENTORY_CAPACITY) throw new Error('over capacity');
            if (ctx.inv.stims > MAX_STIMS || ctx.inv.stims < 0) throw new Error('stims out of range');
            const ids = allIds(ctx);
            if (new Set(ids).size !== ids.length) throw new Error('duplicate ids');
            for (const slot of ['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
              const e = ctx.inv.equipped[slot];
              if (e && e.kind !== slot) throw new Error('item in wrong slot');
            }
          }
          return true;
        },
      ),
      { numRuns: 150 },
    );
  });

  test('restock is deterministic per seed', () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      const inv = starterInventory(rng);
      const stock: StockShape = { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 };
      restock(rng, stock, inv, { level: 4, characterLevel: 4, deaths: 1 });
      return JSON.stringify([stock, inv.nextId]);
    };
    fc.assert(
      fc.property(fc.integer(), (s) => {
        const a = run(s);
        return a === run(s);
      }),
      { numRuns: 30 },
    );
  });
});
