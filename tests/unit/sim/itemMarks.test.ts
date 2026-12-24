import { expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { ItemSchema, SavedItemWithDefaultsSchema } from '../../../src/sim/items/itemSchema';
import { parseSave, parseSaveWithDefaults, resolveItemDefaults, toSave } from '../../../src/sim/save';
import { Inventory } from '../../../src/sim/world/traits';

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

test('legacy saves cannot leave a protected item marked for salvage, including a socketed lens', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  try {
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('no inventory');
    const rng = createRng(3);
    const frame = generateItem(rng, inv, { kind: 'chest', tier: 5, level: 20 });
    const lens = generateItem(rng, inv, { kind: 'lens', tier: 3, level: 20 });
    const marks = { locked: true, junk: true };
    frame.sockets = { lens: { ...lens, ...marks }, cue: null };
    const stored = toSave(sim);
    stored.inventory.items = [{ ...frame, ...marks }];
    const raw = stored.inventory.items[0];
    if (!raw) throw new Error('missing frame');
    for (const item of [
      parseSave(stored)?.inventory.items[0],
      parseSaveWithDefaults(stored)?.inventory.items[0],
      SavedItemWithDefaultsSchema.parse(raw),
      resolveItemDefaults(raw),
    ]) {
      expect(item).toMatchObject({
        locked: true,
        junk: false,
        sockets: { lens: { locked: true, junk: false } },
      });
    }
    expect(raw).toMatchObject({ ...marks, sockets: { lens: marks } });
  } finally {
    destroySim(sim);
  }
});
