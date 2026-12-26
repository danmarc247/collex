import { expect, test } from 'vitest';
import { createRng, freeSteps, HEX_DIRS, openFloor } from '../../../src/sim/core';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import { makeSim } from './helpers';

test('a new Zone already knows the floor for bosses, so the first boss to wake costs no frame', () => {
  const sim = makeSim({ seed: 3, scene: 'hub' });
  const actions = noActions();
  actions.commands.push({ type: 'debug_jump', destination: 'sodium_lightbox' });
  step(sim, actions);
  expect(sim.level.tilesetId).toBe('sodium_lightbox');
  expect(sim.nav.bossRoute?.floor).toEqual(openFloor(sim.nav));
});

test('open floor holds every cell with six open neighbours, numbered by connected area', () => {
  const rng = createRng(5);
  const w = 40;
  const h = 31;
  for (const wall of [0.02, 0.08, 0.2]) {
    const walk = Uint8Array.from({ length: w * h }, () => (rng.next() < wall ? 0 : 1));
    const { area, sizes } = openFloor({ w, h, walk });
    const counted = sizes.map(() => 0);
    area.forEach((id, cell) => {
      const col = cell % w;
      const row = Math.floor(cell / w);
      const open = walk[cell] === 1 && freeSteps({ w, h, walk }, col, row) === 63;
      expect(id > 0).toBe(open);
      if (!open) return;
      counted[id] = (counted[id] ?? 0) + 1;
      for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
        const next = area[(row + dr) * w + col + dc] as number;
        expect(next === 0 || next === id).toBe(true);
      }
    });
    expect(counted).toEqual([...sizes]);
    expect(sizes.length).toBeGreaterThan(1);
  }
});
