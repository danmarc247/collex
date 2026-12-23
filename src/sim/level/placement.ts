/**
 * Enemy placement by rule (spec: `openspec/changes/enemy-placement`).
 *
 * Runs after layout, decoration and lights, on the sector's own `spawns` RNG stream only, so
 * nothing else in the level changes with it. Sites are filled in a fixed order (elite or boss
 * room, anchors, the route to the exit, corridor blockers, dead ends, the exit watch, then room
 * packs by weight); every pack is built from a role template and its species come from the
 * sector's tileset roster (`enemies/ecology.ts`). All numbers live in `placementTuning.ts`.
 */

import type { SpeciesSpec } from '../enemies/ecology';
import { sectorEcology } from '../enemies/tilesets';
import { hexToWorld } from '../hex';
import { type Rect, r2, rectCenter } from './builder';
import { C_ESCORT_RADIUS, C_HEX_ROW, C_HEX_W, TILE_FLOOR, TILE_WALL } from './placement/constants';
import {
  blockWorldSeed,
  fastHexDist,
  stampCells,
  stampedAroundAtLeast,
  stampedAroundCount,
  stampHalo,
} from './placement/grid';
import {
  densityRange,
  densityStep,
  packRadius,
  progressBand,
  roleSpecies,
  roomSlots,
  roomTemplateAt,
  swarmCap,
} from './placement/packs';
import { computeBannedCells, fastReach, routeRooms } from './placement/reach';
import { PlacementError, type PlacementInput, type PlaceRoom } from './placement/types';
import {
  ANCHOR_MAX_MARKS,
  AREA_TOP_UP,
  BOSS_ESCORTS,
  CORRIDOR_BASE,
  CORRIDOR_MAX,
  CORRIDOR_MIN_CELLS,
  CORRIDOR_MIN_PROGRESS,
  CORRIDOR_PER_STEPS,
  DEAD_END_AMBUSH,
  DEPTH_EXTRA_EVERY,
  DEPTH_EXTRA_MAX,
  ELITE_ROOM_ESCORTS,
  ELITE_ROOM_LEADERS,
  EXIT_WATCH,
  OPENING_PROGRESS,
  type PackRole,
  ROUTE_PACK_BUDGET,
  TEMPLATES,
  type TemplateId,
} from './placementTuning';
import { MAX_SPAWNS, SECTOR_PARAMS } from './tuning';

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
  const w = b.w;
  const h = b.h;
  const n = w * h;
  const tiles = b.tiles;
  const occupied = b.occupied;
  const solid = b.solid;
  const laneArr = b.lane;
  const roomOf = b.roomOf;

  const eco = input.ecology ?? sectorEcology(theme, input.seed, depth);
  const step = densityStep(theme, depth);
  const depthExtra = Math.min(DEPTH_EXTRA_MAX, Math.floor(step / DEPTH_EXTRA_EVERY));
  const startRoom = rooms[roles.start] as PlaceRoom;
  const exitRoom = rooms[roles.exit] as PlaceRoom;
  const sc = rectCenter(startRoom);
  const ec = rectCenter(exitRoom);

  const reach = input.precomputed?.reach ?? fastReach(b, sc.x, sc.y);
  const banned = input.precomputed?.banned ?? computeBannedCells(b, startRoom, sc);
  if (input.precomputed) {
    input.precomputed.reach = reach;
    input.precomputed.banned = banned;
  }

  const exitReach = Math.max(1, reach[ec.y * w + ec.x] ?? 1);
  const progressAt = (x: number, y: number) => Math.max(0, reach[y * w + x] as number) / exitReach;
  const exitW = hexToWorld(ec.x, ec.y);
  const wdist = (x: number, y: number, p: { x: number; z: number }) => {
    const wx = (x + (y & 1) * 0.5 + 0.5) * C_HEX_W;
    const wz = (y + 0.5) * C_HEX_ROW;
    return Math.hypot(wx - p.x, wz - p.z);
  };

  const taken = new Uint8Array(n);
  /** Pack id + 1 of the pack whose halo covers a cell (0 = none). */
  const halo = new Int32Array(n);
  const seedBlocked = new Uint8Array(n);
  const cellStamp = new Int32Array(n);
  let stampId = 0;

  const packsIn = new Int32Array(rooms.length);
  let pack = 0;
  const [lo, hi] = densityRange(theme, depth);
  const target = rng.int(lo, hi);

  const ok = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = y * w + x;
    if (tiles[i] !== TILE_FLOOR || occupied[i] || solid[i]) return false;
    if (reach[i] === -1 || taken[i] || banned[i]) return false;
    const hVal = halo[i] as number;
    return hVal === 0 || hVal === pack + 1;
  };

  const cellsOf = (r: Rect, lane: 'no' | 'only' | 'any') => {
    const out: [number, number][] = [];
    const x0 = Math.max(0, r.x);
    const y0 = Math.max(0, r.y);
    const x1 = Math.min(w, r.x + r.w);
    const y1 = Math.min(h, r.y + r.h);
    const packPlus1 = pack + 1;
    for (let y = y0; y < y1; y++) {
      const rowOff = y * w;
      for (let x = x0; x < x1; x++) {
        const i = rowOff + x;
        if (tiles[i] !== TILE_FLOOR || occupied[i] || solid[i]) continue;
        if (reach[i] === -1 || taken[i] || banned[i]) continue;
        const hVal = halo[i] as number;
        if (hVal !== 0 && hVal !== packPlus1) continue;
        if (lane === 'no' && laneArr[i]) continue;
        if (lane === 'only' && (roomOf[i] as number) >= 0) continue;
        out.push([x, y]);
      }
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
    const local = Number.isFinite(radius)
      ? cells.filter(([x, y]) => fastHexDist(x, y, cx, cy) <= radius)
      : [...cells];
    if (members.length === 0 || local.length < members.length) return 0;
    const near = local
      .sort(
        (u, v) =>
          fastHexDist(u[0], u[1], cx, cy) - fastHexDist(v[0], v[1], cx, cy) || u[1] - v[1] || u[0] - v[0],
      )
      .slice(0, members.length);
    const ordered = [...members].sort((a, c) => (a.elite === c.elite ? 0 : a.elite ? -1 : 1));
    const slots: [number, number][] = [];
    // elites take the cells closest to the seed; the rest go by walk distance from the start
    let elites = 0;
    for (let i = 0; i < ordered.length; i++) if ((ordered[i] as Member).elite) elites++;
    const head = near.slice(0, elites);
    const tail = near
      .slice(elites)
      .sort((u, v) => (reach[u[1] * w + u[0]] as number) - (reach[v[1] * w + v[0]] as number));
    slots.push(...head, ...tail);
    const rest = ordered
      .slice(elites)
      .map((m, k) => ({ m, k }))
      .sort((a, c) => ROLE_ORDER[a.m.role] - ROLE_ORDER[c.m.role] || a.k - c.k)
      .map((e) => e.m);
    const final = [...ordered.slice(0, elites), ...rest];
    const tag = pack + 1;
    for (let j = 0; j < final.length; j++) {
      const m = final[j] as Member;
      const [x, y] = slots[j] as [number, number];
      taken[y * w + x] = 1;
      b.spawns.push({
        kind: m.species.baseKind,
        species: m.species.id,
        x: r2(x + 0.5 + rng.range(-0.2, 0.2)),
        z: r2(y + 0.5 + rng.range(-0.2, 0.2)),
        pack,
        room: roomId,
        elite: m.elite,
      });
      stampHalo(halo, w, h, x, y, tag);
    }
    const sw = hexToWorld(cx, cy);
    blockWorldSeed(seedBlocked, w, h, cx, cy, sw.x, sw.z);
    if (roomId >= 0 && roomId < packsIn.length) packsIn[roomId] = (packsIn[roomId] as number) + 1;
    pack++;
    return final.length;
  };

  /** Members of a template, with extra members on its first non-elite role. */
  const compose = (id: TemplateId, extra: number): Member[] => {
    const out: Member[] = [];
    const tmpl = TEMPLATES[id];
    const first = tmpl.findIndex(([role]) => role !== 'elite');
    for (let k = 0; k < tmpl.length; k++) {
      const [role, min, max] = tmpl[k] as readonly [PackRole, number, number];
      const pool = roleSpecies(eco, role);
      if (pool.length === 0) continue;
      const species = rng.pick(pool);
      let count: number;
      if (role === 'swarm') count = Math.min(swarmCap(step), rng.int(species.packMin, species.packMax));
      else count = rng.int(min, max) + (k === first ? extra : 0);
      for (let j = 0; j < count; j++) out.push({ role, species, elite: role === 'elite' });
    }
    return out;
  };

  const room = (id: number) => rooms[id] as PlaceRoom;
  const spawnLimit = Math.min(target, MAX_SPAWNS);
  const fits = (size: number) => b.spawns.length + size <= spawnLimit;

  const roomyStamped = (
    cells: [number, number][],
    x: number,
    y: number,
    size: number,
    elites: number,
    sid: number,
  ) =>
    stampedAroundAtLeast(cellStamp, w, h, cells, x, y, packRadius(size), sid, size) &&
    (elites === 0 || stampedAroundAtLeast(cellStamp, w, h, cells, x, y, C_ESCORT_RADIUS, sid, elites + 3));

  const pickSeed = (
    cells: [number, number][],
    checkInner: boolean,
    size: number,
    elites: number,
  ): [number, number] | null => {
    if (cells.length === 0) return null;
    const sid = ++stampId;
    stampCells(cellStamp, w, cells, sid);
    const pRad = packRadius(size);
    const needEscorts = elites > 0 ? elites + 3 : 0;
    const free: [number, number][] = [];
    const inner: [number, number][] = [];
    for (let k = 0; k < cells.length; k++) {
      const cell = cells[k] as [number, number];
      const x = cell[0];
      const y = cell[1];
      const i = y * w + x;
      if (seedBlocked[i]) continue;
      if (!stampedAroundAtLeast(cellStamp, w, h, cells, x, y, pRad, sid, size)) continue;
      if (
        needEscorts > 0 &&
        !stampedAroundAtLeast(cellStamp, w, h, cells, x, y, C_ESCORT_RADIUS, sid, needEscorts)
      )
        continue;
      free.push(cell);
      if (
        checkInner &&
        laneArr[i] === 0 &&
        (y <= 0 || tiles[i - w] !== TILE_WALL) &&
        (x + 1 >= w || tiles[i + 1] !== TILE_WALL) &&
        (y + 1 >= h || tiles[i + w] !== TILE_WALL) &&
        (x <= 0 || tiles[i - 1] !== TILE_WALL)
      ) {
        inner.push(cell);
      }
    }
    const pool = checkInner && inner.length > 0 ? inner : free;
    return pool.length > 0 ? rng.pick(pool) : null;
  };

  // Precompute room progress, weights, and slot capacities once for all generated rooms.
  const roomProg = new Float64Array(rooms.length);
  const roomWt = new Float64Array(rooms.length);
  const roomMaxSlots = new Int32Array(rooms.length);
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i] as PlaceRoom;
    const c = rectCenter(r);
    const rv = reach[c.y * w + c.x] as number;
    const prog = rv >= 0 ? rv / exitReach : 0.5;
    roomProg[i] = prog;
    const band = progressBand(prog);
    roomWt[i] = r.w * r.h * band.weight;
    roomMaxSlots[i] = Math.max(r.template ? 0 : 1, roomSlots(r.w * r.h) - (r.template ? 1 : 0));
  }
  const openingPackMax = SECTOR_PARAMS[theme].packSize[1];

  /**
   * One templated pack in a generated or anchor room; returns members placed. Off-lane cells
   * first; rooms that corridors run through fall back to lane cells. An elite guard needs its
   * elite plus 3 free cells within ESCORT_RADIUS of the seed.
   */
  const packInRoom = (id: number, t: TemplateId) => {
    const r = room(id);
    const prog = roomProg[id] as number;
    let members = compose(t, depthExtra + progressBand(prog).extra);
    // calm opening (growing-sectors): below progress 0.25 no pack exceeds the theme's base pack maximum
    if (prog < OPENING_PROGRESS) members = members.slice(0, openingPackMax);
    if (!fits(members.length)) return 0;
    let elites = 0;
    for (let i = 0; i < members.length; i++) if ((members[i] as Member).elite) elites++;
    for (const lane of ['no', 'any'] as const) {
      const cells = cellsOf(r, lane);
      const seed = pickSeed(cells, true, members.length, elites);
      if (!seed) continue;
      const placed = put(id, cells, members, seed);
      if (placed > 0) return placed;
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
    // Seed: the cell nearest the room centre with the elites and 3 escorts within ESCORT_RADIUS.
    const leaders = members.filter((m) => m.elite).length;
    const need = leaders + (theme === 'foundry' ? BOSS_ESCORTS[0] : ELITE_ROOM_ESCORTS[0]);
    const near = [...cells].sort(
      (u, v) =>
        fastHexDist(u[0], u[1], c.x, c.y) - fastHexDist(v[0], v[1], c.x, c.y) || u[1] - v[1] || u[0] - v[0],
    );
    const sid = ++stampId;
    stampCells(cellStamp, w, cells, sid);
    let seedCell = near.find(([x, y]) => roomyStamped(cells, x, y, members.length, leaders, sid));
    if (!seedCell) {
      // a cramped room: shrink the escort to what fits, never below the room minimum
      seedCell = near.find(([x, y]) => roomyStamped(cells, x, y, need, leaders, sid));
      if (seedCell)
        members = members.slice(
          0,
          Math.max(
            need,
            stampedAroundCount(
              cellStamp,
              w,
              h,
              cells,
              seedCell[0],
              seedCell[1],
              packRadius(members.length),
              sid,
            ),
          ),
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
      ([x, y]) => (x !== seed[0] || y !== seed[1]) && fastHexDist(x, y, seed[0], seed[1]) <= C_ESCORT_RADIUS,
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
  const roomTemplate = () => roomTemplateAt(++roomPacks, step, rng);
  const route = routeRooms(rooms.length, links, roles.start, roles.exit);
  const unguarded = route.filter(
    (id) => id !== roles.start && id !== roles.exit && id !== roles.elite && (packsIn[id] ?? 0) === 0,
  );
  // a campaign total can be too small for a very long route: spread its packs instead of leaving the end empty
  const afford = Math.max(1, Math.floor((spawnLimit - b.spawns.length) / ROUTE_PACK_BUDGET));
  const guards = AREA_TOP_UP[theme] ? unguarded.length : Math.min(unguarded.length, afford);
  for (let k = 0; k < guards; k++) {
    packInRoom(unguarded[Math.floor((k * unguarded.length) / guards)] as number, roomTemplate());
  }

  // 4. corridor blockers past the first stretch of the route
  const corridors = b.rooms
    .filter((r) => r.kind === 'corridor')
    .map((r) => {
      const cells = cellsOf(r, 'only');
      let prog = 0;
      if (cells.length > 0) {
        prog = Number.POSITIVE_INFINITY;
        for (let i = 0; i < cells.length; i++) {
          const [cx, cy] = cells[i] as [number, number];
          const p = progressAt(cx, cy);
          if (p < prog) prog = p;
        }
      }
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
    const seed = pickSeed(cells, false, members.length, 0);
    if (!seed) continue;
    if (put(c.r.id, cells, members, seed) > 0) corridorPacks++;
  }

  // 5. dead ends: ambush or a heavy post guarding the side room
  const degree = new Int32Array(rooms.length);
  for (const [a, c] of links) {
    if (a >= 0 && a < degree.length) degree[a] = (degree[a] as number) + 1;
    if (c >= 0 && c < degree.length) degree[c] = (degree[c] as number) + 1;
  }
  for (const r of rooms) {
    if (r.id === roles.start || r.id === roles.exit || r.id === roles.elite) continue;
    if (degree[r.id] !== 1 || (packsIn[r.id] as number) >= (roomMaxSlots[r.id] as number)) continue;
    packInRoom(r.id, rng.chance(DEAD_END_AMBUSH) ? 'ambush' : 'heavy_post');
  }

  // 6. exit watch: a firing line in the exit room, clear of the exit point
  {
    const cells = cellsOf(exitRoom, 'no').filter(([x, y]) => wdist(x, y, exitW) >= EXIT_WATCH.clear);
    const size = rng.int(EXIT_WATCH.size[0], EXIT_WATCH.size[1]);
    const members = compose('firing_line', 0).slice(0, size);
    const seed = pickSeed(cells, true, members.length, 0);
    if (seed) {
      if (members.length >= EXIT_WATCH.size[0] && fits(members.length))
        put(exitRoom.id, cells, members, seed);
    }
  }

  // 7. room packs by weight until the target
  const full = new Uint8Array(rooms.length);
  const open: PlaceRoom[] = [];
  let guard = 0;
  while (b.spawns.length < target && guard++ < 400) {
    open.length = 0;
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i] as PlaceRoom;
      if (
        r.id !== roles.start &&
        r.id !== roles.exit &&
        r.id !== roles.elite &&
        !full[r.id] &&
        (packsIn[r.id] as number) < (roomMaxSlots[r.id] as number)
      ) {
        open.push(r);
      }
    }
    if (open.length === 0) break;
    const r = rng.weighted(open, (o) => roomWt[o.id] as number);
    if (packInRoom(r.id, roomTemplate()) === 0) full[r.id] = 1;
  }
  if (b.spawns.length > MAX_SPAWNS) b.spawns.length = MAX_SPAWNS;
}

export {
  blockWorldSeed,
  fastHexDist,
  HEX_DISKS,
  stampCells,
  stampedAroundAtLeast,
  stampedAroundCount,
  stampHalo,
} from './placement/grid';
export {
  densityRange,
  densityStep,
  eliteEvery,
  packRadius,
  progressBand,
  roleSpecies,
  roomSlots,
  roomTemplateAt,
  swarmCap,
} from './placement/packs';
export { computeBannedCells, fastReach, routeRooms } from './placement/reach';
export {
  PlacementError,
  type PlacementInput,
  type PlacementPrecomputed,
  type PlaceRoom,
} from './placement/types';
export { lineOfSight } from './spawnSafety';
