/** Light walls (landmark-light-walls): size, placement, count, table and light, without a renderer. */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  type LightWall,
  lightWallCount,
  lightWallWidth,
  outerNorthRun,
  qualifyingRuns,
  resolveLightWalls,
} from '../../../src/game/view/level/stations/lightWall';
import {
  calmLight,
  lightOf,
  spillAlpha,
  wallLevel,
  wallScroll,
} from '../../../src/game/view/level/stations/lightWallLight';
import { LIGHT, LIGHT_WALL, LIGHT_WALLS } from '../../../src/game/view/level/stations/lightWallTuning';
import { TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import { HERO_HEIGHT_M, WALLS } from '../../../src/game/view/level/tuning';
import { HEX_ROW, HEX_W, hexToWorld, worldToHex } from '../../../src/sim/core';
import { buildLevel, hashLevel, type Level, type Room, Tile } from '../../../src/sim/level';
import { LevelBuilder, rectCenter } from '../../../src/sim/level/builder';
import { Surface } from '../../../src/sim/level/schema';

const ROOT = resolve(import.meta.dirname, '../../..');
type Box = Pick<Room, 'x' | 'y' | 'w' | 'h' | 'kind'> & { anchor?: boolean };

/** Plain rooms in the void, each enclosed on its own; `doors` are floor cells cut into the walls. */
function levelOf(boxes: Box[], doors: [number, number][] = [], size = 300, theme: Level['theme'] = 'stacks') {
  const b = new LevelBuilder(size, size);
  boxes.forEach((r, id) => {
    b.fillRect(r, Surface.CONCRETE);
    b.rooms.push({
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      id,
      kind: r.kind,
      zone: 'vault',
      anchor: r.anchor ?? false,
    });
  });
  for (const [x, y] of doors) b.setFloor(x, y, Surface.CONCRETE);
  b.enclose();
  const at = rectCenter(boxes[0] as Box);
  const start = hexToWorld(at.x, at.y);
  return b.toLevel(theme, 7, 0, start, start);
}
/** A start room in the corner and `n` rooms with long walls, more than 40 m from each other. */
const grid = (n: number) =>
  levelOf([
    { x: 2, y: 2, w: 6, h: 6, kind: 'start' },
    ...Array.from({ length: n }, (_, i) => ({
      x: 45 + (i % 5) * 50,
      y: 6 + Math.floor(i / 5) * 56,
      w: 14,
      h: 8,
      kind: 'combat' as const,
    })),
  ]);
const roomOf = (level: Level, wall: LightWall) => level.rooms.find((r) => r.id === wall.room) as Room;
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
const SECTORS = SEEDS.flatMap((seed) =>
  (['tenement', 'foundry', 'stacks'] as const).map((theme) => buildLevel(theme, seed, 0)),
);

describe('size against the hero', () => {
  test('worked example: a run of 14 m carries a wall 12 m wide and 9 m tall', () => {
    expect(HERO_HEIGHT_M).toBe(1.8);
    expect(lightWallWidth(14, false)).toBe(12);
    expect(LIGHT_WALL.heroes.sector * HERO_HEIGHT_M).toBeCloseTo(9);
    expect(LIGHT_WALL.heroes.hub * HERO_HEIGHT_M).toBeCloseTo(11.7);
    const wall = resolveLightWalls(grid(1), 'corroded_noir')[0] as LightWall;
    expect(wall.top).toBeCloseTo(9);
    expect(wall.foot).toBe(-2);
    expect(wall.width).toBeCloseTo(14 * HEX_W - 2);
  });
  test('limits: 8 to 18 m in a sector, 8 to 22 m in a hub', () => {
    expect([10, 24, 40].map((run) => lightWallWidth(run, false))).toEqual([8, 18, 18]);
    expect([10, 24, 40].map((run) => lightWallWidth(run, true))).toEqual([8, 22, 22]);
  });
  test('taller than the rim of every tileset that has a wall', () => {
    for (const id of TILESET_IDS) {
      if (LIGHT_WALLS[id].kind === 'none') continue;
      const rim = Math.max(3.2, WALLS.height * TILESETS[id].wallHeightScale);
      expect(LIGHT_WALL.heroes.sector * HERO_HEIGHT_M, id).toBeGreaterThanOrEqual(2.5 * rim);
    }
  });
});

describe('which wall runs qualify', () => {
  test('nine cells down (8.4 m) are too short, eleven (10.2 m) are enough', () => {
    const sides = (h: number) => {
      const level = levelOf([{ x: 20, y: 20, w: 6, h, kind: 'combat' }], [], 64);
      return qualifyingRuns(level, level.rooms[0] as Room).map((r) => [r.side, r.length]);
    };
    expect(sides(9)).toEqual([]);
    expect(sides(10)).toEqual([]);
    const long = sides(11);
    expect(long.map(([side]) => side)).toEqual(['west', 'east']);
    expect(long[0]?.[1]).toBeCloseTo(11 * HEX_ROW);
  });
  test('a side with an opening, or with floor within 3 m behind it, carries none', () => {
    const box: Box = { x: 20, y: 20, w: 24, h: 6, kind: 'combat' };
    const open = levelOf([box], [[24, 19]], 64);
    expect(qualifyingRuns(open, open.rooms[0] as Room).map((r) => r.side)).toEqual(['south']);
    const near = levelOf([box, { x: 20, y: 28, w: 24, h: 4, kind: 'combat' }], [], 64);
    expect(qualifyingRuns(near, near.rooms[0] as Room).map((r) => r.side)).toEqual(['north']);
    const far = levelOf([box, { x: 20, y: 34, w: 24, h: 4, kind: 'combat' }], [], 64);
    expect(qualifyingRuns(far, far.rooms[0] as Room).map((r) => r.side)).toEqual(['north', 'south']);
  });
  test('no light wall stands in a start room or a corridor', () => {
    const only = levelOf([
      { x: 20, y: 20, w: 24, h: 6, kind: 'start' },
      { x: 80, y: 80, w: 24, h: 6, kind: 'corridor' },
    ]);
    expect(resolveLightWalls(only, 'corroded_noir')).toEqual([]);
    for (const level of SECTORS)
      for (const wall of resolveLightWalls(level, 'corroded_noir'))
        expect(['start', 'corridor']).not.toContain(roomOf(level, wall).kind);
  });
});

describe('placement', () => {
  test('same level, same walls; another tileset changes only the kind', () => {
    const level = buildLevel('tenement', 7, 0);
    const a = resolveLightWalls(level, 'corroded_noir');
    expect(a.length).toBeGreaterThan(0);
    expect(resolveLightWalls(buildLevel('tenement', 7, 0), 'corroded_noir')).toEqual(a);
    const strip = (walls: LightWall[]) => walls.map(({ kind: _, ...rest }) => rest);
    const b = resolveLightWalls(level, 'white_void');
    expect(strip(b)).toEqual(strip(a));
    expect(b.every((w) => w.kind === 'ink')).toBe(true);
    expect(resolveLightWalls(level, 'wet_room_finale')).toEqual([]);
  });
  test('behind the rim: no floor within 1 m of any part, and it faces the room', () => {
    let seen = 0;
    for (const level of [...SECTORS, ...[0, 1, 2, 3, 4].map((d) => buildLevel('hub', 7, d))])
      for (const wall of resolveLightWalls(level, 'corroded_noir')) {
        seen++;
        const room = roomOf(level, wall);
        const middle = hexToWorld(room.x + room.w / 2, room.y + room.h / 2);
        expect((middle.x - wall.x) * wall.nx + (middle.z - wall.z) * wall.nz).toBeGreaterThan(1);
        for (let s = -wall.width / 2; s <= wall.width / 2; s += 0.25)
          for (let a = 0; a < 8; a++) {
            const x = wall.x - wall.nz * s + Math.cos((a * Math.PI) / 4) * 0.99;
            const z = wall.z + wall.nx * s + Math.sin((a * Math.PI) / 4) * 0.99;
            const { col, row } = worldToHex(x, z);
            const inside = col >= 0 && row >= 0 && col < level.w && row < level.h;
            if (inside) expect(level.tiles[row * level.w + col], `${wall.side} ${s}`).not.toBe(Tile.FLOOR);
          }
      }
    expect(seen).toBeGreaterThan(60);
  });
  test('the side the resting camera sees comes first', () => {
    const level = levelOf([
      { x: 2, y: 2, w: 6, h: 6, kind: 'start' },
      { x: 60, y: 60, w: 14, h: 14, kind: 'combat' },
    ]);
    expect(resolveLightWalls(level, 'corroded_noir').map((w) => w.side)).toEqual(['north']);
  });
});

describe('count and spacing', () => {
  test('9, 10 and 25 qualifying rooms give 1, 2 and 3 walls', () => {
    expect([0, 9, 10, 25, 80].map(lightWallCount)).toEqual([0, 1, 2, 3, 3]);
    expect([9, 10, 25].map((n) => resolveLightWalls(grid(n), 'corroded_noir').length)).toEqual([1, 2, 3]);
  });
  test('seeds 1 to 30: at least 40 m apart, and 30 m from the start outside the destination', () => {
    let total = 0;
    for (const level of SECTORS) {
      const walls = resolveLightWalls(level, 'corroded_noir');
      expect(walls.length).toBeLessThanOrEqual(3);
      total += walls.length;
      walls.forEach((w, i) => {
        if (!w.destination) expect(apart(w, level.start)).toBeGreaterThanOrEqual(30);
        for (const other of walls.slice(i + 1)) expect(apart(w, other)).toBeGreaterThanOrEqual(40);
      });
    }
    expect(total).toBeGreaterThanOrEqual(SECTORS.length);
  });
  test('destination first: exit, then boss, then anchor', () => {
    const box = { w: 14, h: 8 };
    const all: Box[] = [
      { x: 2, y: 2, w: 6, h: 6, kind: 'start' },
      { ...box, x: 100, y: 10, kind: 'combat', anchor: true },
      { ...box, x: 100, y: 80, kind: 'boss' },
      { ...box, x: 100, y: 150, kind: 'exit' },
    ];
    const first = (boxes: Box[]) => {
      const level = levelOf(boxes);
      const wall = resolveLightWalls(level, 'corroded_noir')[0] as LightWall;
      expect(wall.destination).toBe(true);
      const room = roomOf(level, wall);
      return room.anchor ? 'anchor' : room.kind;
    };
    expect(first(all)).toBe('exit');
    expect(first(all.slice(0, 3))).toBe('boss');
    expect(first(all.slice(0, 2))).toBe('anchor');
  });
  // Scenario: All five hubs face the resting camera
  test('each hub has one north-facing wall, 11.7 m tall, visible from the resting camera', () => {
    const expected = [
      [0, 'projection_sanctuary', 1],
      [1, 'hub_foundry', 2],
      [2, 'hub_gallery', 1],
      [3, 'hub_bleach', 1],
      [4, 'hub_collapse', 0],
    ] as const;
    for (const [depth, id, expectedRoom] of expected) {
      const level = buildLevel('hub', 7, depth);
      const walls = resolveLightWalls(level, id);
      expect(walls, id).toHaveLength(1);
      const wall = walls[0] as LightWall;
      expect(wall.side, id).toBe('north');
      expect(wall.nx, id).toBe(0);
      expect(wall.nz, id).toBe(1);
      expect(wall.room, id).toBe(expectedRoom);
      expect(wall.top, id).toBeCloseTo(11.7);
      expect(resolveLightWalls(buildLevel('hub', 99, depth), id), id).toEqual(walls);
    }
    const collapse = buildLevel('hub', 7, 4);
    const rotunda = collapse.rooms[0] as Room;
    expect(qualifyingRuns(collapse, rotunda)).toEqual([]);
    const outer = outerNorthRun(collapse, rotunda);
    expect(outer).not.toBeNull();
    expect(outer?.side).toBe('north');
    expect(outer?.nx).toBe(0);
    expect(outer?.nz).toBe(1);
    // A hub whose only qualifying walls face south or east gets none.
    const southOnly = levelOf([{ x: 20, y: 20, w: 24, h: 6, kind: 'start' }], [[24, 19]], 64, 'hub');
    expect(qualifyingRuns(southOnly, southOnly.rooms[0] as Room).map((r) => r.side)).toEqual(['south']);
    expect(resolveLightWalls(southOnly, 'projection_sanctuary')).toEqual([]);
  });
});

describe('kind and tint per tileset', () => {
  test('the table has all 21 tilesets: 16 lit, 4 ink, 1 without', () => {
    expect(Object.keys(LIGHT_WALLS).sort()).toEqual([...TILESET_IDS].sort());
    const kinds = TILESET_IDS.map((id) => LIGHT_WALLS[id].kind);
    expect(kinds.filter((k) => k === 'ink')).toHaveLength(4);
    expect(kinds.filter((k) => k === 'none')).toHaveLength(1);
    const lit = TILESET_IDS.filter((id) => LIGHT_WALLS[id].mural);
    expect(lit).toHaveLength(16);
    const files = new Set(lit.map((id) => LIGHT_WALLS[id].mural as string));
    expect(files.size).toBe(16);
    for (const file of files) expect(existsSync(join(ROOT, 'public', file)), file).toBe(true);
  });
  test('white tilesets carry ink, which emits nothing', () => {
    const white = TILESET_IDS.filter((id) => TILESETS[id].whiteMode);
    expect(white).toHaveLength(4);
    for (const id of white) {
      expect(LIGHT_WALLS[id]).toMatchObject({ kind: 'ink', brightness: 0, mural: null });
      expect(LIGHT_WALLS[id].plate).toBeTruthy();
      expect(existsSync(join(ROOT, 'public', LIGHT_WALLS[id].plate as string)), id).toBe(true);
    }
  });
});

describe('light', () => {
  const luma = ([r, g, b]: readonly number[]) => 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  test('a white mural pixel gives the brightness of the table, a grey one half of it', () => {
    expect(luma(lightOf([1, 1, 1], LIGHT_WALLS.corroded_noir))).toBeCloseTo(1.3, 2);
    expect(luma(lightOf([0.5, 0.5, 0.5], LIGHT_WALLS.corroded_noir))).toBeCloseTo(0.65, 2);
    for (const id of TILESET_IDS) {
      const entry = LIGHT_WALLS[id];
      if (entry.mural) expect(luma(lightOf([1, 1, 1], entry)), id).toBeCloseTo(entry.brightness, 2);
    }
  });
  test('5 to 14 of 600 slots drop out, the same on every run, never for a steady wall', () => {
    for (let index = 0; index < 3; index++) {
      const dark = () =>
        Array.from({ length: 600 }, (_, s) => wallLevel('dropout', index, s * 0.25 + 0.1, false) < 0.2);
      expect(dark()).toEqual(dark());
      const n = dark().filter(Boolean).length;
      expect(n).toBeGreaterThanOrEqual(5);
      expect(n).toBeLessThanOrEqual(14);
    }
    for (let s = 0; s < 600; s++)
      expect(Math.abs(wallLevel('steady', 0, s * 0.25, false) - 1)).toBeLessThanOrEqual(0.0401);
  });
  test('reduced motion and reduced flashing never drop out', () => {
    expect(calmLight(true, false) && calmLight(false, true)).toBe(true);
    expect(calmLight(false, undefined)).toBe(false);
    for (let s = 0; s < 600; s++) expect(wallLevel('dropout', 0, s * 0.25, true)).toBeGreaterThan(0.95);
  });
  test('only the falling kind scrolls, at 0.35 m/s', () => {
    expect(wallScroll('fall', 2, 6)).toBeCloseTo(0.7 / 6);
    expect(wallScroll('fall', 6000, 6)).toBeLessThan(1);
    expect(wallScroll('scan', 2, 6)).toBe(0);
  });
  test('the spill of a 12 m wall is 14 m wide and fades to nothing at 6 m', () => {
    expect([12 + LIGHT.spill.extra, LIGHT.spill.reach]).toEqual([14, 6]);
    expect([0, 3, 6, 9].map((d) => Number(spillAlpha(d).toFixed(3)))).toEqual([0.18, 0.045, 0, 0]);
  });
});

test('placing light walls leaves the level untouched', () => {
  const level = buildLevel('tenement', 7, 0);
  const before = hashLevel(level);
  resolveLightWalls(level, 'corroded_noir');
  expect(hashLevel(level)).toBe(before);
});
