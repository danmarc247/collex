import * as fc from 'fast-check';
import RNG from 'rot-js/lib/rng.js';
import { describe, expect, test } from 'vitest';
import { HEX_DIRS, hexDistance } from '../../../src/sim/hex';
import { LevelBuilder, rectCenter } from '../../../src/sim/level/builder';
import { generateSector, sectorSeed } from '../../../src/sim/level/generate';
import { validateLevel } from '../../../src/sim/level/index';
import type { CaveEngine, LabyrinthRoom } from '../../../src/sim/level/labyrinth';
import { applyLabyrinthInteriors, labyrinthActive } from '../../../src/sim/level/labyrinth';
import type { HexOpenGrid } from '../../../src/sim/level/rotAdapter';
import {
  fromRot,
  generateRotCaveMask,
  hexFov,
  hexPath,
  toRot,
  withSeed,
} from '../../../src/sim/level/rotAdapter';
import { Tile } from '../../../src/sim/level/schema';
import type { SectorTheme } from '../../../src/sim/level/tuning';
import { LABYRINTH } from '../../../src/sim/level/tuning';
import { usageCount } from '../../../src/sim/usage';

const THEMES: SectorTheme[] = ['tenement', 'foundry', 'stacks'];

/** First seed from `from` on whose sector rolls cave interiors. */
function activeSeed(theme: SectorTheme, depth: number, from = 0): number | undefined {
  for (let s = from; s < from + 500; s++)
    if (labyrinthActive(theme, sectorSeed(theme, s, depth), depth)) return s;
  return undefined;
}

/** A w x h chamber with 2-wide lanes from its centre to the east and north edges, carved by `engine`. */
function carveChamber(seed: number, w: number, h: number, engine: CaveEngine, oy = 3) {
  const b = new LevelBuilder(w + 8, h + 8);
  const room: LabyrinthRoom = { id: 0, x: 4, y: oy, w, h, template: null };
  for (let y = room.y; y < room.y + h; y++)
    for (let x = room.x; x < room.x + w; x++) {
      b.setFloor(x, y, 1);
      b.roomOf[b.idx(x, y)] = 0;
    }
  const c = rectCenter(room);
  for (let x = c.x; x < b.w; x++)
    for (const dy of [0, 1]) {
      b.setFloor(x, c.y + dy, 1);
      b.lane[b.idx(x, c.y + dy)] = 1;
    }
  for (let y = 0; y < c.y; y++)
    for (const dx of [0, 1]) {
      b.setFloor(c.x + dx, y, 1);
      b.lane[b.idx(c.x + dx, y)] = 1;
    }
  const changed = applyLabyrinthInteriors(b, [room], [0], seed, c, engine);
  return { b, room, c, changed };
}

function grid(w: number, h: number, rock: (col: number, row: number) => boolean): HexOpenGrid {
  const cells = new Uint8Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) cells[r * w + c] = rock(c, r) ? 0 : 1;
  return { w, h, cells };
}

function isHexNeighbour(a: { col: number; row: number }, b: { col: number; row: number }): boolean {
  return (HEX_DIRS[a.row & 1] as readonly (readonly [number, number])[]).some(
    ([dx, dy]) => a.col + dx === b.col && a.row + dy === b.row,
  );
}

describe('rot-js hex caves', () => {
  test('Deterministic mask: same size and seed give the same rot mask, another seed another', () => {
    const a = generateRotCaveMask(16, 14, 1234, LABYRINTH.rot);
    const b = generateRotCaveMask(16, 14, 1234, LABYRINTH.rot);
    const c = generateRotCaveMask(16, 14, 4321, LABYRINTH.rot);
    expect(Array.from(a), 'same seed must give the same mask').toEqual(Array.from(b));
    expect(Array.from(a), 'another seed must give another mask').not.toEqual(Array.from(c));
    expect(
      generateRotCaveMask(16, 14, 0, LABYRINTH.rot).some((v) => v === 1),
      'seed 0 is not degenerate',
    ).toBe(true);
  });

  test('Global generator untouched: rot RNG state and seed are restored after a call', () => {
    RNG.setSeed(424242);
    RNG.getUniform();
    const state = RNG.getState();
    const seed = RNG.getSeed();
    generateRotCaveMask(20, 16, 99, LABYRINTH.rot);
    expect(RNG.getState(), 'state after a mask').toEqual(state);
    expect(RNG.getSeed(), 'seed after a mask').toBe(seed);
    expect(() =>
      withSeed(5, () => {
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(RNG.getState(), 'state after a throwing call').toEqual(state);
    // and the mask does not depend on what the global generator held before
    RNG.setSeed(1);
    const a = generateRotCaveMask(20, 16, 99, LABYRINTH.rot);
    RNG.setSeed(777);
    const b = generateRotCaveMask(20, 16, 99, LABYRINTH.rot);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  test('Edge rock: the outer ring of a rot mask is rock, for both row parities', () => {
    for (let seed = 0; seed < 40; seed++) {
      const w = 16;
      const h = 14;
      const m = generateRotCaveMask(w, h, seed, { ...LABYRINTH.rot, rowParity: seed & 1 });
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (x === 0 || y === 0 || x === w - 1 || y === h - 1)
            expect(m[y * w + x], `seed ${seed} ring cell ${x},${y}`).toBe(0);
    }
  });

  test('Round trip on a full grid: odd-r to rot and back for 176 x 176', () => {
    for (let row = 0; row < 176; row++)
      for (let col = 0; col < 176; col++) {
        const r = toRot(col, row);
        expect((r.x + r.y) & 1).toBe(0);
        expect(fromRot(r.x, r.y)).toEqual({ col, row });
      }
  });

  test('Default engine is rot: a cave sector calls the rot adapter', () => {
    expect(LABYRINTH.engine).toBe('rot');
    const seed = activeSeed('foundry', 0) as number;
    const before = usageCount('rot-js');
    generateSector('foundry', seed, 0);
    expect(usageCount('rot-js'), 'rot adapter calls during a cave sector').toBeGreaterThan(before);
  });

  test('Labyrinthos still selectable: an 18 x 16 chamber gets rock and stays connected', () => {
    const { b, room, c, changed } = carveChamber(11, 18, 16, 'labyrinthos');
    expect(changed).toEqual([0]);
    const reach = b.reach(c.x, c.y);
    let rock = 0;
    for (let y = room.y; y < room.y + room.h; y++)
      for (let x = room.x; x < room.x + room.w; x++) {
        const i = b.idx(x, y);
        if (b.tiles[i] === Tile.FLOOR) expect(reach[i]).not.toBe(-1);
        else rock++;
      }
    expect(rock).toBeGreaterThan(0);
  });

  test('Lanes and centre stay floor with the rot engine, and the chamber stays connected', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { b, room, c, changed } = carveChamber(seed, 18, 16, 'rot', 3 + (seed & 1));
      expect(changed).toEqual([0]);
      const reach = b.reach(c.x, c.y);
      for (let y = room.y; y < room.y + room.h; y++)
        for (let x = room.x; x < room.x + room.w; x++) {
          const i = b.idx(x, y);
          if (b.lane[i] || hexDistance(x, y, c.x, c.y) <= LABYRINTH.keepRadius)
            expect(b.tiles[i], `lane or centre ${x},${y}`).toBe(Tile.FLOOR);
          if (b.tiles[i] === Tile.FLOOR) expect(reach[i], `${x},${y} reachable`).not.toBe(-1);
        }
    }
  });

  test('Open floor share: 200 rot chambers average 55-80 % floor, under 3 % one-wide floor', () => {
    let shareSum = 0;
    let floorCells = 0;
    let oneWide = 0;
    for (let k = 0; k < 200; k++) {
      const w = 9 + (k % 14);
      const h = 9 + ((k * 5) % 12);
      const { b, room } = carveChamber(k * 104729 + 3, w, h, 'rot', 3 + (k & 1));
      let floor = 0;
      for (let y = room.y; y < room.y + h; y++)
        for (let x = room.x; x < room.x + w; x++) {
          if (!b.isFloor(x, y)) continue;
          floor++;
          const d = HEX_DIRS[y & 1] as readonly (readonly [number, number])[];
          for (let i = 0; i < 3; i++) {
            const [ax, ay] = d[i] as readonly [number, number];
            const [bx, by] = d[i + 3] as readonly [number, number];
            if (!b.isFloor(x + ax, y + ay) && !b.isFloor(x + bx, y + by)) {
              oneWide++;
              break;
            }
          }
        }
      shareSum += floor / (w * h);
      floorCells += floor;
    }
    const mean = shareSum / 200;
    expect(mean, 'mean chamber floor share').toBeGreaterThan(0.55);
    expect(mean, 'mean chamber floor share').toBeLessThan(0.8);
    expect(oneWide / floorCells, 'share of floor cells in one-wide passages').toBeLessThan(0.03);
  });

  test('Levels stay valid: rot cave sectors validate on the first attempt', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...THEMES),
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 7 }),
        (theme, from, depth) => {
          const seed = activeSeed(theme, depth, from);
          if (seed === undefined) return;
          // generateSector is a single attempt: it throws instead of retrying
          expect(validateLevel(generateSector(theme, seed, depth)).errors).toEqual([]);
        },
      ),
      { numRuns: 40, seed: 11 },
    );
  });

  test('Field of view stops at rock: radius 4 from (2, 3) on 9 x 7 with a wall at column 5', () => {
    const g = grid(9, 7, (c) => c === 5);
    const seen = new Set(hexFov(g, 2, 3, 4));
    for (let row = 0; row < 7; row++) {
      if (hexDistance(2, 3, 4, row) <= 4) expect(seen.has(row * 9 + 4), `(4, ${row}) visible`).toBe(true);
      for (let col = 6; col < 9; col++)
        expect(seen.has(row * 9 + col), `(${col}, ${row}) hidden`).toBe(false);
    }
    expect(hexFov(g, 2, 3, 4)).toEqual(hexFov(g, 2, 3, 4));
  });

  test('Path goes round rock: (1, 3) to (7, 3) through the gap at (4, 0)', () => {
    const g = grid(9, 7, (c, r) => c === 4 && r !== 0);
    const p = hexPath(g, { col: 1, row: 3 }, { col: 7, row: 3 });
    expect(p[0]).toEqual({ col: 1, row: 3 });
    expect(p[p.length - 1]).toEqual({ col: 7, row: 3 });
    expect(p).toContainEqual({ col: 4, row: 0 });
    for (let i = 0; i < p.length; i++) {
      const s = p[i] as { col: number; row: number };
      expect(g.cells[s.row * 9 + s.col], `step ${i} open`).toBe(1);
      if (i > 0)
        expect(isHexNeighbour(p[i - 1] as { col: number; row: number }, s), `step ${i} adjacent`).toBe(true);
    }
  });

  test('No path: a closed wall gives an empty path', () => {
    const g = grid(9, 7, (c) => c === 4);
    expect(hexPath(g, { col: 1, row: 3 }, { col: 7, row: 3 })).toEqual([]);
  });
});
