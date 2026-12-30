import { expect, test } from 'vitest';
import { itemLines } from '../../src/game/hud/inventory/itemLines';
import { createRng } from '../../src/sim/core';
import { generateItem, makeGem } from '../../src/sim/items';

test('inspector separates bindable actions from passive socket effects', () => {
  const rng = createRng(7),
    inv = { nextId: 1 };
  const gear = generateItem(rng, inv, { kind: 'boots', base: 'slurry_waders', level: 24, tier: 5 });
  expect(itemLines(gear).textContent).not.toContain('Speed Paint Lens');
  if (!gear.sockets) throw Error('Missing Legendary sockets');
  gear.sockets.lens = makeGem(rng, inv, 'lens', 24, 3, 'lens_industrial_cyan');
  const text = itemLines(gear).textContent;
  expect(text).toContain('Hydraulic Surge');
  expect(text).toContain('Speed Paint Lens');
  const gem = itemLines(makeGem(rng, inv, 'cue', 24, 3, 'cue_second_take')).textContent;
  expect(gem).toContain('Exploding Decoy Cue');
  expect(gem).not.toContain('ACTIVE');
});
