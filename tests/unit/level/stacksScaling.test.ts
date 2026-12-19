import { describe, expect, it } from 'vitest';
import { sectorParams, stacksPlywood } from '../../../src/sim/level/generate';
import { densityRange } from '../../../src/sim/level/placement';

const DEPTHS = [0, 1, 2, 5, 6, 12, 20, 30];

describe('Stacks scaling is pinned (growth-curves 4.5, values must not change)', () => {
  // growing-sectors replaced the 176 + 10 x depth ladder: floor 0 is 186, every deeper floor the capped side 196
  it('sector side per depth', () => {
    expect(DEPTHS.map((d) => sectorParams('stacks', d).size)).toEqual([
      186, 196, 196, 196, 196, 196, 196, 196,
    ]);
  });

  it('spawn range per depth', () => {
    expect(DEPTHS.map((d) => densityRange('stacks', d))).toMatchInlineSnapshot(`
      [
        [
          240,
          300,
        ],
        [
          240,
          300,
        ],
        [
          290,
          350,
        ],
        [
          340,
          400,
        ],
        [
          390,
          450,
        ],
        [
          540,
          600,
        ],
        [
          590,
          600,
        ],
        [
          590,
          600,
        ],
      ]
    `);
  });

  it('pack size bounds (pack step) per depth', () => {
    expect(DEPTHS.map((d) => sectorParams('stacks', d).packSize)).toMatchInlineSnapshot(`
      [
        [
          6,
          12,
        ],
        [
          6,
          12,
        ],
        [
          6,
          13,
        ],
        [
          6,
          14,
        ],
        [
          6,
          15,
        ],
        [
          6,
          16,
        ],
        [
          6,
          16,
        ],
        [
          6,
          16,
        ],
      ]
    `);
  });

  it('plywood value per depth', () => {
    expect(DEPTHS.map(stacksPlywood)).toMatchInlineSnapshot(`
      [
        0,
        0,
        0,
        0.12,
        0.18,
        0.5,
        0.5,
        0.5,
      ]
    `);
  });
});
