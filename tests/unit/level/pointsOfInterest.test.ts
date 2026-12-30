/** Placement of the locked store and the rigged offer (openspec: zone-points-of-interest). */
import { expect, test } from 'vitest';
import { CAMERA } from '../../../src/game/camera';
import { TILESETS } from '../../../src/game/view/level/tilesets';
import { wallHeight } from '../../../src/game/view/level/walls/wallGeometry';
import { HEX_DIRS, HEX_W, worldToHex } from '../../../src/sim/core';
import {
  buildLevel,
  type Level,
  levelRoute,
  type PointOfInterest,
  roomAt,
  Tile,
  validateLevel,
} from '../../../src/sim/level';
import { calmOpening } from '../../../src/sim/level/calmOpening';
import { clearOfWalls, PLAY_VIEW } from '../../../src/sim/level/playView';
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

/** Metres from the hero to the play camera. */
const TO_CAMERA = {
  side: Math.cos(CAMERA.pitch) * CAMERA.distance,
  up: Math.sin(CAMERA.pitch) * CAMERA.distance,
};
/** True when a wall stands between the play camera and one of the two sides of a sign, 1.5 to 2.4 m high. */
function signHidden(level: Level, at: { x: number; z: number }, wall: number): boolean {
  const [sin, cos] = [Math.sin(CAMERA.azimuth), Math.cos(CAMERA.azimuth)];
  for (const side of [-0.3, 0, 0.3])
    for (const y of [1.5, 2, 2.4])
      for (let t = 0; y + (TO_CAMERA.up - y) * t < wall; t += 0.004) {
        const far = TO_CAMERA.side * t;
        const p = { x: at.x + sin * far + cos * side, z: at.z + cos * far - sin * side };
        if (level.tiles[cellOf(level, p)] !== Tile.FLOOR) return true;
      }
  return false;
}

test('the rule for hidden places uses the angle of the play camera and the height of the walls', () => {
  expect(PLAY_VIEW.azimuth).toBe(CAMERA.azimuth);
  expect(PLAY_VIEW.rise).toBeCloseTo(Math.tan(CAMERA.pitch), 3);
  const level = plain('subdeck_media', 1, 1);
  for (const [zone] of TRIAL) expect(wallHeight(level, 0, 0, TILESETS[zone])).toBe(PLAY_VIEW.wall);
  const tiles = new Array<number>(20 * 20).fill(Tile.FLOOR);
  const at = { x: 10, z: 9 };
  expect(clearOfWalls({ w: 20, tiles }, at, 1)).toBe(true);
  const { col, row } = worldToHex(at.x + 1, at.z + 1);
  tiles[row * 20 + col] = Tile.WALL;
  expect(clearOfWalls({ w: 20, tiles }, at, 1)).toBe(false);
  // the same wall behind the place hides nothing
  expect(clearOfWalls({ w: 20, tiles }, { x: at.x + 2.2, z: at.z + 2.2 }, 1)).toBe(true);
});

test.each(TRIAL)(
  'Off the path: every floor of %s holds one point on 100 seeds',
  (zone, floors) => {
    const kinds: Record<PointOfInterest['kind'], number> = {
      store: 0,
      offer: 0,
      breach: 0,
      defence: 0,
      salvage: 0,
    };
    const hidden: string[] = [];
    for (let seed = 0; seed < SEEDS; seed++) {
      // One floor per seed keeps 100 seeds affordable; every floor number still gets its share.
      const floor = (seed % floors) + 1;
      const name = `${zone} seed ${seed} floor ${floor}`;
      const before = plain(zone, seed, floor);
      const level = placePointOfInterest(before, zone);
      const point = level.point;
      if (!point) throw new Error(`${name}: no point`);
      kinds[point.kind]++;
      if (signHidden(level, point, PLAY_VIEW.wall)) hidden.push(name);

      const route = levelRoute(level).map((p) => cellOf(level, p));
      const room = roomAt(level.rooms, point.x, point.z);
      expect(room?.id, name).toBe(point.room);
      expect(['combat', 'anchor'], name).toContain(room?.kind);
      expect(route, name).not.toContain(cellOf(level, point));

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
    // In plain sight: only a floor without an open place may hide its sign behind a wall.
    expect(hidden.length, hidden.join(', ')).toBeLessThanOrEqual(SEEDS / 50);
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
