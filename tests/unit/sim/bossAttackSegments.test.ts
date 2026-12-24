/**
 * Values of `src/sim/enemies/bossChoreography.ts` that no other test names. Pinned before the module was
 * split (change `long-term-architecture-modularity-and-dereferencing`, task 4.1).
 */
import { describe, expect, test } from 'vitest';
import * as boss from '../../../src/sim/enemies/bossChoreography';

describe('attack segments', () => {
  test('ground fissures draw their branches in a fixed random order', () => {
    const plan = boss.resolvePatternPlan('ground_fissure', 2);
    const segments = boss.buildAttackSegments(plan, 1, -2, 0.5, 42, 3);
    expect(segments.map((s) => [s.index, s.endX, s.endZ, s.radiusMeters])).toMatchInlineSnapshot(`
      [
        [
          0,
          -8.0789,
          7.345,
          13.029,
        ],
        [
          1,
          -5.0418,
          8.9723,
          6.254,
        ],
        [
          2,
          2.3991,
          9.8215,
          11.904,
        ],
        [
          3,
          0.3419,
          9.6906,
          5.714,
        ],
        [
          4,
          12.0773,
          5.6709,
          13.474,
        ],
        [
          5,
          13.1892,
          2.6941,
          6.468,
        ],
        [
          6,
          14.0428,
          -4.1817,
          13.224,
        ],
        [
          7,
          13.793,
          -1.0944,
          6.348,
        ],
      ]
    `);
  });
});
