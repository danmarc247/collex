/**
 * Moves the enemies of a finished floor into fewer, denser packs. Nobody is added or removed, and the order
 * of the spawn list stays, because kills already paid in a run are remembered by their place in it.
 */
import { createFloorCells, type FloorCells } from '../floorCells';
import type { Level, Spawn } from '../schema';
import { unsafeSpawn } from '../spawnSafety';

/** How far from a pack, in cells, a newcomer may stand. */
const JOIN_REACH = 6;

interface Pack {
  readonly id: number;
  readonly members: number[];
  /** Has a leader, a support enemy or a fixed place: others may join it, but it never moves. */
  readonly stays: boolean;
}

function packsOf(level: Level, spawns: readonly Spawn[]): Pack[] {
  const guarded = new Set(
    level.rooms.filter((r) => r.kind === 'elite' || r.kind === 'boss').map((r) => r.id),
  );
  const members = new Map<number, number[]>();
  spawns.forEach((s, i) => {
    const pack = members.get(s.pack);
    if (pack) pack.push(i);
    else members.set(s.pack, [i]);
  });
  return Array.from(members, ([id, list]) => ({
    id,
    members: list,
    stays: list.some((i) => {
      const s = spawns[i] as Spawn;
      return s.elite || s.support !== undefined || s.kind === 'understudy' || guarded.has(s.room);
    }),
  }));
}

/** The nearest free cells around a pack, as many as asked for. Fewer when the place is crowded. */
function cellsBeside(
  level: Level,
  grid: FloorCells,
  used: ReadonlySet<number>,
  pack: readonly Spawn[],
  count: number,
): number[] {
  const out: number[] = [];
  for (const cell of grid.walk(pack.map(grid.cellOf), JOIN_REACH).keys()) {
    if (out.length === count) break;
    if (used.has(cell) || !grid.free(cell)) continue;
    const at = grid.at(cell);
    if (unsafeSpawn(level, at, level.start)) continue;
    if (level.obstacles?.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < o.radius + 0.6)) continue;
    out.push(cell);
  }
  return out;
}

/** The same enemies in packs whose average size is at least `factor` times the old one, where they fit. */
export function denserPacks(level: Level, spawns: readonly Spawn[], factor: number): Spawn[] {
  const out = spawns.map((s) => ({ ...s }));
  const packs = packsOf(level, spawns).filter((p) => p.id !== level.point?.pack);
  // A hair above the asked size, so that rounding never leaves it below.
  const target = Math.floor(packs.length / factor - 1e-9);
  const grid = createFloorCells(level);
  const used = new Set(spawns.map(grid.cellOf));
  const left = new Set(packs);
  const centre = (pack: Pack) => {
    const at = { x: 0, z: 0 };
    for (const i of pack.members) {
      at.x += (out[i] as Spawn).x / pack.members.length;
      at.z += (out[i] as Spawn).z / pack.members.length;
    }
    return at;
  };
  // Small packs move first: that is the least walking around of the layout.
  const movable = packs
    .filter((p) => !p.stays)
    .sort((a, b) => a.members.length - b.members.length || a.id - b.id);
  for (const pack of movable) {
    if (left.size <= target) break;
    const from = centre(pack);
    const hosts = [...left]
      .filter((p) => p !== pack)
      .map((p) => ({ p, d: Math.hypot(centre(p).x - from.x, centre(p).z - from.z) }))
      .sort((a, b) => a.d - b.d || a.p.id - b.p.id);
    for (const { p: host } of hosts) {
      const beside = host.members.map((i) => out[i] as Spawn);
      const cells = cellsBeside(level, grid, used, beside, pack.members.length);
      if (cells.length < pack.members.length) continue;
      pack.members.forEach((i, n) => {
        const cell = cells[n] as number;
        used.add(cell);
        Object.assign(out[i] as Spawn, grid.at(cell), { pack: host.id, room: beside[0]?.room });
      });
      host.members.push(...pack.members);
      left.delete(pack);
      break;
    }
  }
  return out;
}
