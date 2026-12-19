/**
 * Bigger Sectors (`openspec/changes/bigger-sectors/specs/sector-scale/spec.md`):
 * covers every scenario of the `sector-scale` capability plus simplex-noise macro shaping.
 */
import { describe, expect, test } from 'vitest';
import { generateSector, sectorParams } from '../../../src/sim/level/generate';
import { buildLevel, validateLevel } from '../../../src/sim/level/index';
import type { Level } from '../../../src/sim/level/schema';
import { LevelSchema, Surface, Tile } from '../../../src/sim/level/schema';
import type { SectorTheme } from '../../../src/sim/level/tuning';
import {
  BUILD_136_DENSITY_PER_100,
  BUILD_136_SECTOR_SIZE,
  MAX_SPAWNS,
  SECTOR_PARAMS,
  STACKS_SCALING,
} from '../../../src/sim/level/tuning';

const THEMES: readonly SectorTheme[] = ['tenement', 'foundry', 'stacks'];

function floorCount(level: Level): number {
  let n = 0;
  for (let i = 0; i < level.tiles.length; i++) if (level.tiles[i] === Tile.FLOOR) n++;
  return n;
}

describe('Sector size', () => {
  test('Tenement is larger (and all themes are at least 1.25x Build 136)', () => {
    const ten = buildLevel('tenement', 7, 1);
    expect(ten.w).toBeGreaterThanOrEqual(170);
    expect(ten.h).toBeGreaterThanOrEqual(170);
    expect(ten.w).toBe(ten.h);

    for (const theme of THEMES) {
      const minSide = Math.ceil(BUILD_136_SECTOR_SIZE[theme] * 1.25);
      expect(SECTOR_PARAMS[theme].size, theme).toBeGreaterThanOrEqual(minSide);
      const level = buildLevel(theme, 7, 1);
      expect(level.w, theme).toBeGreaterThanOrEqual(minSide);
      expect(level.h, theme).toBe(level.w);
    }
  });

  test('Schema accepts the larger size (up to 320x320)', () => {
    const ref = buildLevel('reference', 7, 0);
    const big: Level = {
      ...ref,
      w: 320,
      h: 320,
      tiles: new Array<number>(320 * 320).fill(Tile.WALL),
      surface: new Array<number>(320 * 320).fill(Surface.NONE),
    };
    expect(LevelSchema.safeParse(big).success).toBe(true);
    expect(LevelSchema.safeParse({ ...big, w: 321, h: 321 }).success).toBe(false);
  });

  test('Stacks still grow with depth up to the stacks size cap', () => {
    const d1 = buildLevel('stacks', 7, 1);
    const d6 = buildLevel('stacks', 7, 6);
    const d30 = buildLevel('stacks', 7, 30);
    expect(d6.w).toBeGreaterThan(d1.w);
    expect(d6.h).toBeGreaterThan(d1.h);
    expect(d1.w).toBeLessThanOrEqual(STACKS_SCALING.maxSize);
    expect(d6.w).toBeLessThanOrEqual(STACKS_SCALING.maxSize);
    expect(d30.w).toBe(STACKS_SCALING.maxSize);
    expect(sectorParams('stacks', 6).size).toBeGreaterThan(sectorParams('stacks', 1).size);
  });
});

describe('More places, not emptier ones', () => {
  test('Room count follows area while room size limits stay unchanged', () => {
    // Largest possible BSP leaf side across all layouts (courtyard minLeaf=18 => max unsplit leaf=35 => max room=33)
    const MAX_LAYOUT_ROOM_SIDE = 33;
    for (const theme of THEMES) {
      for (const seed of [7, 11, 19]) {
        const depth = theme === 'stacks' ? 1 : 0;
        const oldSide =
          theme === 'stacks' ? BUILD_136_SECTOR_SIZE.stacks + depth * 8 : BUILD_136_SECTOR_SIZE[theme];
        const oldLevel = generateSector(theme, seed, depth, oldSide);
        const newLevel = generateSector(theme, seed, depth);
        const oldRooms = oldLevel.rooms.filter((r) => r.kind !== 'corridor');
        const newRooms = newLevel.rooms.filter((r) => r.kind !== 'corridor');
        expect(newRooms.length, `${theme} seed ${seed}`).toBeGreaterThan(oldRooms.length);
        const maxSide = Math.max(...newRooms.map((r) => Math.max(r.w, r.h)));
        expect(maxSide, `${theme} seed ${seed} max room side`).toBeLessThanOrEqual(MAX_LAYOUT_ROOM_SIDE);
      }
    }
  });

  for (const theme of THEMES) {
    test(`Still valid: 300 ${theme} seeds pass validation on the first attempt`, () => {
      for (let seed = 1; seed <= 300; seed++) {
        const depth = theme === 'stacks' ? seed % 7 : 0;
        const level = generateSector(theme, seed, depth);
        const v = validateLevel(level);
        expect(v.ok, `${theme} seed ${seed} depth ${depth}: ${v.errors[0] ?? ''}`).toBe(true);
      }
    }, 60_000);
  }
});

describe('Enemy density does not drop', () => {
  test('Density kept (at least Build 136 enemies per 100 floor cells, or at MAX_SPAWNS)', () => {
    for (const theme of THEMES) {
      const depths = theme === 'stacks' ? [1, 6, 12] : [1];
      for (const depth of depths) {
        const baseline = BUILD_136_DENSITY_PER_100[theme];
        for (const seed of [1, 3, 7, 11, 17]) {
          const level = buildLevel(theme, seed, depth);
          const fl = floorCount(level);
          const per100 = (level.spawns.length / fl) * 100;
          const kept = per100 >= baseline || level.spawns.length === MAX_SPAWNS;
          expect(
            kept,
            `${theme} d=${depth} seed=${seed}: ${level.spawns.length} spawns / ${fl} floor (${per100.toFixed(2)}/100, baseline ${baseline})`,
          ).toBe(true);
        }
      }
    }
  });
});

describe('Simplex-noise macro terrain shaping', () => {
  test('Larger maps deterministically shape drainage contours and organic surfaces', () => {
    const a = buildLevel('foundry', 7, 0);
    const b = buildLevel('foundry', 7, 0);
    expect(a.surface).toEqual(b.surface);
    expect(a.tiles).toEqual(b.tiles);
    // Drainage contours introduce flooded basins and grates across the larger floor expanse
    const flooded = a.surface.filter((s) => s === Surface.FLOODED).length;
    const grate = a.surface.filter((s) => s === Surface.GRATE).length;
    expect(flooded).toBeGreaterThan(100);
    expect(grate).toBeGreaterThan(100);
  });
});
