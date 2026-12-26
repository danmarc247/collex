/** The stash panel is filled again when an item in the bag changes without a new value (calibration of a bought item). */
import { expect, test } from 'vitest';
import { createStashDirtyCheck } from '../../../src/game/hudSync/panelKeys';
import { createSim, destroySim } from '../../../src/sim/create';
import { createEmptyLoadouts, createEmptyStash } from '../../../src/sim/economy';
import { unequip } from '../../../src/sim/items';
import { withObservationFrame } from '../../../src/sim/observations';
import { getAilmentState } from '../../../src/sim/systems';
import { Inventory } from '../../../src/sim/world/traits';

test('a calibrated or re-rolled bag item refreshes the stash panel', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  try {
    const inv = sim.world.get(Inventory);
    if (!inv || !unequip(inv, 'weapon')) throw Error('Missing starting weapon');
    const item = inv.items.at(-1);
    if (!item) throw Error('Missing bag item');
    const check = createStashDirtyCheck();
    const stash = createEmptyStash();
    const presets = createEmptyLoadouts();
    const changed = () =>
      withObservationFrame(sim, () => check.changed(sim, stash, presets, getAilmentState(sim)));
    expect(changed()).toBe(true);
    expect(changed()).toBe(false);
    item.calibration++;
    expect(changed()).toBe(true);
    item.affixes = [{ id: 'retention', stat: 'retention', value: 10, paradox: false }];
    expect(changed()).toBe(true);
    item.affixes[0] = { id: 'dodge_distance', stat: 'dodgeDistancePct', value: 9, paradox: false };
    expect(changed()).toBe(true);
    expect(changed()).toBe(false);
  } finally {
    destroySim(sim);
  }
});
