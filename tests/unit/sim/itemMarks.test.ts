import { expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { ItemSchema, SavedItemWithDefaultsSchema } from '../../../src/sim/items/itemSchema';
import { createRng } from '../../../src/sim/rng';
import { parseSave, parseSaveWithDefaults, toSave } from '../../../src/sim/save';
import { Inventory } from '../../../src/sim/traits';

test('junk and lock marks survive save and reload', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const inv = sim.world.get(Inventory);
  if (!inv) throw new Error('no inventory');
  const rng = createRng(3);
  const item = () => generateItem(rng, inv, { tier: 1, level: 1 });
  inv.items = [{ ...item(), junk: true }, { ...item(), locked: true }, item()];
  sim.world.set(Inventory, inv);
  const stored = JSON.parse(JSON.stringify(toSave(sim)));
  destroySim(sim);

  for (const save of [parseSave(stored), parseSaveWithDefaults(stored)]) {
    expect(save?.inventory.items.map((it) => [it.junk === true, it.locked === true])).toEqual([
      [true, false],
      [false, true],
      [false, false],
    ]);
  }
  const again = createSim({ seed: 7, scene: 'hub', save: parseSave(stored) ?? undefined });
  expect(again.world.get(Inventory)?.items[0]?.junk).toBe(true);
  destroySim(again);
  expect(SavedItemWithDefaultsSchema.parse(stored.inventory.items[0]).junk).toBe(true);
  expect(ItemSchema.parse(stored.inventory.items[2])).not.toHaveProperty('junk');
});
