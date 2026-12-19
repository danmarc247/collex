/**
 * Enemy placement by rule (spec: `openspec/changes/enemy-placement`).
 *
 * Runs after layout, decoration and lights, on the sector's own `spawns` RNG stream only, so
 * nothing else in the level changes with it. Sites are filled in a fixed order (elite or boss
 * room, anchors, the route to the exit, corridor blockers, dead ends, the exit watch, then room
 * packs by weight); every pack is built from a role template and its species come from the
 * sector's tileset roster (`enemies/ecology.ts`). All numbers live in `placementTuning.ts`.
 */
import type { SpeciesSpec, TilesetEcology } from '../enemies/ecology';
import { sectorEcology } from '../enemies/tilesets';
import { hexDistance, hexToWorld, worldToHex } from '../hex';
import type { Rng } from '../rng';
import type { LevelBuilder, Rect } from './builder';
import { DIR4, r2, rectCenter } from './builder';
import type { PackRole, TemplateId } from './placementTuning';
import {
  ANCHOR_MAX_MARKS,
  BOSS_ESCORTS,
  CORRIDOR_BASE,
  CORRIDOR_MAX,
  CORRIDOR_MIN_CELLS,
  CORRIDOR_MIN_PROGRESS,
  CORRIDOR_PER_STEPS,
  DEAD_END_AMBUSH,
  DENSITY_BASE,
  DENSITY_LO_CAP,
  DENSITY_PER_STEP,
  DEPTH_EXTRA_EVERY,
  DEPTH_EXTRA_MAX,
  ELITE_EVERY_BASE,
  ELITE_EVERY_MIN,
  ELITE_ROOM_ESCORTS,
  ELITE_ROOM_LEADERS,
  ESCORT_RADIUS,
  EXIT_WATCH,
  OPENING_PROGRESS,
  PACK_HALO,
  PACK_RADIUS_LARGE,
  PACK_RADIUS_SMALL,
  PACK_SEED_GAP,
  PROGRESS_BANDS,
  ROOM_SLOTS,
  ROOM_TEMPLATE_WEIGHTS,
  SAFE_RADIUS,
  STACKS_FLOORS_PER_STEP,
  SWARM_CAP_BASE,
  SWARM_CAP_MAX,
  SWARM_CAP_PER_STEP,
  TEMPLATES,
  THEME_STEP,
  VIEW_RANGE,
} from './placementTuning';
import { Tile } from './schema';
import type { AnchorTemplate } from './templates';
import type { SectorTheme } from './tuning';
import { MAX_SPAWNS, SECTOR_PARAMS } from './tuning';

/** Thrown when the elite or boss room has no space (the generator retries with another seed). */
export class PlacementError extends Error {}

export interface PlaceRoom extends Rect {
  id: number;
  template: AnchorTemplate | null;
}

export interface PlacementInput {
  b: LevelBuilder;
  rooms: readonly PlaceRoom[];
  links: readonly (readonly [number, number])[];
  roles: { start: number; exit: number; elite: number };
  theme: SectorTheme;
  /** The level's seed (picks the tileset like the view does). */
  seed: number;
  depth: number;
  rng: Rng;
}

// ---------------------------------------------------------------- curve helpers

/** Density step: tenement 0, foundry 1, Stacks floor d -> floor(d / 2). */
export function densityStep(theme: SectorTheme, depth: number): number {
  return theme === 'stacks' ? Math.floor(Math.max(0, depth) / STACKS_FLOORS_PER_STEP) : THEME_STEP[theme];
}

/** Spawn target range of a sector. */
export function densityRange(theme: SectorTheme, depth: number): [number, number] {
  const [lo, hi] = DENSITY_BASE[theme];
  if (theme !== 'stacks') return [lo, hi];
  const add = densityStep(theme, depth) * DENSITY_PER_STEP;
  return [Math.min(DENSITY_LO_CAP, lo + add), Math.min(MAX_SPAWNS, hi + add)];
}

/** Largest swarm pack on a density step. */
export function swarmCap(step: number): number {
  return Math.min(SWARM_CAP_MAX, SWARM_CAP_BASE + SWARM_CAP_PER_STEP * Math.max(0, step - 1));
}

/** One in this many room packs is an elite guard. */
export function eliteEvery(step: number): number {
  return Math.max(ELITE_EVERY_MIN, ELITE_EVERY_BASE - Math.floor(step / 2));
}

/** Progress band of a progress value (walk distance share of the route). */
export function progressBand(progress: number) {
  let band = PROGRESS_BANDS[0] as (typeof PROGRESS_BANDS)[number];
  for (const b of PROGRESS_BANDS) if (progress >= b.from) band = b;
  return band;
}

/** Hex radius a pack of `size` must fit in around its seed (19 cells at 2, 37 at 3, 61 at 4). */
export function packRadius(size: number): number {
  return size <= 12 ? PACK_RADIUS_SMALL : PACK_RADIUS_LARGE;
}

export function roomSlots(area: number): number {
  for (const s of ROOM_SLOTS) if (area >= s.minArea) return s.slots;
  return 1;
}

// ---------------------------------------------------------------- species by role

/** Species of a roster that can fill a role. Every role is backed by a built enemy kind. */
export function roleSpecies(eco: TilesetEcology, role: PackRole): readonly SpeciesSpec[] {
  switch (role) {
    case 'front':
      return eco.core.filter((s) => s.baseKind === 'standin' || s.baseKind === 'enforcer');
    case 'ranged':
      return eco.core.filter((s) => s.baseKind === 'drone' || s.baseKind === 'heretic');
    case 'runner':
      return eco.core.filter((s) => s.baseKind === 'runner');
    case 'heavy':
      return eco.heavy;
    case 'swarm':
      return eco.swarm;
    case 'elite':
      return eco.elite;
  }
}

/** Order in which roles take cells: lowest walk distance from the start first. */
const ROLE_ORDER: Record<PackRole, number> = { front: 0, heavy: 1, swarm: 2, runner: 3, ranged: 4, elite: 5 };

interface Member {
  role: PackRole;
  species: SpeciesSpec;
  elite: boolean;
}

// ---------------------------------------------------------------- main

export function placeEnemies(input: PlacementInput): void {
  const { b, rooms, links, roles, theme, depth, rng } = input;
  const eco = sectorEcology(theme, input.seed, depth);
  const step = densityStep(theme, depth);
  const depthExtra = Math.min(DEPTH_EXTRA_MAX, Math.floor(step / DEPTH_EXTRA_EVERY));
  const n = b.w * b.h;
  const startRoom = rooms[roles.start] as PlaceRoom;
  const exitRoom = rooms[roles.exit] as PlaceRoom;
  const sc = rectCenter(startRoom);
  const ec = rectCenter(exitRoom);
  const reach = b.reach(sc.x, sc.y);
  const exitReach = Math.max(1, reach[b.idx(ec.x, ec.y)] ?? 1);
  const progressAt = (x: number, y: number) => Math.max(0, reach[b.idx(x, y)] as number) / exitReach;
  const startW = hexToWorld(sc.x, sc.y);
  const exitW = hexToWorld(ec.x, ec.y);
  const wdist = (x: number, y: number, p: { x: number; z: number }) => {
    const w = hexToWorld(x, y);
    return Math.hypot(w.x - p.x, w.z - p.z);
  };

  // cells nobody may stand on: start room, safe radius, line of sight to the start
  const banned = new Uint8Array(n);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const i = b.idx(x, y);
      if (b.tiles[i] !== Tile.FLOOR) continue;
      if (b.roomOf[i] === startRoom.id || inRect(startRoom, x, y)) {
        banned[i] = 1;
        continue;
      }
      const d = wdist(x, y, startW);
      if (d < SAFE_RADIUS || (d < VIEW_RANGE && lineOfSight(b, hexToWorld(x, y), startW))) banned[i] = 1;
    }

  const taken = new Uint8Array(n);
  /** Pack id + 1 of the pack whose halo covers a cell (0 = none). */
  const halo = new Int32Array(n);
  const seeds: { x: number; z: number }[] = [];
  const packsIn = new Map<number, number>();
  let pack = 0;
  const [lo, hi] = densityRange(theme, depth);
  const target = rng.int(lo, hi);

  const ok = (x: number, y: number) => {
    if (!b.inside(x, y)) return false;
    const i = b.idx(x, y);
    if (b.tiles[i] !== Tile.FLOOR || b.occupied[i] || b.solid[i]) return false;
    if (reach[i] === -1 || taken[i] || banned[i]) return false;
    const h = halo[i] as number;
    return h === 0 || h === pack + 1;
  };
  const seedFree = (x: number, y: number) => {
    const w = hexToWorld(x, y);
    return seeds.every((s) => Math.hypot(s.x - w.x, s.z - w.z) >= PACK_SEED_GAP);
  };
  const cellsOf = (r: Rect, lane: 'no' | 'only' | 'any') => {
    const out: [number, number][] = [];
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) {
        if (!ok(x, y)) continue;
        const i = b.idx(x, y);
        if (lane === 'no' && b.lane[i]) continue;
        if (lane === 'only' && (b.roomOf[i] as number) >= 0) continue;
        out.push([x, y]);
      }
    return out;
  };

  /** Puts a pack around a seed cell: elite on the seed, front toward the start, ranged behind. */
  const put = (
    roomId: number,
    cells: [number, number][],
    members: Member[],
    seed: [number, number],
    radius = packRadius(members.length),
  ) => {
    const [cx, cy] = seed;
    const local = cells.filter(([x, y]) => hexDistance(x, y, cx, cy) <= radius);
    if (members.length === 0 || local.length < members.length) return 0;
    const near = local
      .sort(
        (u, v) =>
          hexDistance(u[0], u[1], cx, cy) - hexDistance(v[0], v[1], cx, cy) || u[1] - v[1] || u[0] - v[0],
      )
      .slice(0, members.length);
    const ordered = [...members].sort((a, c) => (a.elite === c.elite ? 0 : a.elite ? -1 : 1));
    const slots: [number, number][] = [];
    // elites take the cells closest to the seed; the rest go by walk distance from the start
    const elites = ordered.filter((m) => m.elite).length;
    const head = near.slice(0, elites);
    const tail = near
      .slice(elites)
      .sort((u, v) => (reach[b.idx(u[0], u[1])] as number) - (reach[b.idx(v[0], v[1])] as number));
    slots.push(...head, ...tail);
    const rest = ordered
      .slice(elites)
      .map((m, k) => ({ m, k }))
      .sort((a, c) => ROLE_ORDER[a.m.role] - ROLE_ORDER[c.m.role] || a.k - c.k)
      .map((e) => e.m);
    const final = [...ordered.slice(0, elites), ...rest];
    final.forEach((m, j) => {
      const [x, y] = slots[j] as [number, number];
      taken[b.idx(x, y)] = 1;
      b.spawns.push({
        kind: m.species.baseKind,
        species: m.species.id,
        x: r2(x + 0.5 + rng.range(-0.2, 0.2)),
        z: r2(y + 0.5 + rng.range(-0.2, 0.2)),
        pack,
        room: roomId,
        elite: m.elite,
      });
      // halo: other packs keep PACK_HALO cells away from every member
      for (let dy = -PACK_HALO; dy <= PACK_HALO; dy++)
        for (let dx = -PACK_HALO - 1; dx <= PACK_HALO + 1; dx++) {
          const hx = x + dx;
          const hy = y + dy;
          if (!b.inside(hx, hy) || hexDistance(hx, hy, x, y) > PACK_HALO) continue;
          const hi2 = b.idx(hx, hy);
          if (halo[hi2] === 0) halo[hi2] = pack + 1;
        }
    });
    seeds.push(hexToWorld(cx, cy));
    packsIn.set(roomId, (packsIn.get(roomId) ?? 0) + 1);
    pack++;
    return final.length;
  };

  /** Members of a template, with extra members on its first non-elite role. */
  const compose = (id: TemplateId, extra: number): Member[] => {
    const out: Member[] = [];
    const first = TEMPLATES[id].findIndex(([role]) => role !== 'elite');
    TEMPLATES[id].forEach(([role, min, max], k) => {
      const pool = roleSpecies(eco, role);
      if (pool.length === 0) return;
      const species = rng.pick(pool);
      let count: number;
      if (role === 'swarm') count = Math.min(swarmCap(step), rng.int(species.packMin, species.packMax));
      else count = rng.int(min, max) + (k === first ? extra : 0);
      for (let j = 0; j < count; j++) out.push({ role, species, elite: role === 'elite' });
    });
    return out;
  };

  const room = (id: number) => rooms[id] as PlaceRoom;
  const fits = (size: number) => b.spawns.length + size <= Math.min(target, MAX_SPAWNS);
  /** Free cells of `cells` within `radius` hex steps of a cell. */
  const around = (cells: [number, number][], x: number, y: number, radius: number) => {
    let k = 0;
    for (const [u, v] of cells) if (hexDistance(u, v, x, y) <= radius) k++;
    return k;
  };
  /** A seed with room for the whole pack within packRadius, and for elites with 3 escorts close by. */
  const roomy = (cells: [number, number][], x: number, y: number, size: number, elites: number) =>
    around(cells, x, y, packRadius(size)) >= size &&
    (elites === 0 || around(cells, x, y, ESCORT_RADIUS) >= elites + 3);
  const pickSeed = (
    cells: [number, number][],
    prefer: (x: number, y: number) => boolean,
    size: number,
    elites: number,
  ) => {
    const free = cells.filter(([x, y]) => seedFree(x, y) && roomy(cells, x, y, size, elites));
    const inner = free.filter(([x, y]) => prefer(x, y));
    const pool = inner.length > 0 ? inner : free;
    return pool.length > 0 ? rng.pick(pool) : null;
  };
  const innerCell = (x: number, y: number) =>
    !DIR4.some(([dx, dy]) => b.tile(x + dx, y + dy) === Tile.WALL) && !b.lane[b.idx(x, y)];

  /**
   * One templated pack in a generated or anchor room; returns members placed. Off-lane cells
   * first; rooms that corridors run through fall back to lane cells. An elite guard needs its
   * elite plus 3 free cells within ESCORT_RADIUS of the seed.
   */
  const packInRoom = (id: number, t: TemplateId) => {
    const r = room(id);
    let members = compose(t, depthExtra + progressBand(roomProgress(r)).extra);
    // calm opening (growing-sectors): below progress 0.25 no pack exceeds the theme's base pack maximum
    if (roomProgress(r) < OPENING_PROGRESS) members = members.slice(0, SECTOR_PARAMS[theme].packSize[1]);
    if (!fits(members.length)) return 0;
    const elites = members.filter((m) => m.elite).length;
    for (const lane of ['no', 'any'] as const) {
      const cells = cellsOf(r, lane);
      const seed = pickSeed(cells, innerCell, members.length, elites);
      if (!seed) continue;
      const n = put(id, cells, members, seed);
      if (n > 0) return n;
    }
    return 0;
  };

  // 1. the elite or boss room before the exit
  const eliteRoom = room(roles.elite);
  {
    const c = rectCenter(eliteRoom);
    const cells = cellsOf(eliteRoom, 'any');
    let members: Member[];
    if (theme === 'foundry') {
      const front = roleSpecies(eco, 'front');
      members = [{ role: 'elite', species: eco.boss, elite: true }];
      for (let k = rng.int(BOSS_ESCORTS[0], BOSS_ESCORTS[1]); k > 0; k--)
        members.push({ role: 'front', species: rng.pick(front), elite: false });
    } else {
      members = [];
      for (let k = rng.int(ELITE_ROOM_LEADERS[0], ELITE_ROOM_LEADERS[1]); k > 0; k--)
        members.push({ role: 'elite', species: rng.pick(eco.elite), elite: true });
      const cycle: PackRole[] = ['front', 'ranged', 'front', 'runner', 'ranged', 'front', 'heavy', 'runner'];
      const escorts = rng.int(ELITE_ROOM_ESCORTS[0], ELITE_ROOM_ESCORTS[1]) + depthExtra;
      const bySpecies = new Map<PackRole, SpeciesSpec>();
      for (let k = 0; k < escorts; k++) {
        const role = cycle[k % cycle.length] as PackRole;
        if (!bySpecies.has(role)) bySpecies.set(role, rng.pick(roleSpecies(eco, role)));
        members.push({ role, species: bySpecies.get(role) as SpeciesSpec, elite: false });
      }
    }
    // every elite keeps at least 3 escorts close by; too little floor means another attempt.
    // Seed: the cell nearest the room centre with the elites and 3 escorts within ESCORT_RADIUS.
    const need = members.filter((m) => m.elite).length + 3;
    const near = [...cells].sort(
      (u, v) =>
        hexDistance(u[0], u[1], c.x, c.y) - hexDistance(v[0], v[1], c.x, c.y) || u[1] - v[1] || u[0] - v[0],
    );
    let seedCell = near.find(([x, y]) => roomy(cells, x, y, members.length, need - 3));
    if (!seedCell) {
      // a cramped room: shrink the escort to what fits, never below 3 per elite
      seedCell = near.find(([x, y]) => roomy(cells, x, y, need, need - 3));
      if (seedCell)
        members = members.slice(
          0,
          Math.max(need, around(cells, seedCell[0], seedCell[1], packRadius(members.length))),
        );
    }
    if (!seedCell || put(eliteRoom.id, cells, members, seedCell) === 0)
      throw new PlacementError(theme === 'foundry' ? 'boss room has no space' : 'elite room has no space');
  }

  // 2. anchor rooms: their spawn marks form one pack
  for (const r of rooms) {
    if (!r.template || r.id === roles.start) continue;
    const marks: [number, number, boolean][] = [];
    r.template.rows.forEach((row, ty) => {
      for (let tx = 0; tx < row.length; tx++) {
        const ch = row[tx];
        const x = r.x + tx;
        const y = r.y + ty;
        if ((ch === 'e' || ch === 'E') && ok(x, y)) marks.push([x, y, ch === 'E']);
      }
    });
    if (marks.length < 3) continue;
    const used = marks.slice(0, ANCHOR_MAX_MARKS);
    if (!fits(used.length)) continue;
    const mx = used.reduce((s, m) => s + m[0], 0) / used.length;
    const my = used.reduce((s, m) => s + m[1], 0) / used.length;
    const seed = [...used].sort(
      (u, v) => (u[0] - mx) ** 2 + (u[1] - my) ** 2 - ((v[0] - mx) ** 2 + (v[1] - my) ** 2),
    )[0] as [number, number, boolean];
    // one elite at most, on the seed, and only with 3 marks within ESCORT_RADIUS; other E marks are heavies
    const close = used.filter(
      ([x, y]) => (x !== seed[0] || y !== seed[1]) && hexDistance(x, y, seed[0], seed[1]) <= ESCORT_RADIUS,
    );
    let elitesLeft = close.length >= 3 ? 1 : 0;
    const front = rng.pick(roleSpecies(eco, 'front'));
    const ranged = rng.pick(roleSpecies(eco, 'ranged'));
    const members: Member[] = used.map(([, , e], k) => {
      if (e && elitesLeft > 0) {
        elitesLeft--;
        return { role: 'elite', species: rng.pick(eco.elite), elite: true };
      }
      if (e) return { role: 'heavy', species: rng.pick(eco.heavy), elite: false };
      return k % 2 === 0
        ? { role: 'front', species: front, elite: false }
        : { role: 'ranged', species: ranged, elite: false };
    });
    put(
      r.id,
      used.map(([x, y]) => [x, y] as [number, number]),
      members,
      [seed[0], seed[1]],
      Number.POSITIVE_INFINITY, // authored marks stay where the template puts them
    );
  }

  // 3. one pack on every room of the route from start to exit
  let roomPacks = 0;
  const eliteCadence = eliteEvery(step);
  const roomTemplate = (): TemplateId => {
    roomPacks++;
    if (roomPacks % eliteCadence === 0) return 'elite_guard';
    return rng.weighted(ROOM_TEMPLATE_WEIGHTS, (w) => w.weight + w.perStep * step).id;
  };
  const route = routeRooms(rooms.length, links, roles.start, roles.exit);
  for (const id of route) {
    if (id === roles.start || id === roles.exit || id === roles.elite) continue;
    if ((packsIn.get(id) ?? 0) > 0) continue;
    packInRoom(id, roomTemplate());
  }

  // 4. corridor blockers past the first stretch of the route
  const corridors = b.rooms
    .filter((r) => r.kind === 'corridor')
    .map((r) => {
      const cells = cellsOf(r, 'only');
      const prog = cells.length > 0 ? Math.min(...cells.map(([x, y]) => progressAt(x, y))) : 0;
      return { r, cells, prog };
    })
    .filter((c) => c.cells.length >= CORRIDOR_MIN_CELLS && c.prog >= CORRIDOR_MIN_PROGRESS)
    .sort((a, c) => c.cells.length - a.cells.length || a.r.id - c.r.id);
  const wantCorridors = Math.min(CORRIDOR_MAX, CORRIDOR_BASE + Math.floor(step / CORRIDOR_PER_STEPS));
  let corridorPacks = 0;
  for (const c of corridors) {
    if (corridorPacks >= wantCorridors) break;
    const cells = cellsOf(c.r, 'only');
    const members = compose('firing_line', depthExtra + progressBand(c.prog).extra);
    if (!fits(members.length)) continue;
    const seed = pickSeed(cells, () => true, members.length, 0);
    if (!seed) continue;
    if (put(c.r.id, cells, members, seed) > 0) corridorPacks++;
  }

  // 5. dead ends: ambush or a heavy post guarding the side room
  const degree = new Map<number, number>();
  for (const [a, c] of links) {
    degree.set(a, (degree.get(a) ?? 0) + 1);
    degree.set(c, (degree.get(c) ?? 0) + 1);
  }
  for (const r of rooms) {
    if (r.id === roles.start || r.id === roles.exit || r.id === roles.elite) continue;
    if ((degree.get(r.id) ?? 0) !== 1 || (packsIn.get(r.id) ?? 0) >= slotsOf(r)) continue;
    packInRoom(r.id, rng.chance(DEAD_END_AMBUSH) ? 'ambush' : 'heavy_post');
  }

  // 6. exit watch: a firing line in the exit room, clear of the exit point
  {
    const cells = cellsOf(exitRoom, 'no').filter(([x, y]) => wdist(x, y, exitW) >= EXIT_WATCH.clear);
    const size = rng.int(EXIT_WATCH.size[0], EXIT_WATCH.size[1]);
    const members = compose('firing_line', 0).slice(0, size);
    const seed = pickSeed(cells, innerCell, members.length, 0);
    if (seed) {
      if (members.length >= EXIT_WATCH.size[0] && fits(members.length))
        put(exitRoom.id, cells, members, seed);
    }
  }

  // 7. room packs by weight until the target
  const full = new Set<number>();
  let guard = 0;
  while (b.spawns.length < target && guard++ < 400) {
    const open = rooms.filter(
      (r) =>
        r.id !== roles.start &&
        r.id !== roles.exit &&
        r.id !== roles.elite &&
        !full.has(r.id) &&
        (packsIn.get(r.id) ?? 0) < slotsOf(r),
    );
    if (open.length === 0) break;
    const r = rng.weighted(open, (o) => o.w * o.h * roomWeight(o));
    if (packInRoom(r.id, roomTemplate()) === 0) full.add(r.id);
  }
  if (b.spawns.length > MAX_SPAWNS) b.spawns.length = MAX_SPAWNS;

  function slotsOf(r: PlaceRoom) {
    return Math.max(r.template ? 0 : 1, roomSlots(r.w * r.h) - (r.template ? 1 : 0));
  }
  function roomProgress(r: PlaceRoom) {
    const c = rectCenter(r);
    return (reach[b.idx(c.x, c.y)] as number) >= 0 ? progressAt(c.x, c.y) : 0.5;
  }
  function roomWeight(r: PlaceRoom) {
    return progressBand(roomProgress(r)).weight;
  }
}

// ---------------------------------------------------------------- geometry helpers

function inRect(r: Rect, x: number, y: number) {
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}

/** True when the straight line between two world points crosses only floor cells. */
export function lineOfSight(
  b: { w: number; h: number; tiles: ArrayLike<number> },
  a: { x: number; z: number },
  c: { x: number; z: number },
): boolean {
  const d = Math.hypot(c.x - a.x, c.z - a.z);
  const steps = Math.max(1, Math.ceil(d / 0.3));
  const out = { col: 0, row: 0 };
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    worldToHex(a.x + (c.x - a.x) * t, a.z + (c.z - a.z) * t, out);
    if (out.col < 0 || out.row < 0 || out.col >= b.w || out.row >= b.h) return false;
    if (b.tiles[out.row * b.w + out.col] !== Tile.FLOOR) return false;
  }
  return true;
}

/** Room ids on the shortest room-graph path from `from` to `to` (both included). */
export function routeRooms(
  count: number,
  links: readonly (readonly [number, number])[],
  from: number,
  to: number,
): number[] {
  const adj: number[][] = Array.from({ length: count }, () => []);
  for (const [a, c] of links) {
    adj[a]?.push(c);
    adj[c]?.push(a);
  }
  const parent = new Array<number>(count).fill(-2);
  parent[from] = -1;
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i] as number;
    for (const nb of adj[c] ?? []) {
      if (parent[nb] !== -2) continue;
      parent[nb] = c;
      queue.push(nb);
    }
  }
  if (parent[to] === -2) return [];
  const path: number[] = [];
  for (let c = to; c !== -1; c = parent[c] as number) path.push(c);
  return path.reverse();
}
