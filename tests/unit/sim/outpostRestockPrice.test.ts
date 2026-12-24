import { afterEach, describe, expect, it } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { restockPrice } from '../../../src/sim/economy';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { Inventory, VendorStock } from '../../../src/sim/world/traits';

let sim: SimInternal | null = null;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = null;
});

/** One restock order in Outpost II with this much Scrip, or as many times the price. */
function order(scrip: (price: number) => number) {
  sim = createSim({ seed: 7, scene: 'hub', depth: 1 }) as unknown as SimInternal;
  const hub = sim.outpostServices?.hubs.hub_foundry;
  if (hub) hub.unlocked = true;
  const stock = () => sim?.world.get(VendorStock);
  const purse = sim.world.get(Inventory)?.currencies;
  if (!purse) throw new Error('no inventory');
  const price = stock()?.restockPrice ?? Number.NaN;
  purse.scrip = scrip(price);
  const before = stock()?.merchant;
  step(sim, { ...noActions(), commands: [{ type: 'outpost_restock', hubId: 'hub_foundry' }] });
  return { price, left: purse.scrip, changed: stock()?.merchant !== before };
}

describe('Ordered restock at Outpost II', () => {
  it('Price by restock level: 120, 138, 192 and 282 Scrip at levels 1, 2, 5 and 10', () => {
    expect([1, 2, 5, 10].map(restockPrice)).toEqual([120, 138, 192, 282]);
  });

  it('Paid restock: takes the price and changes the goods', () => {
    const r = order((price) => price + 30);
    expect(r.price).toBeGreaterThanOrEqual(120);
    expect(r).toMatchObject({ left: 30, changed: true });
  });

  it('Not enough Scrip: keeps the goods and the Scrip', () => {
    const r = order((price) => price - 1);
    expect(r).toMatchObject({ left: r.price - 1, changed: false });
  });
});
