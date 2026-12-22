import { expect, test } from 'vitest';
import { LevelBuilder } from '../../../src/sim/level/builder';
import { decorate, roomCellsMode, scatter } from '../../../src/sim/level/scatter';
import { roomTargets, SCATTER } from '../../../src/sim/level/scatterTuning';
import { Tile } from '../../../src/sim/level/schema';
import { SECTOR_PARAMS } from '../../../src/sim/level/tuning';
import { bankOrder, wallOrder, wallRuns } from '../../../src/sim/level/wallBanks';
import { createRng } from '../../../src/sim/rng';

test('60 consecutive cells keep banks of two to five with gaps of two to six', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const indices = bankOrder(60, 20, createRng(seed));
    expect(indices).toHaveLength(20);
    const cells = Array.from({ length: 60 }, (_, i) => (indices.includes(i) ? 'X' : '-')).join('');
    expect(cells).toMatch(/^-{0,6}X{2,5}(-{2,6}X{2,5})*-{0,6}$/);
  }
});
test.each(['combat', 'elite'] as const)('corroded noir %s room keeps the target on a split wall', (kind) => {
  const cells = Array.from({ length: 60 }, (_, i): [number, number] => [i + (i >= 30 ? 1 : 0), 1]);
  const runs = wallRuns(cells, () => 0);
  expect(runs.map((r) => r.length)).toEqual([30, 30]);
  const target = roomTargets(SCATTER.corroded_noir, kind, 120, 60);
  const order = wallOrder(runs, target.walls, createRng(7));
  expect(new Set(order)).toHaveLength(60);
  expect(order.slice(0, target.walls)).toHaveLength(kind === 'combat' ? 20 : 10);
  expect(target.islands).toBe(3);
  expect(target.looseSpots).toBe(4);
  expect(target.looseChance).toBe(0.55);
});

function sampleRoom(kind: 'combat' | 'elite') {
  const b = new LevelBuilder(60, 40);
  b.tiles.fill(Tile.WALL);
  const room = { x: 2, y: 2, w: 30, h: 4, kind, id: 0, zone: 'tenement', anchor: false } as const;
  b.rooms.push(room, { ...room, id: 1, kind: 'start', y: 20 }, { ...room, id: 2, kind: 'exit', y: 32 });
  for (let y = 2; y < 6; y++)
    for (let x = 2; x < 32; x++) {
      b.tiles[b.idx(x, y)] = Tile.FLOOR;
      b.roomOf[b.idx(x, y)] = 0;
    }
  for (let x = 10; x < 14; x++) b.tiles[b.idx(x, 1)] = Tile.VOID;
  return { b, room };
}
test.each(['combat', 'elite'] as const)(
  'real decoration places the %s quota on 60 eligible wall cells',
  (kind) => {
    const { b, room } = sampleRoom(kind);
    const rng = createRng(7);
    const props = scatter(b, 'corroded_noir', [1, 2], rng);
    const wall = roomCellsMode(b, room, 'wall');
    expect(wall).toHaveLength(60);
    expect(roomCellsMode(b, room, 'any')).toHaveLength(120);
    const params = SECTOR_PARAMS.tenement;
    const style = params.styles[0];
    if (!style) throw new Error('missing room style');
    // Island clusters and loose litter can share a wall. Count only successful wall placements.
    const wallProps: number[] = [];
    const add = props.add;
    props.add = (kind, x, y, rot, group = 'wall') => {
      const placed = add(kind, x, y, rot, group);
      if (placed && group === 'wall' && kind === 'chair') {
        expect(wall).toContainEqual([x, y]);
        wallProps.push(b.idx(x, y));
      }
      return placed;
    };
    decorate(
      b,
      [{ ...room, template: null, style: { ...style, clutter: ['chair'] } }],
      { start: 1 },
      props,
      { ...params, cameraPosts: [0, 0] },
      'tenement',
      0,
      rng,
    );
    expect(wallProps).toHaveLength(kind === 'combat' ? 20 : 10);
  },
);
test('merchant clearance includes radius and leaves no eligible clutter if the wall is fully reserved', () => {
  const { b, room } = sampleRoom('combat');
  for (let x = 2; x < 32; x += 3) b.stations.push({ kind: 'merchant', x: x + 0.5, z: 3.5, rot: 0 });
  const props = scatter(b, 'corroded_noir', [1, 2], createRng(7));
  const cells = roomCellsMode(b, room, 'wall');
  expect(cells).toHaveLength(60);
  expect(cells.some(([x, y]) => props.add('rubble', x, y, 0))).toBe(false);
});

test('long walls cap banks at five and gaps at eight for every dense tileset', () => {
  for (const { wallDensity } of Object.values(SCATTER)) {
    if (wallDensity < 0.2) continue;
    for (let length = 16; length <= 100; length++) {
      const cells = Array.from({ length }, (_, x): [number, number] => [x, 1]);
      const count = Math.round(length * wallDensity);
      for (let seed = 1; seed <= 10; seed++) {
        const order = wallOrder([cells], count, createRng(seed));
        const selected = new Set(order.slice(0, count));
        const pattern = cells.map((cell) => (selected.has(cell) ? 'X' : '-')).join('');
        expect(pattern, `${length} cells at ${wallDensity} seed ${seed}`).not.toMatch(/X{6}|-{9}/);
      }
    }
  }
});
