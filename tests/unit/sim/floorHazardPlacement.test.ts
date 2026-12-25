import { expect, onTestFinished, test, vi } from 'vitest';
import { SECTOR_CATALOG } from '../../../src/shared/sectorCatalog';
import { hexToWorld, worldToHex } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import * as levels from '../../../src/sim/level';
import { levelRoute } from '../../../src/sim/level/route';
import { Tile, ZONES } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { buildWorldFloorHazardsState } from '../../../src/sim/systems/floorHazardPlacement';
import {
  areFloorHazardsEnabledForScene,
  getWorldFloorHazardsState,
  levelHasFloorHazards,
  resolveLevelTilesetId,
} from '../../../src/sim/systems/floorHazardState';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';

const onFloor = (sim: Sim, x: number, z: number) => {
  const { col, row } = worldToHex(x, z);
  return sim.level.tiles[row * sim.level.w + col] === Tile.FLOOR;
};

/** Points along a line, 0.25 m apart, both ends included. */
function along(ax: number, az: number, bx: number, bz: number): { x: number; z: number }[] {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: ax + ((bx - ax) * i) / n,
    z: az + ((bz - az) * i) / n,
  }));
}

const LEVELS = [
  ['foundry', 1],
  ['foundry', 7],
  ['foundry', 42],
  ['stacks', 7],
  ['stacks', 42],
] as const;

test.each(LEVELS)(
  '%s, seed %i: steam jets and tripwires lie on open floor in the whole level',
  (scene, seed) => {
    const sim = createSim({ seed, scene });
    onTestFinished(() => destroySim(sim));
    step(sim, noActions());
    const state = getWorldFloorHazardsState(sim);
    expect(state).not.toBeNull();
    if (!state) return;
    expect(state.pressureVents.length).toBeGreaterThan(0);
    expect(state.arcPylons.length).toBeGreaterThan(0);
    const lines = [
      ...state.pressureVents.map((v) => along(v.x, v.z, v.x + v.dirX * v.range, v.z + v.dirZ * v.range)),
      ...state.arcPylons.map((p) => along(p.ax, p.az, p.bx, p.bz)),
    ];
    for (const line of lines)
      for (const p of line) expect(onFloor(sim, p.x, p.z), `${p.x}, ${p.z}`).toBe(true);
  },
);

test.each(LEVELS)(
  '%s, seed %i: hazards are spread along the way from the start to the exit',
  (scene, seed) => {
    const sim = createSim({ seed, scene });
    onTestFinished(() => destroySim(sim));
    step(sim, noActions());
    const state = getWorldFloorHazardsState(sim);
    if (!state) throw new Error('no hazards');
    const route = levelRoute(sim.level);
    expect(route.length).toBeGreaterThan(20);
    for (let i = 1; i < route.length; i++) {
      const [a, b] = [route[i - 1], route[i]] as [{ x: number; z: number }, { x: number; z: number }];
      expect(onFloor(sim, b.x, b.z)).toBe(true);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(1.1);
    }

    const spots = [
      ...state.pressureVents.map((v) => ({
        x: v.x + (v.dirX * v.range) / 2,
        z: v.z + (v.dirZ * v.range) / 2,
      })),
      ...state.arcPylons.map((p) => ({ x: (p.ax + p.bx) / 2, z: (p.az + p.bz) / 2 })),
    ].map((h) => {
      let near = Number.POSITIVE_INFINITY;
      let share = 0;
      route.forEach((r, i) => {
        const d = Math.hypot(r.x - h.x, r.z - h.z);
        if (d < near) {
          near = d;
          share = i / route.length;
        }
      });
      return { near, share };
    });
    expect(spots.length).toBe(14);
    const distances = spots.map((s) => s.near).sort((a, b) => a - b);
    expect(distances[7], 'median distance from the route in metres').toBeLessThan(8);
    for (let q = 0; q < 4; q++)
      expect(
        spots.some((s) => s.share >= q / 4 && s.share <= (q + 1) / 4),
        `quarter ${q + 1}`,
      ).toBe(true);
  },
);

test.each([...LEVELS, ['foundry', 4] as const])(
  '%s, seed %i: no hazard reaches the start, and no two hazards cross',
  (scene, seed) => {
    const sim = createSim({ seed, scene });
    onTestFinished(() => destroySim(sim));
    step(sim, noActions());
    const state = getWorldFloorHazardsState(sim);
    if (!state) throw new Error('no hazards');
    const lines = [
      ...state.pressureVents.map((v) => along(v.x, v.z, v.x + v.dirX * v.range, v.z + v.dirZ * v.range)),
      ...state.arcPylons.map((p) => along(p.ax, p.az, p.bx, p.bz)),
    ];
    const gap = (a: { x: number; z: number }[], b: { x: number; z: number }[]) =>
      Math.min(...a.flatMap((p) => b.map((q) => Math.hypot(p.x - q.x, p.z - q.z))));
    lines.forEach((line, i) => {
      expect(gap(line, [sim.level.start]), `hazard ${i} to the start`).toBeGreaterThanOrEqual(6);
      for (let k = 0; k < i; k++)
        expect(gap(line, lines[k] ?? []), `hazards ${i} and ${k}`).toBeGreaterThanOrEqual(2.5);
    });
  },
);

test('one route serves every hazard and room order cannot change a seeded placement', () => {
  const level = levels.buildLevel('foundry', 1, 0);
  const route = vi.spyOn(levels, 'levelRoute');
  try {
    const first = buildWorldFloorHazardsState(level, 'foundry', 'foundry');
    expect(route).toHaveBeenCalledTimes(1);
    expect(first.pressureVents[0]?.id).toBe('vent_591_0');
    expect(first.coolantConduits.at(-1)?.id).toBe('coolant_3_3');
    const reversed = { ...level, rooms: [...level.rooms].reverse() };
    expect(buildWorldFloorHazardsState(reversed, 'foundry', 'foundry')).toEqual(first);
  } finally {
    route.mockRestore();
  }
});

test('a blocked closest room falls back to the lower id at equal distance', () => {
  const w = 282;
  const h = 21;
  const tiles = Array<number>(w * h).fill(Tile.FLOOR);
  // The straight 280-cell route puts its first sample at (11, 10).
  tiles[12 * w + 11] = Tile.WALL;
  const room = (id: number, row: number): levels.Room => ({
    id,
    x: 9,
    y: row - 2,
    w: 5,
    h: 5,
    kind: 'combat',
    zone: ZONES[0],
    anchor: false,
  });
  const level = {
    ...levels.buildLevel('foundry', 1, 0),
    w,
    h,
    tiles,
    start: hexToWorld(1, 10),
    exit: hexToWorld(280, 10),
    rooms: [room(1, 12), room(9, 2), room(2, 18)],
    props: [],
    stations: [],
  };
  const state = buildWorldFloorHazardsState(level, 'foundry', 'foundry');
  expect(state.pressureVents[0]?.id).toBe('vent_2_0');
  expect(state.arcPylons[0]?.id).toBe('pylon_9_0');
});

test('catalog-driven hazard gating excludes Sector 1 zones, all catalog hubs, and the Sector 5 finale arena', () => {
  for (const zone of SECTOR_CATALOG[1].zoneTilesets) {
    expect(areFloorHazardsEnabledForScene(zone)).toBe(false);
    expect(areFloorHazardsEnabledForScene('tenement', zone)).toBe(false);
    expect(areFloorHazardsEnabledForScene('foundry', zone)).toBe(false);
    expect(areFloorHazardsEnabledForScene('stacks', zone)).toBe(false);
  }

  for (const hub of ['hub', 'reference', ...Object.values(SECTOR_CATALOG).map((s) => s.hubTileset)]) {
    expect(areFloorHazardsEnabledForScene(hub)).toBe(false);
    expect(areFloorHazardsEnabledForScene('foundry', hub)).toBe(false);
  }

  for (const sectorNum of [2, 3, 4, 5] as const) {
    for (const zone of SECTOR_CATALOG[sectorNum].zoneTilesets) {
      expect(areFloorHazardsEnabledForScene(zone)).toBe(true);
      expect(areFloorHazardsEnabledForScene('foundry', zone)).toBe(true);
    }
  }

  const baseLevel = levels.buildLevel('foundry', 1, 0);
  const finaleLevel = { ...baseLevel, zoneId: SECTOR_CATALOG[5].finaleTileset };
  expect(levelHasFloorHazards(finaleLevel, 'foundry', 'foundry')).toBe(false);
  expect(levelHasFloorHazards(finaleLevel, 'stacks', SECTOR_CATALOG[5].finaleTileset)).toBe(false);
  expect(
    levelHasFloorHazards(
      { ...baseLevel, zoneId: 'ferrofluid_forge' },
      'foundry',
      SECTOR_CATALOG[5].finaleTileset,
    ),
  ).toBe(true);

  const withoutTileset = { ...baseLevel, tilesetId: undefined };
  expect(resolveLevelTilesetId('tenement', withoutTileset)).not.toBeNull();
  expect(resolveLevelTilesetId('foundry', withoutTileset)).not.toBeNull();
  expect(resolveLevelTilesetId('stacks', withoutTileset)).not.toBeNull();
  expect(resolveLevelTilesetId('hub', withoutTileset)).toBeNull();
});
