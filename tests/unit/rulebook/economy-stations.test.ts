import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import {
  applyEconomyCommand,
  calibrateCost,
  type EconomyCtx,
  previewWorkshop,
  priceOf,
  redactionPriceFor,
  restock,
  type StockShape,
  scrapValue,
  stimPrice,
  type WorkshopOrder,
} from '../../../src/sim/economy';
import {
  calibratedStats,
  type GenOptions,
  generateItem,
  makePropBrick,
  rollDrops,
  sheet,
  starterInventory,
  tierWeights,
} from '../../../src/sim/items/index';
import { DROP_TABLE } from '../../../src/sim/items/tuning';
import { INVENTORY_CAPACITY, type Item, MAX_STIMS } from '../../../src/sim/items/types';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { refreshStats, vendorStock } from '../../../src/sim/systems/flow';
import { breakProp } from '../../../src/sim/systems/props';
import type { Command } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import { cellAt } from '../../../src/sim/world/nav';
import { Drop, Health, PropEntity, Run } from '../../../src/sim/world/traits';
import { addBagKit } from '../fixtures/bagKit';
import {
  actions,
  hpOf,
  inv,
  makeSim,
  must,
  placePlayer,
  player,
  refSim,
  run,
  runState,
} from '../sim/helpers';

type Sim = ReturnType<typeof makeSim>;
type VendorEvent = Extract<SimEvent, { type: 'vendor' }>;

/** Scrip in the starting purse. */
const STARTING_SCRIP = 40;

/** One step with the given commands. Returns the vendor events that step emitted. */
function send(sim: Sim, ...commands: Command[]): VendorEvent[] {
  step(sim, actions({ commands }));
  return sim.events.filter((e): e is VendorEvent => e.type === 'vendor');
}

function stationOf(sim: Sim, kind: string) {
  return must(sim.level.stations.find((s) => s.kind === kind));
}

/** Puts the player `d` metres from the station (walkable spot when one exists) and settles one step. */
function placeAt(sim: Sim, kind: string, d: number): void {
  const st = stationOf(sim, kind);
  let spot: { x: number; z: number } | null = null;
  for (let i = 0; i < 16 && !spot; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = st.x + Math.cos(a) * d;
    const z = st.z + Math.sin(a) * d;
    const c = cellAt(sim.nav, x, z);
    if (c >= 0 && sim.nav.walk[c] === 1) spot = { x, z };
  }
  if (!spot) spot = { x: st.x + d, z: st.z };
  placePlayer(sim, spot.x, spot.z);
  step(sim, actions());
}

/** Generates an item and puts it in the bag. */
function bagItem(sim: Sim, opts: GenOptions): Item {
  const i = inv(sim);
  const item = generateItem(sim.rng.loot, i, opts);
  i.items.push(item);
  return item;
}

function fillBag(sim: Sim): void {
  const i = inv(sim);
  while (i.items.length < INVENTORY_CAPACITY) bagItem(sim, { tier: 1, level: 1, kind: 'head' });
}

function emptyStock(): StockShape {
  return { merchant: [], gaffer: [], supervisor: [], gamblePrice: 0, stimPrice: 0 };
}

function bagIds(sim: Sim): number[] {
  return inv(sim).items.map((it) => it.id);
}

/** Context for pulling the vending machine directly through the economy command. */
function pullCtx(sim: Sim, friction: number, level = 1): EconomyCtx {
  return {
    inv: inv(sim),
    stock: vendorStock(sim),
    rng: sim.rng.loot,
    near: 'vending',
    events: [],
    level,
    characterLevel: level,
    friction,
  };
}

/* ========================================================================== */
/* Stations, range and refusals                                               */
/* ========================================================================== */

describe('Stations, range and refusals', () => {
  test('Station in range: the player 2.0 m from the Prop Table has proptable active and scrap works', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 2.0);
    expect(runState(sim).nearStation).toBe('proptable');
    const item = bagItem(sim, { tier: 1, level: 1, kind: 'weapon', weaponClass: 'halberd' });
    const tapeBefore = inv(sim).currencies.tape;
    send(sim, { type: 'scrap', itemId: item.id });
    expect(inv(sim).items.some((it) => it.id === item.id)).toBe(false);
    expect(inv(sim).currencies.tape).toBeGreaterThan(tapeBefore);
  });

  test('scrapping four metres from the Prop Table is denied and leaves the item intact', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 4);
    const item = bagItem(sim, { tier: 1, level: 1, kind: 'weapon', weaponClass: 'halberd' });
    expect(send(sim, { type: 'scrap', itemId: item.id }).map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).items).toContainEqual(item);
  });
  test('Out of range: 4.0 m from every station gives an empty near-station and a buy is denied', () => {
    const sim = makeSim();
    const xs = sim.level.stations.map((s) => s.x);
    const zs = sim.level.stations.map((s) => s.z);
    let spot: { x: number; z: number } | null = null;
    for (let x = Math.min(...xs) - 8; x <= Math.max(...xs) + 8 && !spot; x += 0.25) {
      for (let z = Math.min(...zs) - 8; z <= Math.max(...zs) + 8 && !spot; z += 0.25) {
        const dmin = Math.min(...sim.level.stations.map((s) => Math.hypot(s.x - x, s.z - z)));
        if (dmin >= 3.8 && dmin <= 4.2) spot = { x, z };
      }
    }
    expect(spot).not.toBeNull();
    const p = must(spot);
    placePlayer(sim, p.x, p.z);
    step(sim, actions());
    expect(runState(sim).nearStation).toBe('');
    const ev = send(sim, { type: 'buy', station: 'merchant', index: 0 });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
  });

  test('Nearest wins: with two stations inside 3.5 m, the nearer one is the active station', () => {
    // Built hubs keep every pair of stations more than 11 m apart, so this drives the rule on a
    // synthetic two-station layout around the player. The farther station is listed first.
    const sim = makeSim();
    placePlayer(sim, 10, 10);
    sim.level.stations.splice(
      0,
      sim.level.stations.length,
      { kind: 'proptable', x: 10, z: 11.8, rot: 0 },
      { kind: 'merchant', x: 11, z: 10, rot: 0 },
    );
    step(sim, actions());
    expect(runState(sim).nearStation).toBe('merchant');
    expect(runState(sim).nearStationIndex).toBe(1);
  });

  test('Denied changes nothing: a buy refused for lack of Scrip leaves Scrip, bag and stock alone and emits one denied event', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    inv(sim).currencies.scrip = 10;
    expect(must(vendorStock(sim).merchant[0]).price).toBeGreaterThan(10);
    const bagBefore = bagIds(sim);
    const stockBefore = vendorStock(sim).merchant.map((e) => e.item.id);
    const ev = send(sim, { type: 'buy', station: 'merchant', index: 0 });
    expect(inv(sim).currencies.scrip).toBe(10);
    expect(bagIds(sim)).toEqual(bagBefore);
    expect(vendorStock(sim).merchant.map((e) => e.item.id)).toEqual(stockBefore);
    expect(ev.length).toBe(1);
    expect(ev[0]?.action).toBe('denied');
  });
});

/* ========================================================================== */
/* Currencies, sources and sinks                                              */
/* ========================================================================== */

describe('Currencies, sources and sinks', () => {
  test('Crate Scrip: a broken crate drops between 2 and 6 Scrip', () => {
    const amounts: number[] = [];
    for (let seed = 1; seed <= 30; seed++) {
      const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
      const crate = must(sim.world.query(PropEntity).find((e) => must(e.get(PropEntity)).kind === 'crate'));
      breakProp(sim, crate);
      for (const e of sim.world.query(Drop)) {
        const d = must(e.get(Drop));
        if (d.what === 'scrip') amounts.push(d.amount);
      }
      destroySim(sim);
    }
    expect(amounts.length).toBe(30);
    for (const a of amounts) {
      expect(a).toBeGreaterThanOrEqual(2);
      expect(a).toBeLessThanOrEqual(6);
    }
    expect(new Set(amounts).size).toBeGreaterThan(1);
  });

  test('Tape from scrap: scrapping raises Tape & Bolts and changes no Scrip', () => {
    const sim = makeSim();
    addBagKit(sim.rng.loot, inv(sim));
    placeAt(sim, 'proptable', 1.2);
    const item = bagItem(sim, { tier: 2, level: 3, kind: 'chest' });
    const expected = scrapValue(item);
    send(sim, { type: 'scrap', itemId: item.id });
    expect(inv(sim).currencies.tape).toBe(expected);
    expect(inv(sim).currencies.scrip).toBe(STARTING_SCRIP);
  });

  test('Redactions only through Friction: a run at Friction 0 with no camera posts keeps Redactions at 0', () => {
    const rng = createRng(7);
    const kinds = Object.keys(DROP_TABLE) as EnemyKind[];
    for (const kind of kinds) {
      const inv0 = starterInventory(rng);
      for (let i = 0; i < 2000; i++) {
        const drops = rollDrops(rng, inv0, {
          enemyKind: kind,
          elite: i % 2 === 0,
          level: 5,
          characterLevel: 5,
          friction: 0,
          compliance: 0,
          scripPct: 0,
        });
        expect(drops.some((d) => d.what === 'redaction')).toBe(false);
      }
    }
    const sim = refSim();
    expect(runState(sim).friction).toBe(0);
    run(sim, actions(), 600);
    expect(inv(sim).currencies.redactions).toBe(0);
  });

  test('Starting purse: a new run has 0 Scrip, 0 Tape & Bolts and 0 Redactions', () => {
    const sim = makeSim();
    expect(inv(sim).currencies).toEqual({ scrip: 0, tape: 0, redactions: 0 });
  });
});

/* ========================================================================== */
/* Merchant-09 stock and purchases                                            */
/* ========================================================================== */

describe('Merchant-09 stock and purchases', () => {
  test('Buy with enough Scrip: 40 Scrip buys a 20 entry, Scrip is 20, item in bag, entry gone, buy event', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    const item = generateItem(sim.rng.loot, inv(sim), { tier: 1, level: 1, kind: 'chest' });
    expect(priceOf(item)).toBe(20);
    const stock = vendorStock(sim);
    stock.merchant = [
      { item, price: priceOf(item), currency: 'scrip' },
      {
        item: generateItem(sim.rng.loot, inv(sim), { tier: 1, level: 1, kind: 'head' }),
        price: 20,
        currency: 'scrip',
      },
    ];
    inv(sim).currencies.scrip = STARTING_SCRIP;
    const ev = send(sim, { type: 'buy', station: 'merchant', index: 0 });
    expect(inv(sim).currencies.scrip).toBe(20);
    expect(bagIds(sim)).toContain(item.id);
    expect(vendorStock(sim).merchant.length).toBe(1);
    expect(ev.map((e) => e.action)).toEqual(['buy']);
  });

  test('Cannot afford: 40 Scrip against a pricey Tier 2 entry changes nothing and emits a denied event', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    const item = generateItem(sim.rng.loot, inv(sim), { tier: 2, level: 3, kind: 'chest' });
    const cost = priceOf(item);
    expect(cost).toBeGreaterThan(STARTING_SCRIP);
    vendorStock(sim).merchant = [{ item, price: cost, currency: 'scrip' }];
    inv(sim).currencies.scrip = STARTING_SCRIP;
    const bag = bagIds(sim);
    const ev = send(sim, { type: 'buy', station: 'merchant', index: 0 });
    expect(inv(sim).currencies.scrip).toBe(STARTING_SCRIP);
    expect(bagIds(sim)).toEqual(bag);
    expect(vendorStock(sim).merchant.length).toBe(1);
    expect(ev.map((e) => e.action)).toEqual(['denied']);
  });

  test('Bag full: with 40 items an affordable purchase is denied and Scrip is unchanged', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    fillBag(sim);
    const item = generateItem(sim.rng.loot, inv(sim), { tier: 1, level: 1, kind: 'chest' });
    vendorStock(sim).merchant = [{ item, price: 23, currency: 'scrip' }];
    inv(sim).currencies.scrip = STARTING_SCRIP;
    const ev = send(sim, { type: 'buy', station: 'merchant', index: 0 });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.scrip).toBe(STARTING_SCRIP);
    expect(inv(sim).items.length).toBe(INVENTORY_CAPACITY);
  });

  test('Stock size and first slot: 200 restocks always give 6 to 8 entries with a weapon first', () => {
    const rng = createRng(7);
    const inv0 = starterInventory(rng);
    const shape = emptyStock();
    for (let i = 0; i < 200; i++) {
      restock(rng, shape, inv0, { level: 1 + (i % 12), characterLevel: 1 + (i % 12), deaths: 0 });
      expect(shape.merchant.length).toBeGreaterThanOrEqual(6);
      expect(shape.merchant.length).toBeLessThanOrEqual(8);
      expect(shape.merchant[0]?.item.kind).toBe('weapon');
    }
  });

  test('Tier mix once Rare is unlocked: 10000 merchant entries are about 50, 35 and 15 percent tiers 1, 2 and 3', () => {
    const rng = createRng(7);
    const inv0 = starterInventory(rng);
    const shape = emptyStock();
    const counts: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
    let n = 0;
    while (n < 10000) {
      restock(rng, shape, inv0, { level: 1, characterLevel: 6, deaths: 0 });
      for (const e of shape.merchant) {
        if (n >= 10000) break;
        if (e.item.tier > 3) throw new Error('merchant exceeded tier 3');
        counts[e.item.tier as 1 | 2 | 3]++;
        n++;
      }
    }
    expect(Math.abs(counts[1] / 100 - 50)).toBeLessThanOrEqual(2);
    expect(Math.abs(counts[2] / 100 - 35)).toBeLessThanOrEqual(2);
    expect(Math.abs(counts[3] / 100 - 15)).toBeLessThanOrEqual(2);
  });
});

/* ========================================================================== */
/* Selling and stims                                                          */
/* ========================================================================== */

describe('Selling and stims', () => {
  test('Sell a bag item: a 147 item leaves the bag and Scrip rises by 147', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    const item = bagItem(sim, { tier: 3, level: 5, kind: 'chest' });
    item.value = 147;
    inv(sim).currencies.scrip = STARTING_SCRIP;
    send(sim, { type: 'sell', itemId: item.id });
    expect(bagIds(sim)).not.toContain(item.id);
    expect(inv(sim).currencies.scrip).toBe(STARTING_SCRIP + 147);
  });

  test('Equipped items are refused: a sell naming the equipped weapon is denied', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    const weapon = must(inv(sim).equipped.weapon);
    const scrip = inv(sim).currencies.scrip;
    const ev = send(sim, { type: 'sell', itemId: weapon.id });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).equipped.weapon?.id).toBe(weapon.id);
    expect(inv(sim).currencies.scrip).toBe(scrip);
  });

  test('Buy a stim: at restock level 1 with 30 Scrip and 2 stims, buying index -1 leaves 5 Scrip and 3 stims', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    expect(vendorStock(sim).stimPrice).toBe(stimPrice(1));
    inv(sim).currencies.scrip = 30;
    inv(sim).stims = 2;
    send(sim, { type: 'buy', station: 'merchant', index: -1 });
    expect(inv(sim).currencies.scrip).toBe(5);
    expect(inv(sim).stims).toBe(3);
  });

  test('Stim cap: with 5 stims a further stim purchase is denied', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    inv(sim).stims = MAX_STIMS;
    inv(sim).currencies.scrip = 100;
    const ev = send(sim, { type: 'buy', station: 'merchant', index: -1 });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).stims).toBe(MAX_STIMS);
    expect(inv(sim).currencies.scrip).toBe(100);
  });

  test('Prop brick sells for nothing: a sold brick leaves the bag and Scrip rises by 0', () => {
    const sim = makeSim();
    placeAt(sim, 'merchant', 1.2);
    const brick = makePropBrick(sim.rng.loot, inv(sim), 1);
    inv(sim).items.push(brick);
    inv(sim).currencies.scrip = STARTING_SCRIP;
    send(sim, { type: 'sell', itemId: brick.id });
    expect(bagIds(sim)).not.toContain(brick.id);
    expect(inv(sim).currencies.scrip).toBe(STARTING_SCRIP);
  });
});

/* ========================================================================== */
/* The Gaffer sells lens gems                                                 */
/* ========================================================================== */

describe('The Gaffer sells lens gems', () => {
  test('Distinct lenses: 200 restocks give 3 to 4 gaffer gems with no repeated lens effect', () => {
    const rng = createRng(7);
    const inv0 = starterInventory(rng);
    const shape = emptyStock();
    for (let i = 0; i < 200; i++) {
      restock(rng, shape, inv0, { level: 1 + (i % 10), characterLevel: 6 + (i % 10), deaths: 0 });
      expect(shape.gaffer.length).toBeGreaterThanOrEqual(3);
      expect(shape.gaffer.length).toBeLessThanOrEqual(4);
      const effects = shape.gaffer.map((e) => e.item.effects[0]);
      expect(new Set(effects).size).toBe(effects.length);
      for (const e of shape.gaffer) expect(e.item.kind).toBe('lens');
    }
  });

  test('Price of a level 1 lens: a player with 40 Scrip sees price 105 and a buy is denied', () => {
    const sim = makeSim();
    addBagKit(sim.rng.loot, inv(sim));
    placeAt(sim, 'gaffer', 1.2);
    restock(sim.rng.loot, vendorStock(sim), inv(sim), { level: 1, characterLevel: 6, deaths: 0 });
    const gems = vendorStock(sim).gaffer;
    expect(gems.length).toBeGreaterThanOrEqual(3);
    for (const g of gems) {
      expect(g.item.level).toBe(1);
      expect(g.price).toBe(105);
    }
    const ev = send(sim, { type: 'buy', station: 'gaffer', index: 0 });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.scrip).toBe(STARTING_SCRIP);
  });

  test('Buying a lens: 300 Scrip buys a level 5 lens priced 190, leaving 110 Scrip with the lens in the bag', () => {
    const sim = makeSim();
    placeAt(sim, 'gaffer', 1.2);
    const gem = generateItem(sim.rng.loot, inv(sim), { kind: 'lens', level: 5, tier: 3 });
    expect(priceOf(gem)).toBe(190);
    vendorStock(sim).gaffer = [{ item: gem, price: 190, currency: 'scrip' }];
    inv(sim).currencies.scrip = 300;
    send(sim, { type: 'buy', station: 'gaffer', index: 0 });
    expect(inv(sim).currencies.scrip).toBe(110);
    expect(bagIds(sim)).toContain(gem.id);
  });

  test('Lens is not equippable: an equip naming a lens gem changes nothing', () => {
    const sim = makeSim();
    const gem = bagItem(sim, { kind: 'lens', level: 5, tier: 3 });
    const equippedBefore = { ...inv(sim).equipped };
    const bag = bagIds(sim);
    send(sim, { type: 'equip', itemId: gem.id });
    expect(bagIds(sim)).toEqual(bag);
    expect(inv(sim).equipped).toEqual(equippedBefore);
  });
});

/* ========================================================================== */
/* The Script Supervisor sells cue cores for Redactions                       */
/* ========================================================================== */

describe('The Script Supervisor sells cue cores for Redactions', () => {
  test('Price in Redactions: a restock at level 4 prices every supervisor entry at 3 Redactions', () => {
    const rng = createRng(7);
    const shape = emptyStock();
    restock(rng, shape, starterInventory(rng), { level: 4, characterLevel: 6, deaths: 0 });
    expect(shape.supervisor.length).toBeGreaterThanOrEqual(3);
    expect(redactionPriceFor(4)).toBe(3);
    for (const e of shape.supervisor) {
      expect(e.price).toBe(3);
      expect(e.currency).toBe('redactions');
    }
  });

  test('Not enough Redactions: 2 Redactions against a cue priced 3 is denied and Scrip is untouched', () => {
    const sim = makeSim();
    placeAt(sim, 'supervisor', 1.2);
    const cue = generateItem(sim.rng.loot, inv(sim), { kind: 'cue', level: 1 });
    vendorStock(sim).supervisor = [{ item: cue, price: 3, currency: 'redactions' }];
    inv(sim).currencies.redactions = 2;
    inv(sim).currencies.scrip = STARTING_SCRIP;
    const ev = send(sim, { type: 'buy', station: 'supervisor', index: 0 });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.redactions).toBe(2);
    expect(inv(sim).currencies.scrip).toBe(STARTING_SCRIP);
  });

  test('Purchase: 5 Redactions buy a cue priced 3, leaving 2 Redactions with the cue in the bag', () => {
    const sim = makeSim();
    placeAt(sim, 'supervisor', 1.2);
    const cue = generateItem(sim.rng.loot, inv(sim), { kind: 'cue', level: 1 });
    vendorStock(sim).supervisor = [{ item: cue, price: 3, currency: 'redactions' }];
    inv(sim).currencies.redactions = 5;
    send(sim, { type: 'buy', station: 'supervisor', index: 0 });
    expect(inv(sim).currencies.redactions).toBe(2);
    expect(bagIds(sim)).toContain(cue.id);
  });
});

/* ========================================================================== */
/* Vending Machine pull                                                       */
/* ========================================================================== */

describe('Vending Machine pull', () => {
  test('Gamble pays the price: 100 Scrip at level 1 becomes 40 and one item or prop brick is in the bag', () => {
    const sim = makeSim();
    placeAt(sim, 'vending', 1.2);
    expect(vendorStock(sim).gamblePrice).toBe(60);
    inv(sim).currencies.scrip = 100;
    const before = inv(sim).items.length;
    send(sim, { type: 'gamble' });
    expect(inv(sim).currencies.scrip).toBe(40);
    expect(inv(sim).items.length).toBe(before + 1);
  });

  test('Brick rate: 10000 pulls give about 500 prop bricks, within 5 sigma', () => {
    const sim = makeSim();
    const ctx = pullCtx(sim, 0);
    let bricks = 0;
    for (let i = 0; i < 10000; i++) {
      ctx.inv.items.length = 0;
      ctx.inv.currencies.scrip = 1e9;
      applyEconomyCommand({ type: 'gamble' }, ctx);
      if (must(ctx.inv.items[0]).kind === 'prop') bricks++;
    }
    const sigma = Math.sqrt(10000 * 0.05 * 0.95);
    expect(Math.abs(bricks - 500)).toBeLessThanOrEqual(5 * sigma);
  });

  test('the first two vending ceilings permit only Common then only Uncommon gear', () => {
    for (const [level, tier] of [
      [1, 1],
      [3, 2],
    ] as const) {
      const ctx = pullCtx(makeSim(), 0, level);
      const tiers = new Set<number>();
      for (let i = 0; i < 10000; i++) {
        ctx.inv.items.length = 0;
        ctx.inv.currencies.scrip = 1e9;
        applyEconomyCommand({ type: 'gamble' }, ctx);
        const item = must(ctx.inv.items[0]);
        if (item.kind !== 'prop') tiers.add(item.tier);
      }
      expect([...tiers]).toEqual([tier]);
    }
  });
  test('Never tier 1 once Uncommon is unlocked: 10000 pulls never give a gear item of tier 1', () => {
    const sim = makeSim();
    const ctx = pullCtx(sim, 0, 3);
    for (let i = 0; i < 10000; i++) {
      ctx.inv.items.length = 0;
      ctx.inv.currencies.scrip = 1e9;
      applyEconomyCommand({ type: 'gamble' }, ctx);
      const item = must(ctx.inv.items[0]);
      // A prop brick is tier 1 in the data but is not gear; only gear counts for this rule.
      if (item.kind !== 'prop') expect(item.tier).not.toBe(1);
    }
  });

  test('Tier 6 follows Friction at Lv 25+ and is strictly gated at Lv 1', () => {
    const count6 = (friction: number, level: number, pulls: number): number => {
      const sim = makeSim();
      const ctx = pullCtx(sim, friction, level);
      let n = 0;
      for (let i = 0; i < pulls; i++) {
        ctx.inv.items.length = 0;
        ctx.inv.currencies.scrip = 1e9;
        applyEconomyCommand({ type: 'gamble' }, ctx);
        const item = must(ctx.inv.items[0]);
        if (item.kind !== 'prop' && item.tier === 6) n++;
      }
      return n;
    };
    // Lv 1 cannot roll Tier 6 even at Friction 100
    expect(count6(0, 1, 10_000)).toBe(0);
    expect(count6(100, 1, 10_000)).toBe(0);

    // At Lv 25+, Friction 100 boosts Tier 6 weight by 2.5x over Friction 0 and yields Tier 6 pulls
    const w0 = tierWeights({ level: 35, elite: false, friction: 0 })[6];
    const w100 = tierWeights({ level: 35, elite: false, friction: 100 })[6];
    expect(w100).toBeCloseTo(w0 * 2.5, 9);
    expect(count6(100, 35, 40000)).toBeGreaterThan(0);
  });

  test('Cannot afford: 59 Scrip against a price of 60 is denied and Scrip stays 59', () => {
    const sim = makeSim();
    placeAt(sim, 'vending', 1.2);
    inv(sim).currencies.scrip = 59;
    const ev = send(sim, { type: 'gamble' });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.scrip).toBe(59);
  });
});

/* ========================================================================== */
/* Prop Table scrapping                                                       */
/* ========================================================================== */

describe('Prop Table scrapping', () => {
  test('Scrap a tier 3: a tier 3 level 5 item of calibration 2 gives 40 Tape & Bolts and is gone', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const item = bagItem(sim, { tier: 3, level: 5, kind: 'chest' });
    item.calibration = 2;
    send(sim, { type: 'scrap', itemId: item.id });
    expect(inv(sim).currencies.tape).toBe(40);
    expect(bagIds(sim)).not.toContain(item.id);
  });

  test('Equipped items cannot be scrapped: a scrap naming the equipped weapon is denied', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const weapon = must(inv(sim).equipped.weapon);
    const ev = send(sim, { type: 'scrap', itemId: weapon.id });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).equipped.weapon?.id).toBe(weapon.id);
    expect(inv(sim).currencies.tape).toBe(0);
  });

  test('Brick: a scrapped prop brick gives 1 Tape & Bolts', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const brick = makePropBrick(sim.rng.loot, inv(sim), 1);
    inv(sim).items.push(brick);
    send(sim, { type: 'scrap', itemId: brick.id });
    expect(inv(sim).currencies.tape).toBe(1);
    expect(bagIds(sim)).not.toContain(brick.id);
  });

  test('Calibration is not lost value: the calibration 5 item yields 5 more Tape & Bolts than the calibration 0 twin', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const plain = bagItem(sim, { tier: 2, level: 3, kind: 'chest' });
    const twin = bagItem(sim, { tier: 2, level: 3, kind: 'chest' });
    twin.calibration = 5;
    send(sim, { type: 'scrap', itemId: plain.id });
    const afterPlain = inv(sim).currencies.tape;
    send(sim, { type: 'scrap', itemId: twin.id });
    const afterTwin = inv(sim).currencies.tape;
    expect(afterTwin - afterPlain - afterPlain).toBe(5);
  });
});

/* ========================================================================== */
/* Prop Table calibration                                                     */
/* ========================================================================== */

describe('Prop Table calibration', () => {
  test('Calibrate once: a level 5 item at 0 with 10 Tape & Bolts ends at calibration 1, 3 Tape & Bolts and 6 percent more damage', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const item = bagItem(sim, { tier: 1, level: 5, kind: 'weapon', weaponClass: 'halberd' });
    const dmgBefore = calibratedStats(item).damage ?? 0;
    expect(calibrateCost(item)).toBe(7);
    inv(sim).currencies.tape = 10;
    send(sim, { type: 'calibrate', itemId: item.id });
    expect(item.calibration).toBe(1);
    expect(inv(sim).currencies.tape).toBe(3);
    expect((calibratedStats(item).damage ?? 0) / dmgBefore).toBeCloseTo(1.06, 6);
  });

  test('Not enough Tape: 6 Tape & Bolts against a cost of 7 is denied', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const item = bagItem(sim, { tier: 1, level: 5, kind: 'weapon', weaponClass: 'halberd' });
    expect(calibrateCost(item)).toBe(7);
    inv(sim).currencies.tape = 6;
    const ev = send(sim, { type: 'calibrate', itemId: item.id });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.tape).toBe(6);
    expect(item.calibration).toBe(0);
  });

  test('Cap: calibrating an item already at 15 is denied and nothing is spent', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const item = bagItem(sim, { tier: 1, level: 5, kind: 'weapon', weaponClass: 'halberd' });
    item.calibration = 15;
    inv(sim).currencies.tape = 1000;
    const ev = send(sim, { type: 'calibrate', itemId: item.id });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.tape).toBe(1000);
    expect(item.calibration).toBe(15);
  });

  test('Equipped items can be calibrated: the stat sheet is recomputed in the next step', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    refreshStats(sim);
    const weapon = must(inv(sim).equipped.weapon);
    const before = sim.p.stats.damage ?? 0;
    inv(sim).currencies.tape = 100;
    send(sim, { type: 'calibrate', itemId: weapon.id });
    expect(weapon.calibration).toBe(1);
    expect(sim.p.stats.damage).toBe(sheet(inv(sim).equipped).damage);
    expect(sim.p.stats.damage).toBeGreaterThan(before);
  });

  test('Gems are refused: calibrate naming a lens gem is denied', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const gem = bagItem(sim, { kind: 'lens', level: 5, tier: 3 });
    inv(sim).currencies.tape = 100;
    const ev = send(sim, { type: 'calibrate', itemId: gem.id });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.tape).toBe(100);
    expect(gem.calibration).toBe(0);
  });
});

/* ========================================================================== */
/* Prop Table sockets                                                         */
/* ========================================================================== */

describe('Prop Table sockets', () => {
  test('Socket a lens: a tier 5 frame takes a lens gem from the bag into its lens socket', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const frame = bagItem(sim, { tier: 5, level: 5, kind: 'chest' });
    expect(frame.sockets).not.toBeNull();
    const gem = bagItem(sim, { kind: 'lens', level: 5, tier: 3 });
    send(sim, { type: 'socket', frameId: frame.id, gemId: gem.id });
    expect(frame.sockets?.lens?.id).toBe(gem.id);
    expect(bagIds(sim)).not.toContain(gem.id);
  });

  test('Replace returns the old gem: a second lens returns the first to the bag', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const frame = bagItem(sim, { tier: 5, level: 5, kind: 'chest' });
    const first = bagItem(sim, { kind: 'lens', level: 5, tier: 3 });
    const second = bagItem(sim, { kind: 'lens', level: 5, tier: 3 });
    send(sim, { type: 'socket', frameId: frame.id, gemId: first.id });
    send(sim, { type: 'socket', frameId: frame.id, gemId: second.id });
    expect(frame.sockets?.lens?.id).toBe(second.id);
    expect(bagIds(sim)).toContain(first.id);
    expect(bagIds(sim)).not.toContain(second.id);
  });

  test('Non-frames are refused: a tier 3 item named as the frame denies the socket and the gem stays put', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const notFrame = bagItem(sim, { tier: 3, level: 5, kind: 'chest' });
    const gem = bagItem(sim, { kind: 'lens', level: 5, tier: 3 });
    const ev = send(sim, { type: 'socket', frameId: notFrame.id, gemId: gem.id });
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(bagIds(sim)).toContain(gem.id);
    expect(notFrame.sockets).toBeNull();
  });

  test('Cue goes to the cue socket: a cue core leaves the lens socket unchanged', () => {
    const sim = makeSim();
    placeAt(sim, 'proptable', 1.2);
    const frame = bagItem(sim, { tier: 5, level: 5, kind: 'chest' });
    const lens = bagItem(sim, { kind: 'lens', level: 5, tier: 3 });
    send(sim, { type: 'socket', frameId: frame.id, gemId: lens.id });
    const cue = bagItem(sim, { kind: 'cue', level: 5, tier: 3 });
    send(sim, { type: 'socket', frameId: frame.id, gemId: cue.id });
    expect(frame.sockets?.cue?.id).toBe(cue.id);
    expect(frame.sockets?.lens?.id).toBe(lens.id);
  });
});

/* ========================================================================== */
/* Dubbing Booth reroll                                                       */
/* ========================================================================== */

describe('Dubbing Booth reroll', () => {
  const work = (sim: Sim, order: WorkshopOrder) =>
    send(sim, { type: 'workshop', order, token: previewWorkshop(inv(sim), order).token });
  const reroll = (sim: Sim, item: Item, affix: number) => work(sim, { op: 'reroll', itemId: item.id, affix });

  test('Reroll keeps count: affix 0 of a tier 3 level 5 item costs 58 and the affix count is unchanged', () => {
    const sim = makeSim();
    placeAt(sim, 'dubbing', 1.2);
    const item = bagItem(sim, { tier: 3, level: 5, kind: 'chest' });
    const count = item.affixes.length;
    inv(sim).currencies.scrip = 100;
    reroll(sim, item, 0);
    expect(inv(sim).currencies.scrip).toBe(100 - 58);
    expect(item.affixes.length).toBe(count);
  });

  test('New affix differs: rerolling a flat damage affix at index 0 gives index 0 a different affix id', () => {
    const sim = makeSim();
    placeAt(sim, 'dubbing', 1.2);
    const item = bagItem(sim, { tier: 3, level: 5, kind: 'weapon', weaponClass: 'halberd' });
    item.affixes[0] = { id: 'flat_damage', stat: 'damage', value: 1, paradox: false };
    inv(sim).currencies.scrip = 100;
    reroll(sim, item, 0);
    expect(item.affixes[0]?.id).toBe('flat_damage');
    work(sim, { op: 'take', itemId: item.id, affix: 0, choice: 0 });
    expect(item.affixes[0]?.id).not.toBe('flat_damage');
  });

  test('Out of range index: affix 7 on an item with 3 affixes is denied', () => {
    const sim = makeSim();
    placeAt(sim, 'dubbing', 1.2);
    const item = bagItem(sim, { tier: 3, level: 5, kind: 'chest' });
    item.affixes = item.affixes.slice(0, 3);
    const ids = item.affixes.map((a) => a.id);
    inv(sim).currencies.scrip = 100;
    const ev = reroll(sim, item, 7);
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.scrip).toBe(100);
    expect(item.affixes.map((a) => a.id)).toEqual(ids);
  });

  test('Not enough Scrip: a tier 3 level 5 reroll (58) with 57 Scrip is denied', () => {
    const sim = makeSim();
    placeAt(sim, 'dubbing', 1.2);
    const item = bagItem(sim, { tier: 3, level: 5, kind: 'chest' });
    const ids = item.affixes.map((a) => a.id);
    inv(sim).currencies.scrip = 57;
    const ev = reroll(sim, item, 0);
    expect(ev.map((e) => e.action)).toEqual(['denied']);
    expect(inv(sim).currencies.scrip).toBe(57);
    expect(item.affixes.map((a) => a.id)).toEqual(ids);
  });
});

/* ========================================================================== */
/* Restock rules                                                              */
/* ========================================================================== */

describe('Restock rules', () => {
  test('Restock changes the stock: dying and respawning in the hub gives a new merchant stock', () => {
    const sim = makeSim();
    const before = vendorStock(sim).merchant.map((e) => e.item.id);
    sim.world.set(Run, { ...runState(sim), flow: 'dead' });
    send(sim, { type: 'respawn' });
    expect(runState(sim).flow).toBe('playing');
    expect(runState(sim).deaths).toBe(1);
    expect(vendorStock(sim).merchant.map((e) => e.item.id)).not.toEqual(before);
  });

  test('Death leans toward armour: after 1 death about 93 percent of entries after the first are armour', () => {
    const rng = createRng(7);
    const inv0 = starterInventory(rng);
    const shape = emptyStock();
    let armour = 0;
    let total = 0;
    for (let i = 0; i < 200; i++) {
      restock(rng, shape, inv0, { level: 3, characterLevel: 3, deaths: 1 });
      for (const e of shape.merchant.slice(1)) {
        total++;
        if (e.item.kind !== 'weapon') armour++;
      }
    }
    const share = armour / total;
    expect(share).toBeGreaterThanOrEqual(0.9);
    expect(share).toBeLessThanOrEqual(0.96);
  });

  test('Pre-calibrated by deaths: with 3 deaths every armour piece has calibration 3', () => {
    const rng = createRng(7);
    const inv0 = starterInventory(rng);
    const shape = emptyStock();
    let checked = 0;
    for (let i = 0; i < 50; i++) {
      restock(rng, shape, inv0, { level: 3, characterLevel: 3, deaths: 3 });
      for (const e of shape.merchant.slice(1)) {
        if (e.item.kind === 'weapon') continue;
        checked++;
        expect(e.item.calibration).toBe(3);
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  test('Calibration is capped: with 9 deaths every armour piece has calibration 5', () => {
    const rng = createRng(7);
    const inv0 = starterInventory(rng);
    const shape = emptyStock();
    let checked = 0;
    for (let i = 0; i < 50; i++) {
      restock(rng, shape, inv0, { level: 3, characterLevel: 3, deaths: 9 });
      for (const e of shape.merchant.slice(1)) {
        if (e.item.kind === 'weapon') continue;
        checked++;
        expect(e.item.calibration).toBe(5);
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  test('Return from a sector also restocks: leaving a foundry through its exit regenerates the stock at the new restock level', () => {
    const sim = makeSim({ scene: 'foundry' });
    sim.world.set(Run, { ...runState(sim), exitOpen: true });
    placePlayer(sim, sim.level.exit.x, sim.level.exit.z);
    step(sim, actions({ interact: true }));
    expect(runState(sim).scene).toBe('hub');
    expect(runState(sim).sectorsCleared).toBe(1);
    const merchant = vendorStock(sim).merchant;
    expect(merchant.length).toBeGreaterThan(0);
    for (const e of merchant) expect(e.item.level).toBe(2);
  });
});

/* ========================================================================== */
/* Inventory commands                                                         */
/* ========================================================================== */

describe('Inventory commands', () => {
  test('Equip swaps: equipping a bag halberd puts the former weapon in the bag at the same index', () => {
    const sim = refSim();
    addBagKit(sim.rng.loot, inv(sim));
    const former = must(inv(sim).equipped.weapon);
    const halberd = generateItem(sim.rng.loot, inv(sim), {
      tier: 1,
      level: 1,
      kind: 'weapon',
      weaponClass: 'halberd',
    });
    inv(sim).items.splice(1, 0, halberd);
    send(sim, { type: 'equip', itemId: halberd.id });
    expect(inv(sim).equipped.weapon?.id).toBe(halberd.id);
    expect(inv(sim).items[1]?.id).toBe(former.id);
  });

  test('Unequip needs room: with 40 items in the bag, unequip changes nothing', () => {
    const sim = refSim();
    fillBag(sim);
    const weapon = must(inv(sim).equipped.weapon);
    send(sim, { type: 'unequip', slot: 'weapon' });
    expect(inv(sim).equipped.weapon?.id).toBe(weapon.id);
    expect(inv(sim).items.length).toBe(INVENTORY_CAPACITY);
  });

  test('Stim at half health: 50 of 100 with 2 stims leaves 1 stim and reaches 95 health after 60 steps', () => {
    const sim = refSim();
    player(sim).set(Health, { hp: 50, max: 100 });
    inv(sim).stims = 2;
    send(sim, { type: 'useStim' });
    run(sim, actions(), 59);
    expect(inv(sim).stims).toBe(1);
    expect(hpOf(player(sim))).toBeCloseTo(95, 6);
  });

  test('Stim at full health is refused: a stim at 100 of 100 leaves the stims unchanged', () => {
    const sim = refSim();
    player(sim).set(Health, { hp: 100, max: 100 });
    inv(sim).stims = 2;
    send(sim, { type: 'useStim' });
    expect(inv(sim).stims).toBe(2);
    expect(hpOf(player(sim))).toBe(100);
  });

  test('Second stim restarts the timer: a stim 20 steps after another heals a full 60 steps from that moment', () => {
    const sim = refSim();
    player(sim).set(Health, { hp: 20, max: 100 });
    inv(sim).stims = 2;
    send(sim, { type: 'useStim' });
    run(sim, actions(), 19);
    // 20 + 15.75 (35% instant of 45) + 20 * 0.4875 = 45.5
    expect(hpOf(player(sim))).toBeCloseTo(45.5, 6);
    send(sim, { type: 'useStim' });
    run(sim, actions(), 59);
    expect(inv(sim).stims).toBe(0);
    // 45.5 + 45 (full 60-step stim heal) = 90.5
    expect(hpOf(player(sim))).toBeCloseTo(90.5, 6);
  });
});
