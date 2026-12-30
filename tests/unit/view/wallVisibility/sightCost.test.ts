/** What the look for walls in front of a figure costs. Cells that are read are counted, not time. */
import { expect, test } from 'vitest';
import { isColumnCovered } from '../../../../src/game/view/wallVisibility/sight';
import { hexToWorld } from '../../../../src/sim/core';
import { type Level, Tile } from '../../../../src/sim/level';

const SIDE = 40;

test('a figure in an open room asks each cell near it once and walks no ray', () => {
  let reads = 0;
  const tiles = new Proxy(new Array<number>(SIDE * SIDE).fill(Tile.FLOOR), {
    get(target, key) {
      if (typeof key === 'string' && /^\d+$/.test(key)) reads++;
      return Reflect.get(target, key);
    },
  });
  const level = { w: SIDE, h: SIDE, tiles } as unknown as Level;
  const p = hexToWorld(SIDE / 2, SIDE / 2);
  // The camera of the game: high above and behind.
  expect(isColumnCovered(level, 2.6, { x: p.x + 7, y: 12, z: p.z + 7 }, p.x, p.z)).toBe(false);
  expect(reads).toBeGreaterThan(0);
  expect(reads).toBeLessThanOrEqual(40);
});
