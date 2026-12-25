/**
 * Enemy placement by rule (spec: `openspec/changes/archive/2026-12-23-enemy-placement`).
 *
 * Runs after layout, decoration and lights, on the sector's own `spawns` RNG stream only, so
 * nothing else in the level changes with it. Sites are filled in a fixed order (elite or boss
 * room, anchors, the route to the exit, corridor blockers, dead ends, the exit watch, then room
 * packs by weight); every pack is built from a role template and its species come from the
 * sector's tileset roster (`enemies/ecology.ts`). All numbers live in `placementTuning.ts`.
 */

import { hexToWorld } from '../core';
import { type SpeciesSpec, sectorEcology } from '../enemies';
import { type Rect, rectCenter } from './builder';
import { C_ESCORT_RADIUS, C_HEX_ROW, C_HEX_W, TILE_FLOOR, TILE_WALL } from './placement/constants';
import {
  fastHexDist,
  HEX_DISKS,
  stampCells,
  stampedAroundAtLeast,
  stampedAroundCount,
} from './placement/grid';
import {
  densityRange,
  densityStep,
  packRadius,
  progressBand,
  roleSpecies,
  roomSlots,
  roomTemplateAt,
} from './placement/packs';
import { createPackWriter, type Member } from './placement/packWriter';
import { computeBannedCells, fastReach, routeRooms } from './placement/reach';
import { PlacementError, type PlacementInput, type PlaceRoom } from './placement/types';
import type { PackRole, TemplateId } from './placementTuning';
import * as PT from './placementTuning';
import { MAX_SPAWNS, SECTOR_PARAMS } from './tuning';

export interface PackedCells {
  readonly stamp: Int32Array;
  readonly w: number;
  readonly h: number;
  readonly x: Int16Array;
  readonly y: Int16Array;
}

export function stampedAroundPacked(
  g: PackedCells,
  count: number,
  x: number,
  y: number,
  radius: number,
  sid: number,
  minCount: number,
): boolean {
  if (minCount <= 0) return true;
  const table = HEX_DISKS[radius];
  if (!table) {
    let k = 0;
    for (let i = 0; i < count; i++) {
      if (fastHexDist(g.x[i] as number, g.y[i] as number, x, y) <= radius && ++k >= minCount) return true;
    }
    return false;
  }
  const offsets = table[y & 1] as Int8Array;
  let k = 0;
  for (let i = 0; i < offsets.length; i += 2) {
    const nx = x + (offsets[i] as number),
      ny = y + (offsets[i + 1] as number);
    if (nx >= 0 && ny >= 0 && nx < g.w && ny < g.h && g.stamp[ny * g.w + nx] === sid && ++k >= minCount)
      return true;
  }
  return false;
}

export function materializeNearCells(
  g: PackedCells,
  count: number,
  sx: number,
  sy: number,
  radius: number,
): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < count; k++) {
    const x = g.x[k] as number,
      y = g.y[k] as number;
    if (Math.abs(x - sx) <= radius && Math.abs(y - sy) <= radius) out.push([x, y]);
  }
  return out;
}

// ---------------------------------------------------------------- main

export function placeEnemies(input: PlacementInput): void {
  const { b, rooms, links, roles, theme, depth, rng } = input;
  const { w, h, tiles, occupied, solid, lane: laneArr, roomOf } = b;
  const n = w * h;

  const eco = input.ecology ?? sectorEcology(theme, input.seed, depth);
  const step = densityStep(theme);
  const depthExtra = Math.min(PT.DEPTH_EXTRA_MAX, Math.floor(step / PT.DEPTH_EXTRA_EVERY));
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
  const cellsX = new Int16Array(n);
  const cellsY = new Int16Array(n);
  const packed: PackedCells = { stamp: cellStamp, w, h, x: cellsX, y: cellsY };
  const freeBuf = new Int32Array(n);
  const innerBuf = new Int32Array(n);
  let stampId = 0;

  const packsIn = new Int32Array(rooms.length);
  const writer = createPackWriter({ b, eco, rng, step, reach, taken, halo, seedBlocked, packsIn });
  const { put, compose } = writer;
  const [lo, hi] = densityRange(theme);
  const target = rng.int(lo, hi);

  const ok = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = y * w + x;
    if (tiles[i] !== TILE_FLOOR || occupied[i] || solid[i]) return false;
    if (reach[i] === -1 || taken[i] || banned[i]) return false;
    const hVal = halo[i] as number;
    return hVal === 0 || hVal === writer.nextTag;
  };

  const collectCells = (r: Rect, lane: 'no' | 'only' | 'any'): number => {
    let count = 0;
    const x0 = Math.max(0, r.x),
      y0 = Math.max(0, r.y),
      x1 = Math.min(w, r.x + r.w),
      y1 = Math.min(h, r.y + r.h);
    const packPlus1 = writer.nextTag;
    for (let y = y0; y < y1; y++) {
      const rowOff = y * w;
      for (let x = x0; x < x1; x++) {
        const i = rowOff + x;
        if (tiles[i] !== TILE_FLOOR || occupied[i] || solid[i] || reach[i] === -1 || taken[i] || banned[i])
          continue;
        const hVal = halo[i] as number;
        if (hVal !== 0 && hVal !== packPlus1) continue;
        if ((lane === 'no' && laneArr[i]) || (lane === 'only' && (roomOf[i] as number) >= 0)) continue;
        cellsX[count] = x;
        cellsY[count] = y;
        count++;
      }
    }
    return count;
  };
  const cellsOf = (r: Rect, lane: 'no' | 'only' | 'any'): [number, number][] => {
    const count = collectCells(r, lane);
    return Array.from({ length: count }, (_, k) => [cellsX[k] as number, cellsY[k] as number]);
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

  const pickSeedPacked = (cellCount: number, checkInner: boolean, size: number, elites: number): number => {
    if (cellCount === 0) return -1;
    const sid = ++stampId;
    for (let k = 0; k < cellCount; k++) cellStamp[(cellsY[k] as number) * w + (cellsX[k] as number)] = sid;
    const pRad = packRadius(size);
    const needEscorts = elites > 0 ? elites + 3 : 0;
    let freeLen = 0,
      innerLen = 0;
    for (let k = 0; k < cellCount; k++) {
      const x = cellsX[k] as number,
        y = cellsY[k] as number,
        i = y * w + x;
      if (seedBlocked[i]) continue;
      if (!stampedAroundPacked(packed, cellCount, x, y, pRad, sid, size)) continue;
      if (needEscorts > 0 && !stampedAroundPacked(packed, cellCount, x, y, C_ESCORT_RADIUS, sid, needEscorts))
        continue;
      freeBuf[freeLen++] = k;
      if (
        checkInner &&
        laneArr[i] === 0 &&
        (y <= 0 || tiles[i - w] !== TILE_WALL) &&
        (x + 1 >= w || tiles[i + 1] !== TILE_WALL) &&
        (y + 1 >= h || tiles[i + w] !== TILE_WALL) &&
        (x <= 0 || tiles[i - 1] !== TILE_WALL)
      )
        innerBuf[innerLen++] = k;
    }
    const useInner = checkInner && innerLen > 0;
    const poolLen = useInner ? innerLen : freeLen;
    return poolLen > 0 ? ((useInner ? innerBuf : freeBuf)[rng.int(0, poolLen - 1)] as number) : -1;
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

  const putPicked = (roomId: number, count: number, picked: number, members: Member[]): number => {
    const sx = cellsX[picked] as number;
    const sy = cellsY[picked] as number;
    return put(roomId, materializeNearCells(packed, count, sx, sy, packRadius(members.length)), members, [
      sx,
      sy,
    ]);
  };

  /** Off-lane cells first; rooms that corridors run through fall back to lane cells. */
  const packInRoom = (id: number, t: TemplateId) => {
    const r = room(id);
    const prog = roomProg[id] as number;
    let members = compose(t, depthExtra + progressBand(prog).extra);
    // calm opening (growing-sectors): below progress 0.25 no pack exceeds the theme's base pack maximum
    if (prog < PT.OPENING_PROGRESS) members = members.slice(0, openingPackMax);
    if (!fits(members.length)) return 0;
    let elites = 0;
    for (let i = 0; i < members.length; i++) if ((members[i] as Member).elite) elites++;
    for (const lane of ['no', 'any'] as const) {
      const count = collectCells(r, lane);
      const picked = pickSeedPacked(count, true, members.length, elites);
      if (picked < 0) continue;
      const placed = putPicked(id, count, picked, members);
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
      for (let k = rng.int(PT.BOSS_ESCORTS[0], PT.BOSS_ESCORTS[1]); k > 0; k--)
        members.push({ role: 'front', species: rng.pick(front), elite: false });
    } else {
      members = [];
      for (let k = rng.int(PT.ELITE_ROOM_LEADERS[0], PT.ELITE_ROOM_LEADERS[1]); k > 0; k--)
        members.push({ role: 'elite', species: rng.pick(eco.elite), elite: true });
      const cycle: PackRole[] = ['front', 'ranged', 'front', 'runner', 'ranged', 'front', 'heavy', 'runner'];
      const escorts = rng.int(PT.ELITE_ROOM_ESCORTS[0], PT.ELITE_ROOM_ESCORTS[1]) + depthExtra;
      const bySpecies = new Map<PackRole, SpeciesSpec>();
      for (let k = 0; k < escorts; k++) {
        const role = cycle[k % cycle.length] as PackRole;
        if (!bySpecies.has(role)) bySpecies.set(role, rng.pick(roleSpecies(eco, role)));
        members.push({ role, species: bySpecies.get(role) as SpeciesSpec, elite: false });
      }
    }
    // Seed: the cell nearest the room centre with the elites and 3 escorts within ESCORT_RADIUS.
    const leaders = members.filter((m) => m.elite).length;
    const need = leaders + (theme === 'foundry' ? PT.BOSS_ESCORTS[0] : PT.ELITE_ROOM_ESCORTS[0]);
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
    const used = marks.slice(0, PT.ANCHOR_MAX_MARKS);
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
  const afford = Math.max(1, Math.floor((spawnLimit - b.spawns.length) / PT.ROUTE_PACK_BUDGET));
  const guards = PT.AREA_TOP_UP[theme] ? unguarded.length : Math.min(unguarded.length, afford);
  for (let k = 0; k < guards; k++) {
    packInRoom(unguarded[Math.floor((k * unguarded.length) / guards)] as number, roomTemplate());
  }

  // 4. corridor blockers past the first stretch of the route
  const corridors: { r: (typeof b.rooms)[number]; count: number; prog: number }[] = [];
  for (const r of b.rooms) {
    if (r.kind !== 'corridor') continue;
    const count = collectCells(r, 'only');
    if (count < PT.CORRIDOR_MIN_CELLS) continue;
    let prog = Number.POSITIVE_INFINITY;
    for (let k = 0; k < count; k++) {
      const p = progressAt(cellsX[k] as number, cellsY[k] as number);
      if (p < prog) prog = p;
    }
    if (prog >= PT.CORRIDOR_MIN_PROGRESS) corridors.push({ r, count, prog });
  }
  corridors.sort((a, c) => c.count - a.count || a.r.id - c.r.id);
  const wantCorridors = Math.min(
    PT.CORRIDOR_MAX,
    PT.CORRIDOR_BASE + Math.floor(step / PT.CORRIDOR_PER_STEPS),
  );
  let corridorPacks = 0;
  for (const c of corridors) {
    if (corridorPacks >= wantCorridors) break;
    const count = collectCells(c.r, 'only');
    const members = compose('firing_line', depthExtra + progressBand(c.prog).extra);
    if (!fits(members.length)) continue;
    const picked = pickSeedPacked(count, false, members.length, 0);
    if (picked >= 0 && putPicked(c.r.id, count, picked, members) > 0) corridorPacks++;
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
    packInRoom(r.id, rng.chance(PT.DEAD_END_AMBUSH) ? 'ambush' : 'heavy_post');
  }

  // 6. exit watch: a firing line in the exit room, clear of the exit point
  {
    const rawCount = collectCells(exitRoom, 'no');
    let count = 0;
    for (let k = 0; k < rawCount; k++) {
      const x = cellsX[k] as number,
        y = cellsY[k] as number;
      if (wdist(x, y, exitW) >= PT.EXIT_WATCH.clear) {
        cellsX[count] = x;
        cellsY[count] = y;
        count++;
      }
    }
    const size = rng.int(PT.EXIT_WATCH.size[0], PT.EXIT_WATCH.size[1]);
    const members = compose('firing_line', 0).slice(0, size);
    const picked = pickSeedPacked(count, true, members.length, 0);
    if (picked >= 0 && members.length >= PT.EXIT_WATCH.size[0] && fits(members.length))
      putPicked(exitRoom.id, count, picked, members);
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
