/** Spec surface-wear, measured on floors and walls drawn in plain white light. `BUILD_131` holds the values before. */
import { afterAll, describe, expect, test } from 'vitest';
import { FLOOR_SETS, TILESET_FLOOR } from '../../src/game/view/level/floor/floorSurfaces';
import { TILESET_IDS, TILESETS } from '../../src/game/view/level/tilesets';
import {
  fineContrast,
  floorPatch,
  meanColour,
  NEAREST,
  okDistance,
  ROOM,
  repeat,
  scanPatch,
  wallPatch,
} from './fixtures/surfacePatch';
import { BUILD_131 } from './fixtures/surfaceWear131.data';

type Rgb = readonly number[];
const now: Partial<Record<string, { floor: Rgb; wall: Rgb }>> = {};

describe('floors near the camera', () => {
  // Scenario: Nearest camera
  test.each(TILESET_IDS.filter((id) => !TILESETS[id].whiteMode))(
    '%s: at least the grain of its photograph, and no repeat across a room',
    async (id) => {
      const grain = fineContrast(await floorPatch(id, NEAREST, true));
      const photograph = fineContrast(await scanPatch(id, NEAREST));
      expect(grain).toBeGreaterThanOrEqual(photograph);
      if (id === 'corroded_noir' || id === 'subdeck_media')
        expect(fineContrast(await floorPatch(id, NEAREST))).toBeGreaterThanOrEqual(BUILD_131[id].grain * 1.5);
      const room = await floorPatch(id, ROOM);
      // 1 is an exact copy one tile further on. Build 131 had up to 0.9.
      expect(repeat(room, FLOOR_SETS[TILESET_FLOOR[id].set].tile * ROOM)).toBeLessThan(0.4);
    },
  );
});

describe('every Zone keeps its own look', () => {
  test.each(TILESET_IDS)('%s: the mean colour of floor and wall can be read', async (id) => {
    now[id] = { floor: meanColour(await floorPatch(id, ROOM)), wall: meanColour(await wallPatch(id)) };
    for (const c of [...(now[id]?.floor ?? []), ...(now[id]?.wall ?? [])]) expect(c).toBeGreaterThan(0);
  });

  // Scenario: Zones keep their own look (art-direction-overhaul): a step of 0.01 in OKLab is about the least one sees.
  test('the mean colour of each Zone stays near its former one', () => {
    const moved: string[] = [];
    for (const part of ['floor', 'wall'] as const)
      for (const id of TILESET_IDS) {
        const far = okDistance(BUILD_131[id][part], now[id]?.[part] ?? []);
        if (!(far < 0.01)) moved.push(`${part} ${id}: ${far.toFixed(4)}`);
      }
    expect(moved).toEqual([]);
  });

  // Scenario: Zones stay distinct
  test('no two Zones have come closer by more than a tenth', () => {
    const close: string[] = [];
    for (const part of ['floor', 'wall'] as const)
      TILESET_IDS.forEach((a, i) => {
        for (const b of TILESET_IDS.slice(i + 1)) {
          const before = okDistance(BUILD_131[a][part], BUILD_131[b][part]);
          const after = okDistance(now[a]?.[part] ?? [], now[b]?.[part] ?? []);
          if (after < before * 0.9)
            close.push(`${part} ${a} ${b}: ${before.toFixed(4)} -> ${after.toFixed(4)}`);
        }
      });
    expect(close).toEqual([]);
  });
});

afterAll(() => {
  for (const id of Object.keys(now)) delete now[id];
});
