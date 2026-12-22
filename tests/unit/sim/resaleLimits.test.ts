import { expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { applyEconomyCommand, type EconomyCtx, gamblePrice, scrapValue } from '../../../src/sim/economy';
import { generateItem, recomputeValue, starterInventory } from '../../../src/sim/items';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import { limitPurchase } from '../../../src/sim/items/resale';
import { createRng } from '../../../src/sim/rng';
import { parseSave, toSave } from '../../../src/sim/save';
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

test('a non-Scrip purchase stays cashless after restoring a character, while found loot keeps its value', () => {
  const sim = createSim({ seed: 53, scene: 'hub' });
  try {
    const inv = inventory(sim.world);
    const rng = createRng(7);
    const bought = generateItem(rng, inv, { level: 20, tier: 4 });
    const found = generateItem(rng, inv, { level: 20, tier: 4 });
    limitPurchase(bought, 0);
    inv.items.push(bought, found);
    const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    if (!save) throw new Error('Rejected save');
    const restored = createSim({ seed: 53, scene: 'hub', save });
    try {
      const bag = inventory(restored.world).items;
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
