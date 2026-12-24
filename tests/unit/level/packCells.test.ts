import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { hexDistance } from '../../../src/sim/core';
import { createPackCellSelector } from '../../../src/sim/level/placement/packCells';

test('nearest pack cells preserve distance, row and column order across repeated selections', () => {
  const select = createPackCellSelector();
  const coord = fc.integer({ min: 0, max: 8 });
  const cell = fc.tuple(coord, coord);
  fc.assert(
    fc.property(
      fc.array(cell, { minLength: 25, maxLength: 100 }),
      cell,
      fc.integer({ min: 0, max: 15 }),
      fc.constantFrom(2, 3, 4, Infinity),
      (cells, [cx, cy], size, radius) => {
        const distance = ([x, y]: [number, number]) => hexDistance(x, y, cx, cy);
        const original = structuredClone(cells);
        const expected = cells
          .filter((c) => distance(c) <= radius)
          .sort((a, b) => distance(a) - distance(b) || a[1] - b[1] || a[0] - b[0])
          .slice(0, size);
        expect(select(cells, cx, cy, radius, size)).toEqual(expected);
        expect(cells).toEqual(original);
      },
    ),
    { numRuns: 500, seed: 7 },
  );
});

test.each([4, 5])('truncation of equal-distance cells on row %i uses column order', (cy) => {
  const select = createPackCellSelector();
  const cells: [number, number][] = [
    [6, cy],
    [5, cy],
    [3, cy],
    [4, cy],
    [2, cy],
  ];
  expect(select(cells, 4, cy, 2, 2)).toEqual([
    [4, cy],
    [3, cy],
  ]);
  expect(select(cells, 4, cy, 2, 4)).toEqual([
    [4, cy],
    [3, cy],
    [5, cy],
    [2, cy],
  ]);
  expect(select([], 4, cy, 2, 2)).toEqual([]);
});
