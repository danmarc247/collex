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
import { HEX_DIRS, HEX_ROW, HEX_W, hexDistance, hexToWorld } from '../hex';
import type { Rng } from '../rng';
import type { LevelBuilder, Rect } from './builder';
import { r2, rectCenter } from './builder';
import type { PackRole, TemplateId } from './placementTuning';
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
  ROUTE_PACK_BUDGET,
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

// Cache imported constants & geometry factors once to avoid repeated module-getter overhead in tight loops.
const TILE_FLOOR = Tile.FLOOR;
const TILE_WALL = Tile.WALL;
const C_HEX_W = HEX_W;
const C_HEX_ROW = HEX_ROW;
const C_HEX_DIRS_EVEN = HEX_DIRS[0] as readonly (readonly [number, number])[];
const C_HEX_DIRS_ODD = HEX_DIRS[1] as readonly (readonly [number, number])[];
const C_PACK_HALO = PACK_HALO;
const C_PACK_RADIUS_SMALL = PACK_RADIUS_SMALL;
const C_PACK_RADIUS_LARGE = PACK_RADIUS_LARGE;
const C_ESCORT_RADIUS = ESCORT_RADIUS;
const C_PACK_SEED_GAP = PACK_SEED_GAP;
const C_SAFE_RADIUS = SAFE_RADIUS;
const C_VIEW_RANGE = VIEW_RANGE;
const C_PROGRESS_BANDS = PROGRESS_BANDS;
const C_ROOM_SLOTS = ROOM_SLOTS;
const SEED_PAD_X = Math.ceil(C_PACK_SEED_GAP / C_HEX_W) + 1;
const SEED_PAD_Y = Math.ceil(C_PACK_SEED_GAP / C_HEX_ROW) + 1;

/** Inline odd-r hex step distance matching `hexDistance` in `src/sim/hex.ts`. */
export function fastHexDist(c1: number, r1: number, c2: number, r2: number): number {
  const q1 = c1 - ((r1 - (r1 & 1)) >> 1);
  const q2 = c2 - ((r2 - (r2 & 1)) >> 1);
  const dq = q1 - q2;
  const dr = r1 - r2;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) * 0.5;
}

function buildHexDisk(radius: number): readonly [Int8Array, Int8Array] {
  const even: number[] = [];
  const odd: number[] = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius - 1; dx <= radius + 1; dx++) {
      if (hexDistance(dx, dy, 0, 0) <= radius) even.push(dx, dy);
      if (hexDistance(dx, 1 + dy, 0, 1) <= radius) odd.push(dx, dy);
    }
  }
  return [new Int8Array(even), new Int8Array(odd)];
}

/** Precomputed odd-r disk offset tables `[dx, dy, ...]` for radii 0..4, indexed by `[radius][y & 1]`. */
export const HEX_DISKS: readonly (readonly [Int8Array, Int8Array])[] = [
  buildHexDisk(0),
  buildHexDisk(1),
  buildHexDisk(2),
  buildHexDisk(3),
  buildHexDisk(4),
];

/** Stamps `[x, y]` cells into `cellStamp` with `stampId`. */
export function stampCells(
  cellStamp: Int32Array,
  w: number,
  cells: readonly (readonly [number, number])[],
  stampId: number,
): void {
  for (let k = 0; k < cells.length; k++) {
    const c = cells[k] as readonly [number, number];
    cellStamp[c[1] * w + c[0]] = stampId;
  }
}

/** Exact count of stamped cells within `radius` hex steps of `(x, y)`. */
export function stampedAroundCount(
  cellStamp: Int32Array,
  w: number,
  h: number,
  cells: readonly (readonly [number, number])[],
  x: number,
  y: number,
  radius: number,
  stampId: number,
): number {
  const table = HEX_DISKS[radius];
  if (!table) {
    let k = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i] as readonly [number, number];
      if (fastHexDist(c[0], c[1], x, y) <= radius) k++;
    }
    return k;
  }
  const offsets = table[y & 1] as Int8Array;
  let k = 0;
  for (let i = 0; i < offsets.length; i += 2) {
    const nx = x + (offsets[i] as number);
    const ny = y + (offsets[i + 1] as number);
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && cellStamp[ny * w + nx] === stampId) k++;
  }
  return k;
}

/** True when at least `minCount` stamped cells lie within `radius` hex steps of `(x, y)` (early exit). */
export function stampedAroundAtLeast(
  cellStamp: Int32Array,
  w: number,
  h: number,
  cells: readonly (readonly [number, number])[],
  x: number,
  y: number,
  radius: number,
  stampId: number,
  minCount: number,
): boolean {
  if (minCount <= 0) return true;
  const table = HEX_DISKS[radius];
  if (!table) {
    let k = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i] as readonly [number, number];
      if (fastHexDist(c[0], c[1], x, y) <= radius && ++k >= minCount) return true;
    }
    return false;
  }
  const offsets = table[y & 1] as Int8Array;
  let k = 0;
  for (let i = 0; i < offsets.length; i += 2) {
    const nx = x + (offsets[i] as number);
    const ny = y + (offsets[i + 1] as number);
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && cellStamp[ny * w + nx] === stampId) {
      if (++k >= minCount) return true;
    }
  }
  return false;
}

/** Marks `halo` around `(x, y)` within `PACK_HALO` hex steps using the precomputed disk table. */
export function stampHalo(halo: Int32Array, w: number, h: number, x: number, y: number, tag: number): void {
  const table = HEX_DISKS[C_PACK_HALO];
  if (table) {
    const offsets = table[y & 1] as Int8Array;
    for (let i = 0; i < offsets.length; i += 2) {
      const hx = x + (offsets[i] as number);
      const hy = y + (offsets[i + 1] as number);
      if (hx < 0 || hy < 0 || hx >= w || hy >= h) continue;
      const idx = hy * w + hx;
      if (halo[idx] === 0) halo[idx] = tag;
    }
    return;
  }
  for (let dy = -C_PACK_HALO; dy <= C_PACK_HALO; dy++) {
    for (let dx = -C_PACK_HALO - 1; dx <= C_PACK_HALO + 1; dx++) {
      const hx = x + dx;
      const hy = y + dy;
      if (hx < 0 || hy < 0 || hx >= w || hy >= h || fastHexDist(hx, hy, x, y) > C_PACK_HALO) continue;
      const idx = hy * w + hx;
      if (halo[idx] === 0) halo[idx] = tag;
    }
  }
}

/** Marks `seedBlocked` for all grid cells whose world center is `< PACK_SEED_GAP` from `(sx, sz)`. */
export function blockWorldSeed(
  seedBlocked: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  sx: number,
  sz: number,
): void {
  const x0 = Math.max(0, cx - SEED_PAD_X);
  const y0 = Math.max(0, cy - SEED_PAD_Y);
  const x1 = Math.min(w - 1, cx + SEED_PAD_X);
  const y1 = Math.min(h - 1, cy + SEED_PAD_Y);
  for (let y = y0; y <= y1; y++) {
    const rowOff = y * w;
    const rowShift = (y & 1) * 0.5 + 0.5;
    const dz = sz - (y + 0.5) * C_HEX_ROW;
    if (Math.abs(dz) >= C_PACK_SEED_GAP) continue;
    for (let x = x0; x <= x1; x++) {
      const i = rowOff + x;
      if (seedBlocked[i]) continue;
      const dx = sx - (x + rowShift) * C_HEX_W;
      if (Math.hypot(dx, dz) < C_PACK_SEED_GAP) seedBlocked[i] = 1;
    }
  }
}

/** Fast BFS over walkable cells matching `LevelBuilder.reach` bit-for-bit. */
export function fastReach(b: LevelBuilder, cx: number, cy: number): Int32Array {
  const w = b.w;
  const h = b.h;
  const n = w * h;
  const dist = new Int32Array(n).fill(-1);
  if (cx < 0 || cy < 0 || cx >= w || cy >= h) return dist;
  const tiles = b.tiles;
  const solid = b.solid;
  const s = cy * w + cx;
  if (tiles[s] !== TILE_FLOOR || solid[s] !== 0) return dist;
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  dist[s] = 0;
  queue[tail++] = s;
  while (head < tail) {
    const c = queue[head++] as number;
    const x = c % w;
    const y = (c - x) / w;
    const nextDist = (dist[c] as number) + 1;
    const dirs = (y & 1) === 0 ? C_HEX_DIRS_EVEN : C_HEX_DIRS_ODD;
    for (let d = 0; d < 6; d++) {
      const pair = dirs[d] as readonly [number, number];
      const nx = x + pair[0];
      const ny = y + pair[1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (tiles[ni] !== TILE_FLOOR || solid[ni] !== 0 || dist[ni] !== -1) continue;
      dist[ni] = nextDist;
      queue[tail++] = ni;
    }
  }
  return dist;
}

export function unsafeSpawn(
  grid: { w: number; h: number; tiles: ArrayLike<number> },
  point: { x: number; z: number },
  start: { x: number; z: number },
): boolean {
  const d = Math.hypot(point.x - start.x, point.z - start.z);
  return d < C_SAFE_RADIUS || (d < C_VIEW_RANGE && lineOfSight(grid, point, start));
}

/** Computes the banned-spawn cell mask (start room, `SAFE_RADIUS`, and `VIEW_RANGE` line of sight). */
export function computeBannedCells(
  b: { w: number; h: number; tiles: ArrayLike<number>; roomOf: ArrayLike<number> },
  startRoom: Rect & { id: number },
  sc: { x: number; y: number },
): Uint8Array {
  const w = b.w;
  const h = b.h;
  const tiles = b.tiles;
  const banned = new Uint8Array(w * h);
  const startW = hexToWorld(sc.x, sc.y);
  const roundedStart = { x: r2(startW.x), z: r2(startW.z) };

  const rx0 = Math.max(0, startRoom.x);
  const ry0 = Math.max(0, startRoom.y);
  const rx1 = Math.min(w, startRoom.x + startRoom.w);
  const ry1 = Math.min(h, startRoom.y + startRoom.h);
  for (let y = ry0; y < ry1; y++) {
    const rowOff = y * w;
    for (let x = rx0; x < rx1; x++) {
      if (tiles[rowOff + x] === TILE_FLOOR) banned[rowOff + x] = 1;
    }
  }

  const padX = Math.ceil(C_VIEW_RANGE / C_HEX_W) + 2;
  const padY = Math.ceil(C_VIEW_RANGE / C_HEX_ROW) + 2;
  const vx0 = Math.max(0, sc.x - padX);
  const vy0 = Math.max(0, sc.y - padY);
  const vx1 = Math.min(w, sc.x + padX + 1);
  const vy1 = Math.min(h, sc.y + padY + 1);
  const pt = { x: 0, z: 0 };
  for (let y = vy0; y < vy1; y++) {
    const wz = (y + 0.5) * C_HEX_ROW;
    const dz = wz - startW.z;
    if (Math.abs(dz) >= C_VIEW_RANGE + 0.02) continue;
    const rowOff = y * w;
    const rowShift = (y & 1) * 0.5 + 0.5;
    pt.z = wz;
    for (let x = vx0; x < vx1; x++) {
      const i = rowOff + x;
      if (banned[i] || tiles[i] !== TILE_FLOOR) continue;
      const wx = (x + rowShift) * C_HEX_W;
      const d = Math.hypot(wx - startW.x, dz);
      if (d < C_SAFE_RADIUS) {
        banned[i] = 1;
      } else if (d < C_VIEW_RANGE) {
        pt.x = wx;
        if (lineOfSight(b, pt, startW)) banned[i] = 1;
      }
      // The unjittered fallback must also be safe after rounding to world coordinates.
      if (!banned[i] && d < C_VIEW_RANGE + 0.02 && unsafeSpawn(b, { x: r2(wx), z: r2(wz) }, roundedStart))
        banned[i] = 1;
    }
  }
  return banned;
}

/** Thrown when the elite or boss room has no space (the generator retries with another seed). */
export class PlacementError extends Error {}

export interface PlaceRoom extends Rect {
  id: number;
  template: AnchorTemplate | null;
}

export interface PlacementPrecomputed {
  reach?: Int32Array;
  banned?: Uint8Array;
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
  /** Zone roster to spawn instead of the one the seed picks for the theme. */
  ecology?: TilesetEcology;
  /** Optional shared precomputed buffers (populated if empty so callers like `topUpAreaSpawns` can reuse them). */
  precomputed?: PlacementPrecomputed;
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

/** One-based ordinal of a room pack on this floor. */
export function roomTemplateAt(ordinal: number, step: number, rng: Rng): TemplateId {
  if (ordinal % eliteEvery(step) === 0) return 'elite_guard';
  return rng.weighted(ROOM_TEMPLATE_WEIGHTS, (wt) => wt.weight + wt.perStep * step).id;
}

/** Progress band of a progress value (walk distance share of the route). */
export function progressBand(progress: number) {
  let band = C_PROGRESS_BANDS[0] as (typeof C_PROGRESS_BANDS)[number];
  for (let i = 0; i < C_PROGRESS_BANDS.length; i++) {
    const b = C_PROGRESS_BANDS[i] as (typeof C_PROGRESS_BANDS)[number];
    if (progress >= b.from) band = b;
  }
  return band;
}

/** Hex radius a pack of `size` must fit in around its seed (19 cells at 2, 37 at 3, 61 at 4). */
export function packRadius(size: number): number {
  return size <= 12 ? C_PACK_RADIUS_SMALL : C_PACK_RADIUS_LARGE;
}

export function roomSlots(area: number): number {
  for (let i = 0; i < C_ROOM_SLOTS.length; i++) {
    const s = C_ROOM_SLOTS[i] as (typeof C_ROOM_SLOTS)[number];
    if (area >= s.minArea) return s.slots;
  }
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

// ---------------------------------------------------------------- geometry helpers

/** True when the straight line between two world points crosses only floor cells. */
export function lineOfSight(
  b: { w: number; h: number; tiles: ArrayLike<number> },
  a: { x: number; z: number },
  c: { x: number; z: number },
): boolean {
  const dx = c.x - a.x;
  const dz = c.z - a.z;
  const d = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(d / 0.3));
  const bw = b.w;
  const bh = b.h;
  const tiles = b.tiles;
  const halfW = 0.5 * C_HEX_W;
  const halfRow = 0.5 * C_HEX_ROW;
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    const px = a.x + dx * t - halfW;
    const pz = a.z + dz * t - halfRow;
    const rf = pz / C_HEX_ROW;
    const qf = px / C_HEX_W - rf * 0.5;
    const sf = -qf - rf;
    let rq = Math.round(qf);
    let rr = Math.round(rf);
    const rs = Math.round(sf);
    const dq = Math.abs(rq - qf);
    const dr = Math.abs(rr - rf);
    const ds = Math.abs(rs - sf);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    const col = (rq + ((rr - (rr & 1)) >> 1)) | 0;
    const row = rr | 0;
    if (col < 0 || row < 0 || col >= bw || row >= bh) return false;
    if (tiles[row * bw + col] !== TILE_FLOOR) return false;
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
