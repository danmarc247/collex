import { expect, test, vi } from 'vitest';
import { worldToHex } from '../../../src/sim/core';
import { buildLevel } from '../../../src/sim/level/index';
import * as placement from '../../../src/sim/level/placement';
import { PropSchema, Tile } from '../../../src/sim/level/schema';

test('repeat build preserves the complete prop sequence', () => {
  const first = buildLevel('tenement', 7, 0).props;
  expect(first.length).toBeGreaterThan(0);
  expect(buildLevel('tenement', 7, 0).props).toStrictEqual(first);
});
test('replacing enemy placement leaves decoration unchanged', () => {
  const normal = buildLevel('foundry', 11, 2);
  const spy = vi.spyOn(placement, 'placeEnemies').mockImplementation(() => {});
  try {
    const other = buildLevel('foundry', 11, 2);
    expect(spy).toHaveBeenCalled();
    expect(other.seed).toBe(normal.seed);
    expect(other.props).toStrictEqual(normal.props);
  } finally {
    spy.mockRestore();
  }
});
test.each(['tenement', 'foundry', 'stacks'] as const)(
  '%s keeps 55 percent of fighting room floor free',
  (theme) => {
    let checked = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const level = buildLevel(theme, seed, 0);
      const taken = new Set(
        level.props.map((p) => {
          const { col, row } = worldToHex(p.x, p.z);
          return row * level.w + col;
        }),
      );
      for (const room of level.rooms) {
        if (!['combat', 'elite', 'boss'].includes(room.kind)) continue;
        let floor = 0,
          free = 0;
        for (let y = room.y; y < room.y + room.h; y++)
          for (let x = room.x; x < room.x + room.w; x++) {
            const cell = y * level.w + x;
            if (level.tiles[cell] !== Tile.FLOOR) continue;
            floor++;
            if (!taken.has(cell)) free++;
          }
        expect(free / floor, `seed ${seed}, room ${room.id}`).toBeGreaterThanOrEqual(0.55);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  },
  60000,
);
test('only non-solid litter accepts a sixteenth-turn yaw', () => {
  const prop = { x: 1, z: 2, kind: 'rubble', rot: 1, solid: false, breakable: false };
  for (const kind of ['chair', 'office_chair', 'cable_spool', 'rubble']) {
    for (let i = 0; i < 16; i++) {
      const yaw = (i * Math.PI) / 8;
      expect(PropSchema.parse({ ...prop, kind, yaw }).yaw).toBe(yaw);
      expect(PropSchema.safeParse({ ...prop, kind, yaw, solid: true }).success).toBe(false);
    }
  }
  for (const yaw of [-Math.PI / 8, 2 * Math.PI, 0.01])
    expect(PropSchema.safeParse({ ...prop, yaw }).success).toBe(false);
  expect(PropSchema.safeParse({ ...prop, kind: 'crate', yaw: 0 }).success).toBe(false);
});

import { STACKS_TILESET_ROTATION, sectorTileset } from '../../../src/sim/enemies/tilesets';
import {
  type Candidate,
  propLimit,
  roomTargets,
  SCATTER,
  trimProps,
} from '../../../src/sim/level/scatterTuning';

test('density table covers exactly the sixteen reachable sector tilesets', () => {
  const ids = new Set([
    ...STACKS_TILESET_ROTATION,
    ...(['tenement', 'foundry'] as const).flatMap((theme) =>
      [0, 1].map((seed) => sectorTileset(theme, seed, 0)),
    ),
  ]);
  expect(ids.size).toBe(16);
  expect(new Set(Object.keys(SCATTER))).toEqual(ids);
  for (const row of Object.values(SCATTER)) {
    expect(row.wallDensity).toBeGreaterThanOrEqual(0.05);
    expect(row.wallDensity).toBeLessThanOrEqual(0.4);
    expect(row.solidShareCap).toBeGreaterThanOrEqual(0.08);
    expect(row.solidShareCap).toBeLessThanOrEqual(0.26);
  }
});
test('corroded noir scales wall density by room and reserves floor for islands', () => {
  expect(roomTargets(SCATTER.corroded_noir, 'combat', 120, 60)).toEqual({
    walls: 20,
    islands: 3,
    looseSpots: 4,
    looseChance: 0.55,
    solidLimit: 30,
  });
  expect(roomTargets(SCATTER.corroded_noir, 'elite', 120, 60).walls).toBe(10);
  expect(roomTargets(SCATTER.ferrofluid_forge, 'combat', 79, 60).islands).toBe(0);
});
test('sector prop limit rounds down and saturates', () => {
  expect(propLimit(6000)).toBe(720);
  expect(propLimit(6099)).toBe(731);
  expect(propLimit(12000)).toBe(1200);
});
test('400 cells trim 90 props to 48 in reverse placement order within each class', () => {
  const props: Candidate[] = Array.from({ length: 90 }, (_, i) => ({
    group: i < 16 ? 'loose' : i < 46 ? 'island' : 'wall',
    prop: {
      kind: i >= 84 ? 'barrel_red' : i === 83 ? 'camera_post' : i === 82 ? 'telescreen' : 'rubble',
      x: i,
      z: 1,
      solid: i >= 82,
      rot: 0,
      breakable: true,
    },
  }));
  const kept = trimProps(props, 400);
  expect(kept).toHaveLength(48);
  expect(kept.map((p) => p.x)).toEqual([
    ...Array.from({ length: 4 }, (_, i) => i + 16),
    ...Array.from({ length: 36 }, (_, i) => i + 46),
    82,
    83,
    84,
    85,
    86,
    87,
    88,
    89,
  ]);
  expect(trimProps(props, 300).map((p) => p.x)).toEqual([
    ...Array.from({ length: 28 }, (_, i) => i + 46),
    82,
    83,
    84,
    85,
    86,
    87,
    88,
    89,
  ]);
});
