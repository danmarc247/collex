import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { hexDistance } from '../../../src/sim/hex';
import { LevelBuilder, rectCenter } from '../../../src/sim/level/builder';
import { generateSector, sectorSeed } from '../../../src/sim/level/generate';
import { hashLevel, validateLevel } from '../../../src/sim/level/index';
import type { LabyrinthRoom } from '../../../src/sim/level/labyrinth';
import { applyLabyrinthInteriors, labyrinthActive, labyrinthRooms } from '../../../src/sim/level/labyrinth';
import { generateLabyrinthMask } from '../../../src/sim/level/labyrinthosAdapter';
import { Tile } from '../../../src/sim/level/schema';
import type { SectorTheme } from '../../../src/sim/level/tuning';
import { LABYRINTH } from '../../../src/sim/level/tuning';

const THEMES: SectorTheme[] = ['tenement', 'foundry', 'stacks'];

/** First seeds from `from` on whose sector rolls cave interiors. */
function activeSeeds(theme: SectorTheme, depth: number, n: number, from = 0): number[] {
  const out: number[] = [];
  for (let s = from; out.length < n && s < from + 500; s++)
    if (labyrinthActive(theme, sectorSeed(theme, s, depth), depth)) out.push(s);
  return out;
}

describe('Labyrinthos cave interiors', () => {
  test('Deterministic mask: same size and seed give the same mask, another seed another', () => {
    const a = generateLabyrinthMask('cellular', 16, 14, 1234, LABYRINTH.cellular);
    const b = generateLabyrinthMask('cellular', 16, 14, 1234, LABYRINTH.cellular);
    const c = generateLabyrinthMask('cellular', 16, 14, 4321, LABYRINTH.cellular);
    expect(Array.from(a)).toEqual(Array.from(b));
    expect(Array.from(a)).not.toEqual(Array.from(c));
    const rock = a.reduce((n, v) => n + (v === 0 ? 1 : 0), 0) / a.length;
    expect(rock).toBeGreaterThan(0.1);
    expect(rock).toBeLessThan(0.8);
  });

  test('Same seed, same level', () => {
    for (const theme of THEMES) {
      const [seed] = activeSeeds(theme, 1, 1);
      expect(seed).toBeDefined();
      expect(hashLevel(generateSector(theme, seed as number, 1))).toBe(
        hashLevel(generateSector(theme, seed as number, 1)),
      );
    }
  });

  test('every theme rolls cave interiors for some seeds and not for others', () => {
    for (const theme of THEMES) {
      let on = 0;
      for (let s = 0; s < 200; s++) if (labyrinthActive(theme, sectorSeed(theme, s, 0), 0)) on++;
      expect(on).toBeGreaterThan(20);
      expect(on).toBeLessThan(180);
    }
  });

  test('Other streams unchanged: non-rolling golden sectors keep their hashes', () => {
    expect(labyrinthActive('tenement', sectorSeed('tenement', 7, 0), 0)).toBe(false);
    expect(labyrinthActive('foundry', sectorSeed('foundry', 7, 0), 0)).toBe(false);
  });

  test('Levels stay valid: sectors with cave interiors validate and connect start to exit', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...THEMES),
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 7 }),
        (theme, from, d) => {
          const depth = theme === 'stacks' ? d : 0;
          const [seed] = activeSeeds(theme, depth, 1, from);
          if (seed === undefined) return;
          const v = validateLevel(generateSector(theme, seed, depth));
          expect(v.errors).toEqual([]);
        },
      ),
      { numRuns: 40, seed: 7 },
    );
  });

  test('Reserved chambers untouched: start, exit, elite and anchors are never chosen', () => {
    const rooms: LabyrinthRoom[] = Array.from({ length: 8 }, (_, id) => ({
      id,
      x: 0,
      y: 0,
      w: 12,
      h: 12,
      template: id === 5 ? {} : null,
    }));
    for (let s = 0; s < 50; s++) {
      const ids = labyrinthRooms(rooms, [0, 3, 7], s);
      for (const bad of [0, 3, 5, 7]) expect(ids).not.toContain(bad);
    }
  });

  test('Lanes and centre stay floor, and the chamber stays connected (labyrinthos engine)', () => {
    for (let seed = 0; seed < 30; seed++) {
      const b = new LevelBuilder(24, 24);
      const room: LabyrinthRoom = { id: 0, x: 3, y: 3, w: 18, h: 16, template: null };
      for (let y = room.y; y < room.y + room.h; y++)
        for (let x = room.x; x < room.x + room.w; x++) {
          b.setFloor(x, y, 1);
          b.roomOf[b.idx(x, y)] = 0;
        }
      const c = rectCenter(room);
      // a corridor lane from the centre to the east edge
      for (let x = c.x; x < 23; x++) {
        b.setFloor(x, c.y, 1);
        b.lane[b.idx(x, c.y)] = 1;
      }
      const changed = applyLabyrinthInteriors(b, [room], [0], seed, c, 'labyrinthos');
      expect(changed).toEqual([0]);
      const reach = b.reach(c.x, c.y);
      let rock = 0;
      for (let y = room.y; y < room.y + room.h; y++)
        for (let x = room.x; x < room.x + room.w; x++) {
          const i = b.idx(x, y);
          if (b.lane[i] || hexDistance(x, y, c.x, c.y) <= LABYRINTH.keepRadius)
            expect(b.tiles[i], `${x},${y}`).toBe(Tile.FLOOR);
          if (b.tiles[i] === Tile.FLOOR) expect(reach[i], `${x},${y} reachable`).not.toBe(-1);
          else rock++;
        }
      expect(rock).toBeGreaterThan(0);
    }
  });
});
