import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { HEX_DIRS, hexDistance, hexToWorld } from '../../../src/sim/hex';
import { fastHexDist } from '../../../src/sim/level/placement';
import { cellAt, fillField, UNREACHABLE } from '../../../src/sim/nav';
import type { NavGrid } from '../../../src/sim/sim';
import { circleFree, moveCircle } from '../../../src/sim/systems/collide';

const W = 9;
const H = 9;
const R = 0.34;

/** Random interior walkability inside a solid border. */
const interior = fc.array(fc.boolean(), { minLength: W * H, maxLength: W * H });

function grid(open: readonly boolean[]): NavGrid {
  const walk = new Uint8Array(W * H);
  for (let row = 1; row < H - 1; row++)
    for (let col = 1; col < W - 1; col++) walk[row * W + col] = open[row * W + col] ? 1 : 0;
  return { w: W, h: H, walk, dist: new Uint16Array(W * H), target: -1 };
}

describe('moveCircle', () => {
  test('never ends in a wall or tunnels out of the arena, however large the move', () => {
    const arena = grid(new Array(W * H).fill(true));
    fc.assert(
      fc.property(
        fc.double({ min: -40, max: 40, noNaN: true }),
        fc.double({ min: -40, max: 40, noNaN: true }),
        (dx, dz) => {
          const pos = hexToWorld(4, 4);
          moveCircle(arena, pos, dx, dz, R);
          const cell = cellAt(arena, pos.x, pos.z);
          expect(arena.walk[cell]).toBe(1);
          // Shrunk radius: corner push-out leaves sub-millimetre residue.
          expect(circleFree(arena, pos.x, pos.z, R - 0.01)).toBe(true);
        },
      ),
      { seed: 1, numRuns: 200 },
    );
  });

  test('a move through open floor is not altered', () => {
    const arena = grid(new Array(W * H).fill(true));
    const start = hexToWorld(4, 4);
    const pos = { ...start };
    moveCircle(arena, pos, 0.9, -0.7, R);
    expect(pos.x).toBeCloseTo(start.x + 0.9, 9);
    expect(pos.z).toBeCloseTo(start.z - 0.7, 9);
  });
});

describe('fillField', () => {
  const neighbours = (c: number): number[] => {
    const row = Math.floor(c / W);
    return (HEX_DIRS[row & 1] ?? []).map(([dc, dr]) => (row + dr) * W + (c % W) + dc);
  };

  /**
   * Plain search used as the oracle: first only steps with an open cell beside them, then from the
   * reached cells through the narrow gaps into the rest.
   */
  function search(nav: NavGrid, goal: number, maxCost: number): number[] {
    const out = new Array<number>(W * H).fill(UNREACHABLE);
    out[goal] = 0;
    for (const throughGaps of [false, true]) {
      for (let cost = 2; cost <= maxCost; cost += 2) {
        const from = out.flatMap((v, c) => (v === cost - 2 ? [c] : []));
        for (const c of from) {
          const around = neighbours(c);
          around.forEach((n, d) => {
            const beside = [around[(d + 5) % 6], around[(d + 1) % 6]];
            const roomy = beside.some((b) => nav.walk[b as number] === 1);
            if (nav.walk[n] === 1 && out[n] === UNREACHABLE && (roomy || throughGaps)) out[n] = cost;
          });
        }
      }
    }
    return out;
  }

  test('matches a breadth-first search on random walls, including the cost cap', () => {
    fc.assert(
      fc.property(interior, fc.integer({ min: 0, max: 40 }), (open, maxCost) => {
        const goal = 4 * W + 4;
        open[goal] = true;
        const nav = grid(open);
        const field = new Uint16Array(W * H);
        fillField(nav, goal, field, maxCost);
        expect(Array.from(field)).toEqual(search(nav, goal, maxCost));
      }),
      { seed: 2, numRuns: 150 },
    );
  });

  test('an off-grid goal leaves every cell unreachable', () => {
    const nav = grid(new Array(W * H).fill(true));
    const field = new Uint16Array(W * H);
    for (const goal of [-1, W * H]) {
      fillField(nav, goal, field, 100);
      expect(field.every((v) => v === UNREACHABLE)).toBe(true);
    }
  });
});

test('placement fastHexDist agrees with hexDistance', () => {
  const n = fc.integer({ min: -50, max: 200 });
  fc.assert(
    fc.property(n, n, n, n, (a, b, c, d) => {
      expect(fastHexDist(a, b, c, d)).toBe(hexDistance(a, b, c, d));
    }),
    { seed: 3 },
  );
});
