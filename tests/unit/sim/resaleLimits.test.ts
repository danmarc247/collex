import { expect, test } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { applyEconomyCommand, type EconomyCtx, gamblePrice, scrapValue } from '../../../src/sim/economy';
import { generateItem, recomputeValue, starterInventory } from '../../../src/sim/items';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import { limitPurchase } from '../../../src/sim/items/resale';
import { createRng } from '../../../src/sim/rng';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { inventory } from '../../../src/sim/systems/internal';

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
