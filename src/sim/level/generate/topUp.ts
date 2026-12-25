import type { SectorTheme } from '../../../shared/worldVocab';
import { hexToWorld, type Rng, worldToHex } from '../../core';
import { sectorEcology, type TilesetEcology } from '../../enemies';
import { type LevelBuilder, type Rect, rectCenter } from '../builder';
import {
  blockWorldSeed,
  computeBannedCells,
  densityStep,
  fastReach,
  materializeNearCells,
  type PackedCells,
  type PlacementPrecomputed,
  packRadius,
  progressBand,
  roomSlots,
  roomTemplateAt,
  stampedAroundPacked,
  stampHalo,
  swarmCap,
} from '../placement';
import { createPackWriter, type Member } from '../placement/packWriter';
import {
  AREA_TOP_UP,
  DEPTH_EXTRA_EVERY,
  DEPTH_EXTRA_MAX,
  OPENING_PROGRESS,
  type TemplateId,
} from '../placementTuning';
import { BUILD_136_DENSITY_PER_100, MAX_SPAWNS, SECTOR_PARAMS } from '../tuning';
import { C_ESCORT_RADIUS, C_PACK_SEED_GAP, TILE_FLOOR, TILE_WALL } from './grid';
import type { GenRoom, Roles } from './layout';

// ---------------------------------------------------------------- area-scaled spawn top-up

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
  const step = densityStep(theme);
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
  const cellsX = new Int16Array(n);
  const cellsY = new Int16Array(n);
  const packed: PackedCells = { stamp: cellStamp, w, h, x: cellsX, y: cellsY };
  const freeBuf = new Int32Array(n);
  const innerBuf = new Int32Array(n);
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
  const writer = createPackWriter({
    b,
    eco,
    rng,
    step,
    reach,
    taken,
    halo,
    seedBlocked,
    packsIn,
    firstPack: pack,
    blockGridSeed,
  });
  const { put, compose } = writer;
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

  const collectCells = (r: Rect, lane: 'no' | 'any'): number => {
    let count = 0;
    const x0 = Math.max(0, r.x);
    const y0 = Math.max(0, r.y);
    const x1 = Math.min(w, r.x + r.w);
    const y1 = Math.min(h, r.y + r.h);
    const packPlus1 = writer.nextTag;
    for (let y = y0; y < y1; y++) {
      const rowOff = y * w;
      for (let x = x0; x < x1; x++) {
        const i = rowOff + x;
        if (tiles[i] !== TILE_FLOOR || occupied[i] || solid[i]) continue;
        if (reach[i] === -1 || taken[i] || banned[i]) continue;
        const hVal = halo[i] as number;
        if (hVal !== 0 && hVal !== packPlus1) continue;
        if (lane === 'no' && laneArr[i]) continue;
        cellsX[count] = x;
        cellsY[count] = y;
        count++;
      }
    }
    return count;
  };
  const pickSeedPacked = (cellCount: number, size: number, elites: number): number => {
    if (cellCount === 0) return -1;
    const sid = ++stampId;
    for (let k = 0; k < cellCount; k++) cellStamp[(cellsY[k] as number) * w + (cellsX[k] as number)] = sid;
    const pRad = packRadius(size);
    const needEscorts = elites > 0 ? elites + 3 : 0;
    let freeLen = 0;
    let innerLen = 0;
    for (let k = 0; k < cellCount; k++) {
      const x = cellsX[k] as number;
      const y = cellsY[k] as number;
      const i = y * w + x;
      if (seedBlocked[i]) continue;
      if (!stampedAroundPacked(packed, cellCount, x, y, pRad, sid, size)) continue;
      if (needEscorts > 0 && !stampedAroundPacked(packed, cellCount, x, y, C_ESCORT_RADIUS, sid, needEscorts))
        continue;
      freeBuf[freeLen++] = k;
      if (
        laneArr[i] === 0 &&
        (y <= 0 || tiles[i - w] !== TILE_WALL) &&
        (x + 1 >= w || tiles[i + 1] !== TILE_WALL) &&
        (y + 1 >= h || tiles[i + w] !== TILE_WALL) &&
        (x <= 0 || tiles[i - 1] !== TILE_WALL)
      ) {
        innerBuf[innerLen++] = k;
      }
    }
    const poolLen = innerLen > 0 ? innerLen : freeLen;
    if (poolLen === 0) return -1;
    const pool = innerLen > 0 ? innerBuf : freeBuf;
    return pool[rng.int(0, poolLen - 1)] as number;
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
    const rad = packRadius(members.length);
    for (const lane of ['no', 'any'] as const) {
      const count = collectCells(r, lane);
      const picked = pickSeedPacked(count, members.length, elites);
      if (picked < 0) continue;
      const sx = cellsX[picked] as number;
      const sy = cellsY[picked] as number;
      placed = put(r.id, materializeNearCells(packed, count, sx, sy, rad), members, [sx, sy]);
      if (placed > 0) break;
    }
    if (placed === 0) full[r.id] = 1;
  }
}
