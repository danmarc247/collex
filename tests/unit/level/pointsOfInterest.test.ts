/** Placement of the locked store and the rigged offer (openspec: zone-points-of-interest). */
import { expect, test } from 'vitest';
import { HEX_DIRS, HEX_W, worldToHex } from '../../../src/sim/hex';
import { buildLevel, type Level, levelRoute, roomAt, Tile, validateLevel } from '../../../src/sim/level';
import { calmOpening } from '../../../src/sim/level/calmOpening';
import { placePointOfInterest } from '../../../src/sim/level/pointsOfInterest';
import { POINT } from '../../../src/sim/level/pointsOfInterest.data';
import { CAMPAIGN_ZONES } from '../../../src/sim/systems/campaignXp';
import { buildSector1Floor } from '../../../src/sim/systems/flow/sector1/floor';

const TRIAL = [
  ['subdeck_media', 4],
  ['cyanotype_vault', 5],
] as const;
const SEEDS = 100;

const cellOf = (level: Level, p: { x: number; z: number }) => {
  const { col, row } = worldToHex(p.x, p.z);
  return row * level.w + col;
};

/** Steps from the given cells over floor without solid props; -1 where nobody can walk. */
function walk(level: Level, from: readonly number[]): Int32Array {
  const { w, h, tiles } = level;
  const blocked = new Set(level.props.filter((p) => p.solid).map((p) => cellOf(level, p)));
  const steps = new Int32Array(w * h).fill(-1);
  const queue = from.filter((c) => !blocked.has(c));
  for (const c of queue) steps[c] = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i] as number;
    const row = Math.floor(c / w);
    for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
      const n = (row + dr) * w + (c % w) + dc;
      if (tiles[n] !== Tile.FLOOR || blocked.has(n) || steps[n] !== -1) continue;
      steps[n] = (steps[c] as number) + 1;
      queue.push(n);
    }
  }
  return steps;
}

/** The floor as it was before points of interest. */
const plain = (zone: string, seed: number, floor: number): Level => ({
  ...buildLevel('tenement', seed, floor, zone),
  tilesetId: zone,
});

test.each(TRIAL)(
  'Off the path: every floor of %s holds one point on 100 seeds',
  (zone, floors) => {
    const kinds = { store: 0, offer: 0 };
    for (let seed = 0; seed < SEEDS; seed++) {
      // One floor per seed keeps 100 seeds affordable; every floor number still gets its share.
      const floor = (seed % floors) + 1;
      const name = `${zone} seed ${seed} floor ${floor}`;
      const before = plain(zone, seed, floor);
      const level = placePointOfInterest(before, zone);
      const point = level.point;
      if (!point) throw new Error(`${name}: no point`);
      kinds[point.kind]++;

      const route = levelRoute(level).map((p) => cellOf(level, p));
      const room = roomAt(level.rooms, point.x, point.z);
      expect(room?.id, name).toBe(point.room);
      expect(['combat', 'anchor'], name).toContain(room?.kind);
      for (const p of levelRoute(level)) expect(roomAt(level.rooms, p.x, p.z)?.id, name).not.toBe(room?.id);

      // The player stands beside the point, so its nearest free neighbour counts.
      const fromRoute = walk(level, route);
      const at = cellOf(level, point);
      const row = Math.floor(at / level.w);
      const beside = (HEX_DIRS[row & 1] ?? [])
        .map(([dc, dr]) => fromRoute[(row + dr) * level.w + (at % level.w) + dc] as number)
        .filter((steps) => steps >= 0);
      expect((Math.min(...beside) + 1) * HEX_W, name).toBeLessThanOrEqual(25);

      expect(level.spawns, name).toHaveLength(before.spawns.length);
      expect(level.spawns.map((s) => s.kind).sort(), name).toEqual(before.spawns.map((s) => s.kind).sort());
      expect(level.props.slice(0, -1), name).toEqual(before.props);
      expect(level.props[point.prop], name).toMatchObject({ x: point.x, z: point.z, breakable: false });
      expect(validateLevel(level).errors, name).toEqual([]);

      const pack = level.spawns.filter((s) => s.pack === point.pack);
      expect(pack.length, name).toBeGreaterThanOrEqual(2);
      if (point.kind === 'offer') {
        expect(
          pack.some((s) => s.elite),
          name,
        ).toBe(true);
        for (const s of pack)
          expect(Math.hypot(s.x - point.x, s.z - point.z), name).toBeLessThanOrEqual(POINT.ambushReach);
      } else expect(new Set(pack.map((s) => s.room)), name).toEqual(new Set([point.room]));
    }
    expect(Math.min(kinds.store, kinds.offer), JSON.stringify(kinds)).toBeGreaterThan(SEEDS / 5);
  },
  90_000,
);

test('the same seed gives the same point, and only the last step of the generator adds it', () => {
  for (const [zone] of TRIAL) {
    const built = buildSector1Floor(zone, 61, 2);
    expect(built.point).toBeDefined();
    expect(built).toEqual(placePointOfInterest(plain(zone, 61, 2), zone));
  }
});

test('Trial Zones only: every other Zone keeps its floors unchanged on 100 seeds', () => {
  const others = CAMPAIGN_ZONES.map(({ id }) => id).filter((id) => !POINT.zones.includes(id));
  expect(others).toHaveLength(13);
  for (let seed = 0; seed < SEEDS; seed++) {
    const floor = (seed % 3) + 1;
    const level = calmOpening(plain('corroded_noir', seed, floor), 'corroded_noir', floor);
    for (const id of others) expect(placePointOfInterest(level, id)).toBe(level);
  }
  const built = buildSector1Floor('corroded_noir', 7, 1);
  expect(built).toEqual(calmOpening(plain('corroded_noir', 7, 1), 'corroded_noir', 1));
}, 90_000);
