import { expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { LevelBuilder } from '../../../src/sim/level/builder';
import { placeEnemies } from '../../../src/sim/level/placement';
import { Tile } from '../../../src/sim/level/schema';

test('a four-cell room cannot hold an elite and its minimum four escorts', () => {
  const b = new LevelBuilder(60, 8);
  b.tiles.fill(Tile.FLOOR);
  const rooms = [1, 35, 54].map((x, id) => ({ id, x, y: 3, w: 2, h: 2, template: null }));
  expect(() =>
    placeEnemies({
      b,
      rooms,
      links: [
        [0, 1],
        [1, 2],
      ],
      roles: { start: 0, elite: 1, exit: 2 },
      theme: 'tenement',
      seed: 7,
      depth: 0,
      rng: { ...createRng(7), int: (min) => min },
    }),
  ).toThrow('elite room has no space');
  expect(b.spawns).toHaveLength(0);
});
