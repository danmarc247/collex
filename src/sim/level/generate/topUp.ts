import type { SpeciesSpec, TilesetEcology } from '../../enemies/ecology';
import { sectorEcology } from '../../enemies/tilesets';
import { hexToWorld, worldToHex } from '../../hex';
import type { Rng } from '../../rng';
import { type LevelBuilder, type Rect, r2, rectCenter } from '../builder';
import {
  blockWorldSeed,
  computeBannedCells,
  densityStep,
  fastReach,
  type PlacementPrecomputed,
  packRadius,
  progressBand,
  roleSpecies,
  roomSlots,
  roomTemplateAt,
  stampCells,
  stampedAroundAtLeast,
  stampHalo,
  swarmCap,
} from '../placement';
import { fastHexDist } from '../placement/grid';
import {
  AREA_TOP_UP,
  DEPTH_EXTRA_EVERY,
  DEPTH_EXTRA_MAX,
  OPENING_PROGRESS,
  type PackRole,
  TEMPLATES,
  type TemplateId,
} from '../placementTuning';
import { BUILD_136_DENSITY_PER_100, MAX_SPAWNS, SECTOR_PARAMS, type SectorTheme } from '../tuning';
import { C_ESCORT_RADIUS, C_PACK_SEED_GAP, TILE_FLOOR, TILE_WALL } from './grid';
import type { GenRoom, Roles } from './layout';

// ---------------------------------------------------------------- area-scaled spawn top-up

const TOP_UP_ROLE_ORDER: Record<PackRole, number> = {
  front: 0,
  heavy: 1,
  swarm: 2,
  runner: 3,
  ranged: 4,
  elite: 5,
};

/** Spawn target of a sector (growing-sectors): min(MAX_SPAWNS, ceil(floor cells / 100 x theme density)). */
export function areaSpawnTarget(theme: SectorTheme, floorCells: number): number {
  return Math.min(MAX_SPAWNS, Math.ceil((floorCells / 100) * BUILD_136_DENSITY_PER_100[theme]));
}

function blockGridSeed(seedBlocked: Uint8Array, w: number, h: number, gx: number, gz: number): void {
  const x0 = Math.max(0, Math.floor(gx - C_PACK_SEED_GAP));
  const y0 = Math.max(0, Math.floor(gz - C_PACK_SEED_GAP));
  const x1 = Math.min(w - 1, Math.ceil(gx + C_PACK_SEED_GAP));
  const y1 = Math.min(h - 1, Math.ceil(gz + C_PACK_SEED_GAP));
  for (let y = y0; y <= y1; y++) {
    const dz = gz - (y + 0.5);
    if (Math.abs(dz) >= C_PACK_SEED_GAP) continue;
    const rowOff = y * w;
    for (let x = x0; x <= x1; x++) {
      const i = rowOff + x;
      if (seedBlocked[i]) continue;
      if (Math.hypot(gx - (x + 0.5), dz) < C_PACK_SEED_GAP) seedBlocked[i] = 1;
    }
  }
}

/**
 * Keeps enemy density per 100 floor cells at or above the Build 136 baseline on larger sectors,
 * up to `MAX_SPAWNS`, following the same safety, spacing, role and species rules as `placeEnemies`.
 */
export function topUpAreaSpawns(
  b: LevelBuilder,
  rooms: readonly GenRoom[],
  roles: Roles,
  theme: SectorTheme,
  seed: number,
  depth: number,
  rng: Rng,
  precomputed?: PlacementPrecomputed,
  ecology?: TilesetEcology,
): void {
  if (!AREA_TOP_UP[theme]) return;
  const tiles = b.tiles;
  let floorCells = 0;
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === TILE_FLOOR) floorCells++;
  const target = areaSpawnTarget(theme, floorCells);
  if (b.spawns.length >= target) return;

  const w = b.w;
  const h = b.h;
  const n = w * h;
  const occupied = b.occupied;
  const solid = b.solid;
  const laneArr = b.lane;
  const eco = ecology ?? sectorEcology(theme, seed, depth);
  const step = densityStep(theme, depth);
  const depthExtra = Math.min(DEPTH_EXTRA_MAX, Math.floor(step / DEPTH_EXTRA_EVERY));
  const startRoom = rooms[roles.start] as GenRoom;
  const exitRoom = rooms[roles.exit] as GenRoom;
  const sc = rectCenter(startRoom);
  const ec = rectCenter(exitRoom);
  const reach = precomputed?.reach ?? fastReach(b, sc.x, sc.y);
  const banned = precomputed?.banned ?? computeBannedCells(b, startRoom, sc);
  const exitReach = Math.max(1, reach[ec.y * w + ec.x] ?? 1);

  const taken = new Uint8Array(n);
  const halo = new Int32Array(n);
  const seedBlocked = new Uint8Array(n);
  const cellStamp = new Int32Array(n);
  let stampId = 0;

  const packSums = new Map<number, { sx: number; sz: number; count: number; room: number }>();
  const packsIn = new Int32Array(rooms.length);
  let pack = 0;
  const hexOut = { col: 0, row: 0 };
  for (let idx = 0; idx < b.spawns.length; idx++) {
    const s = b.spawns[idx];
    if (!s) continue;
    if (s.pack >= pack) pack = s.pack + 1;
    // Spawns are stored at grid-cell centres (x + 0.5 + jitter, y + 0.5 + jitter).
    const col = Math.floor(s.x);
    const row = Math.floor(s.z);
    if (col >= 0 && row >= 0 && col < w && row < h) {
      taken[row * w + col] = 1;
      stampHalo(halo, w, h, col, row, s.pack + 1);
    }
    worldToHex(s.x, s.z, hexOut);
    if (hexOut.col >= 0 && hexOut.row >= 0 && hexOut.col < w && hexOut.row < h) {
      taken[hexOut.row * w + hexOut.col] = 1;
    }
    const ps = packSums.get(s.pack);
    if (ps) {
      ps.sx += s.x;
      ps.sz += s.z;
      ps.count++;
    } else {
      packSums.set(s.pack, { sx: s.x, sz: s.z, count: 1, room: s.room });
    }
  }
  const worldSeedOut = { x: 0, z: 0 };
  for (const ps of packSums.values()) {
    const gx = ps.sx / ps.count;
    const gz = ps.sz / ps.count;
    const fx = Math.floor(gx);
    const fz = Math.floor(gz);
    hexToWorld(fx, fz, worldSeedOut);
    blockWorldSeed(seedBlocked, w, h, fx, fz, worldSeedOut.x, worldSeedOut.z);
    blockGridSeed(seedBlocked, w, h, gx, gz);
    if (ps.room >= 0 && ps.room < packsIn.length) packsIn[ps.room] = (packsIn[ps.room] as number) + 1;
  }

  const cellsOf = (r: Rect, lane: 'no' | 'any') => {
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
        out.push([x, y]);
      }
    }
    return out;
  };
  const pickSeed = (cells: [number, number][], size: number, elites: number): [number, number] | null => {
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
        laneArr[i] === 0 &&
        (y <= 0 || tiles[i - w] !== TILE_WALL) &&
        (x + 1 >= w || tiles[i + 1] !== TILE_WALL) &&
        (y + 1 >= h || tiles[i + w] !== TILE_WALL) &&
        (x <= 0 || tiles[i - 1] !== TILE_WALL)
      ) {
        inner.push(cell);
      }
    }
    const pool = inner.length > 0 ? inner : free;
    return pool.length > 0 ? rng.pick(pool) : null;
  };

  interface Member {
    role: PackRole;
    species: SpeciesSpec;
    elite: boolean;
  }

  const put = (roomId: number, cells: [number, number][], members: Member[], seedCell: [number, number]) => {
    const [cx, cy] = seedCell;
    const radius = packRadius(members.length);
    const local = cells.filter(([x, y]) => fastHexDist(x, y, cx, cy) <= radius);
    if (members.length === 0 || local.length < members.length) return 0;
    const near = local
      .sort(
        (u, v) =>
          fastHexDist(u[0], u[1], cx, cy) - fastHexDist(v[0], v[1], cx, cy) || u[1] - v[1] || u[0] - v[0],
      )
      .slice(0, members.length);
    const ordered = [...members].sort((a, c) => (a.elite === c.elite ? 0 : a.elite ? -1 : 1));
    let elites = 0;
    for (let i = 0; i < ordered.length; i++) if ((ordered[i] as Member).elite) elites++;
    const head = near.slice(0, elites);
    const tail = near
      .slice(elites)
      .sort((u, v) => (reach[u[1] * w + u[0]] as number) - (reach[v[1] * w + v[0]] as number));
    const slots = [...head, ...tail];
    const rest = ordered
      .slice(elites)
      .map((m, k) => ({ m, k }))
      .sort((a, c) => TOP_UP_ROLE_ORDER[a.m.role] - TOP_UP_ROLE_ORDER[c.m.role] || a.k - c.k)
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
    hexToWorld(cx, cy, worldSeedOut);
    blockWorldSeed(seedBlocked, w, h, cx, cy, worldSeedOut.x, worldSeedOut.z);
    blockGridSeed(seedBlocked, w, h, cx + 0.5, cy + 0.5);
    if (roomId >= 0 && roomId < packsIn.length) packsIn[roomId] = (packsIn[roomId] as number) + 1;
    pack++;
    return final.length;
  };

  const compose = (id: TemplateId, extra: number, capSize?: number): Member[] => {
    const out: Member[] = [];
    const tmpl = TEMPLATES[id];
    const first = tmpl.findIndex(([role]) => role !== 'elite');
    for (let k = 0; k < tmpl.length; k++) {
      const [role, min, max] = tmpl[k] as readonly [PackRole, number, number];
      const pool = roleSpecies(eco, role);
      if (pool.length === 0) continue;
      const species = rng.pick(pool);
      let count: number;
      if (role === 'swarm') {
        const hi = Math.min(swarmCap(step), capSize ?? swarmCap(step));
        count =
          capSize !== undefined
            ? Math.max(1, Math.min(hi, capSize))
            : Math.min(hi, rng.int(species.packMin, species.packMax));
      } else {
        count = rng.int(min, max) + (k === first ? extra : 0);
      }
      for (let j = 0; j < count; j++) out.push({ role, species, elite: role === 'elite' });
    }
    return out;
  };

  const roomProg = new Float64Array(rooms.length);
  const roomWt = new Float64Array(rooms.length);
  const roomExtra = new Int32Array(rooms.length);
  const roomMaxSlots = new Int32Array(rooms.length);
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i] as GenRoom;
    const c = rectCenter(r);
    const rv = reach[c.y * w + c.x] as number;
    const prog = rv >= 0 ? rv / exitReach : 0.5;
    roomProg[i] = prog;
    const band = progressBand(prog);
    roomWt[i] = r.w * r.h * band.weight;
    roomExtra[i] = band.extra;
    roomMaxSlots[i] = Math.max(r.template ? 0 : 1, roomSlots(r.w * r.h) - (r.template ? 1 : 0));
  }

  const openingPackMax = SECTOR_PARAMS[theme].packSize[1];
  let extraPacks = 0;
  const full = new Uint8Array(rooms.length);
  const open: GenRoom[] = [];
  let guard = 0;

  while (b.spawns.length < target && guard++ < 600) {
    const remaining = MAX_SPAWNS - b.spawns.length;
    if (remaining <= 0) break;
    open.length = 0;
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i] as GenRoom;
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
    extraPacks++;
    const template: TemplateId = remaining < 10 ? 'swarm' : roomTemplateAt(extraPacks, step, rng);
    let members = compose(
      template,
      depthExtra + (roomExtra[r.id] as number),
      template === 'swarm' && remaining < 10 ? remaining : undefined,
    );
    if (b.spawns.length + members.length > MAX_SPAWNS) {
      members = compose('swarm', 0, Math.min(remaining, swarmCap(step)));
    }
    // calm opening (growing-sectors): below progress 0.25 no pack exceeds the theme's base pack maximum
    if ((roomProg[r.id] as number) < OPENING_PROGRESS) members = members.slice(0, openingPackMax);
    if (members.length === 0 || b.spawns.length + members.length > MAX_SPAWNS) {
      full[r.id] = 1;
      continue;
    }
    let elites = 0;
    for (let i = 0; i < members.length; i++) if ((members[i] as Member).elite) elites++;
    let placed = 0;
    for (const lane of ['no', 'any'] as const) {
      const cells = cellsOf(r, lane);
      const seedCell = pickSeed(cells, members.length, elites);
      if (!seedCell) continue;
      placed = put(r.id, cells, members, seedCell);
      if (placed > 0) break;
    }
    if (placed === 0) full[r.id] = 1;
  }
}
