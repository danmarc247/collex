import { expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { applyEconomyCommand, type EconomyCtx, gamblePrice, scrapValue } from '../../../src/sim/economy';
import {
  awardOutpostStanding,
  buyOutpostVendorOffer,
  createOutpostServicesState,
  executeOutpostRecipe,
  generateOutpostVendorStock,
  triggerOutpostRestock,
} from '../../../src/sim/economy/outpostServices';
import { generateItem, recomputeValue, starterInventory } from '../../../src/sim/items';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import { limitPurchase } from '../../../src/sim/items/resale';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { inventory } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';

// Scenario: Vending pull
test('vending resale cannot fund another pull, even after upgrading and loading', () => {
  const rng = createRng(7),
    inv = starterInventory(rng);
  const price = gamblePrice(20);
  const ctx: EconomyCtx = {
    inv,
    rng,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: price, stimPrice: 0 },
    near: 'vending',
    level: 20,
    characterLevel: 20,
    friction: 0,
    events: [],
  };
  for (let i = 0; i < 200; i++) {
    inv.currencies.scrip = price;
    ctx.near = 'vending';
    expect(applyEconomyCommand({ type: 'gamble' }, ctx)).toBe(true);
    const item = ItemSchema.parse(inv.items.pop());
    const tape = scrapValue(item);
    item.calibration = 15;
    recomputeValue(item);
    expect(scrapValue(item)).toBeLessThanOrEqual(tape);
    inv.items.push(item);
    ctx.near = 'merchant';
    expect(applyEconomyCommand({ type: 'sell', itemId: item.id }, ctx)).toBe(true);
    expect(inv.currencies.scrip).toBeLessThanOrEqual(Math.floor(price / 2));
  }
});

test('Mixed inventory preserves legacy, found and capped gear after an idle step', () => {
  const sim = createSim({ seed: 53, scene: 'hub' });
  try {
    const inv = inventory(sim.world);
    const rng = createRng(7);
    const bought = generateItem(rng, inv, { level: 20, tier: 4 });
    const found = generateItem(rng, inv, { level: 20, tier: 4 });
    const legacy = generateItem(rng, inv, { level: 20, tier: 3 });
    delete legacy.resale;
    limitPurchase(bought, 0);
    inv.items.push(bought, found, legacy);
    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    if (!save) throw new Error('Rejected save');
    const restored = createSim({ seed: 53, scene: 'hub', save });
    try {
      step(restored, noActions());
      const bag = inventory(restored.world).items;
      expect(bag.find((i) => i.id === legacy.id)?.value).toBe(legacy.value);
      expect(legacy.value).toBeGreaterThan(0);
      expect(bag.find((i) => i.id === bought.id)).toMatchObject({ value: 0, resale: bought.resale });
      expect(bag.find((i) => i.id === found.id)?.value).toBe(found.value);
      expect(found.value).toBeGreaterThan(0);
    } finally {
      destroySim(restored);
    }
  } finally {
    destroySim(sim);
  }
});

test('Acquired gear limits both quoted and settled returns for an odd purchase price', () => {
  for (const type of ['sell', 'scrap'] as const) {
    const rng = createRng(7);
    const inv = starterInventory(rng);
    const item = generateItem(rng, inv, { level: 20, tier: 5, kind: 'chest' });
    const common = generateItem(rng, inv, { level: 20, tier: 1, kind: 'chest' });
    expect(item.value).toBeGreaterThan(50);
    limitPurchase(item, 101);
    inv.items.push(item);
    const quote = type === 'sell' ? item.value : scrapValue(item);
    expect(quote).toBeLessThanOrEqual(type === 'sell' ? Math.min(50, common.value) : scrapValue(common));
    const currency = type === 'sell' ? 'scrip' : 'tape';
    const before = inv.currencies[currency];
    const ctx: EconomyCtx = {
      inv,
      rng,
      stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 0, stimPrice: 0 },
      near: type === 'sell' ? 'merchant' : 'proptable',
      level: 20,
      characterLevel: 20,
      friction: 0,
      events: [],
    };
    expect(applyEconomyCommand({ type, itemId: item.id }, ctx)).toBe(true);
    expect(inv.currencies[currency] - before).toBe(quote);
  }
});

const richCtx = (seed: number): EconomyCtx => {
  const rng = createRng(seed);
  const inv = starterInventory(rng);
  Object.assign(inv.currencies, { scrip: 90_000, tape: 900, redactions: 900 });
  return {
    inv,
    rng,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 0, stimPrice: 0 },
    near: 'proptable',
    level: 20,
    characterLevel: 20,
    friction: 0,
    events: [],
  };
};

test('Acquired gear: no station offer in any currency sells for more than half its Scrip price', () => {
  for (const station of ['merchant', 'gaffer', 'supervisor'] as const) {
    for (const currency of ['scrip', 'tape', 'redactions'] as const) {
      const ctx = richCtx(11);
      const item = generateItem(ctx.rng, ctx.inv, { level: 20, tier: 5, kind: 'weapon' });
      ctx.stock[station] = [{ item, price: 101, currency }];
      ctx.near = station;
      expect(applyEconomyCommand({ type: 'buy', station, index: 0 }, ctx)).toBe(true);
      const before = ctx.inv.currencies.scrip;
      ctx.near = 'merchant';
      expect(applyEconomyCommand({ type: 'sell', itemId: item.id }, ctx)).toBe(true);
      expect(ctx.inv.currencies.scrip - before, `${station} ${currency}`).toBeLessThanOrEqual(
        currency === 'scrip' ? 50 : 0,
      );
    }
  }
});

test('Acquired gear: outpost offers stay unprofitable through restocks', () => {
  for (const hub of ['hub_foundry', 'hub_gallery', 'hub_bleach', 'hub_collapse'] as const) {
    const state = createOutpostServicesState(5, 5);
    for (let cycle = 0; cycle < 4; cycle++) {
      const vendorCtx = { level: 20, friction: 10 };
      const { inv } = richCtx(5);
      const { offers } = generateOutpostVendorStock(state, hub, vendorCtx);
      for (let i = 0; i < offers.length; i++) {
        Object.assign(inv.currencies, { scrip: 90_000, tape: 900, redactions: 900 });
        const bought = buyOutpostVendorOffer(state, inv, hub, i, vendorCtx);
        if (!bought.ok || !bought.item) continue;
        const spent = bought.currency === 'scrip' ? bought.pricePaid : 0;
        expect(bought.item.value, `${hub} offer ${i}`).toBeLessThanOrEqual(Math.floor(spent / 2));
      }
      triggerOutpostRestock(state, hub);
    }
  }
});

test('Acquired gear: a forged item returns at most half the Scrip put in', () => {
  const state = createOutpostServicesState(606, 5);
  awardOutpostStanding(state, 'hub_collapse', 200, 'supply');
  const { inv } = richCtx(606);
  const res = executeOutpostRecipe(state, inv, 'hub_collapse', {
    recipeId: 'collapse_paradox_forge',
    level: 24,
    friction: 80,
    kind: 'chest',
  });
  if (!res.ok || !res.item) throw new Error(`not forged: ${res.reason}`);
  const common = generateItem(createRng(1), inv, { level: 24, tier: 1, kind: 'chest' });
  expect(res.item.value).toBeLessThanOrEqual(Math.floor(res.costSpent.scrip / 2));
  expect(scrapValue(res.item)).toBeLessThanOrEqual(scrapValue(common));
});

test('Repeated upgrades: a refused try fixes nothing, a successful one fixes both returns for good', () => {
  const ctx = richCtx(3);
  const { inv } = ctx;
  const item = generateItem(ctx.rng, inv, { level: 20, tier: 3, kind: 'chest' });
  inv.items.push(item);
  const scrip = item.value;
  const alloy = scrapValue(item);

  inv.currencies.tape = 0;
  expect(applyEconomyCommand({ type: 'calibrate', itemId: item.id }, ctx)).toBe(false);
  expect(item).toMatchObject({ calibration: 0, value: scrip });
  expect(item.resale).toBeUndefined();

  inv.currencies.tape = 900;
  for (let i = 0; i < 3; i++)
    expect(applyEconomyCommand({ type: 'calibrate', itemId: item.id }, ctx)).toBe(true);
  const state = createOutpostServicesState(9, 5);
  awardOutpostStanding(state, 'hub_bleach', 200, 'supply');
  const up = executeOutpostRecipe(state, inv, 'hub_bleach', {
    recipeId: 'bleach_frame_ascend',
    itemId: item.id,
  });
  expect(up.ok, up.ok ? '' : String(up.reason)).toBe(true);
  expect(item.tier).toBe(5);

  const loaded = ItemSchema.parse(JSON.parse(JSON.stringify(item)));
  recomputeValue(loaded);
  expect(loaded.value).toBeLessThanOrEqual(scrip);
  expect(scrapValue(loaded)).toBeLessThanOrEqual(alloy);
});
