import { createNoise2D } from 'simplex-noise';
import { hexDistance } from '../hex';
import type { Rng } from '../rng';
import { createRng, deriveSeed } from '../rng';
import type { Rect } from './builder';
import { DIR4, LevelBuilder, r2, rectCenter } from './builder';
import { applyLabyrinthInteriors, labyrinthActive, labyrinthRooms } from './labyrinth';
import type { EnemyKind, Level, LevelLight, PropKind, Room } from './schema';
import { Surface, Tile } from './schema';
import type { AnchorTemplate } from './templates';
import { ANCHORS, PROP_CHARS, SURFACE_CHARS, templateSize } from './templates';
import type { RoomStyle, SectorParams, SectorTheme } from './tuning';
import {
  CORRIDOR_LIGHT_STEP,
  FLICKER_WEIGHTS,
  LIGHT_RECIPES,
  MAX_LIGHTS,
  MAX_SPAWNS,
  PALETTE,
  SECTOR_PARAMS,
  SPAWN_CLEAR_RADIUS,
  STACKS_SCALING,
} from './tuning';

/** Thrown when one attempt cannot produce a sector; the caller retries with a derived seed. */
export class LevelGenError extends Error {}

interface GenRoom extends Rect {
  id: number;
  style: RoomStyle;
  template: AnchorTemplate | null;
}

interface BspNode extends Rect {
  left: BspNode | null;
  right: BspNode | null;
  room: number;
}

interface Segment extends Rect {
  horizontal: boolean;
}

/** Theme parameters with the endless-floor scaling applied. */
export function sectorParams(theme: SectorTheme, depth: number): SectorParams {
  const base = SECTOR_PARAMS[theme];
  if (theme !== 'stacks') return base;
  const s = STACKS_SCALING;
  const step = Math.floor(depth / s.packStepDepth);
  const size = Math.min(s.maxSize, base.size + depth * s.sizePerDepth);
  const lo = Math.min(MAX_SPAWNS - 10, base.spawnTotal[0] + depth * s.spawnsPerDepth);
  const hi = Math.min(MAX_SPAWNS, base.spawnTotal[1] + depth * s.spawnsPerDepth);
  return {
    ...base,
    size,
    spawnTotal: [lo, hi],
    packSize: [Math.min(6, base.packSize[0] + step), Math.min(s.maxPack, base.packSize[1] + step)],
  };
}

export const MAP_LAYOUTS = ['maze', 'prairie', 'cave', 'courtyard', 'spoke_ring', 'catwalk_islands'] as const;
export type MapLayout = (typeof MAP_LAYOUTS)[number];

/** Adapts BSP & carving parameters for each macro-scale map archetype. */
function applyLayoutParams(base: SectorParams, layout: MapLayout): SectorParams {
  switch (layout) {
    case 'maze':
      return {
        ...base,
        minLeaf: 10,
        maxLeaf: 16,
        minRoom: 6,
        corridorWidth: [2, 3],
        loopChance: 0.68,
        loopReach: 28,
      };
    case 'prairie':
      return {
        ...base,
        minLeaf: 16,
        maxLeaf: 28,
        minRoom: 10,
        corridorWidth: [4, 6],
        loopChance: 0.6,
        loopReach: 32,
      };
    case 'cave':
      return {
        ...base,
        minLeaf: 15,
        maxLeaf: 25,
        minRoom: 6,
        corridorWidth: [2, 3],
        loopChance: 0.34,
        loopReach: 26,
      };
    case 'courtyard':
      return {
        ...base,
        minLeaf: 18,
        maxLeaf: 30,
        minRoom: 12,
        corridorWidth: [4, 6],
        loopChance: 0.55,
        loopReach: 34,
      };
    case 'spoke_ring':
      return {
        ...base,
        minLeaf: 14,
        maxLeaf: 24,
        minRoom: 7,
        corridorWidth: [3, 5],
        loopChance: 0.5,
        loopReach: 28,
      };
    case 'catwalk_islands':
      return {
        ...base,
        minLeaf: 13,
        maxLeaf: 22,
        minRoom: 7,
        corridorWidth: [3, 4],
        loopChance: 0.52,
        loopReach: 28,
      };
  }
}

/** 3-octave fractal Brownian motion (fBm) over Simplex 2D noise for logical elevation & moisture bands. */
function fbm(noise: (x: number, y: number) => number, x: number, y: number, freq: number): number {
  return (
    0.55 * noise(x * freq, y * freq) +
    0.3 * noise(x * freq * 2.03 + 17.3, y * freq * 2.03 - 9.1) +
    0.15 * noise(x * freq * 4.07 - 31.7, y * freq * 4.07 + 23.4)
  );
}

/** Maps elevation + moisture noise into logical drainage/surface bands (flooded basins -> grates -> dry slabs). */
function surfaceFromNoise(elev: number, moisture: number, baseSurface: number): number {
  if (elev < -0.26 && moisture > 0.08) return Surface.FLOODED;
  if (elev < -0.1 && moisture > 0.24) return Surface.GRATE;
  return baseSurface;
}

/**
 * Stamps macro-scale terrain features for prairie, spoke_ring, cave, and courtyard archetypes
 * directly onto the hex grid before `b.enclose()` seals all playable edges with crisp walls.
 */
function applyMacroTopology(
  b: LevelBuilder,
  layout: MapLayout,
  rooms: readonly GenRoom[],
  baseSurface: number,
  noise: (x: number, y: number) => number,
  _rng: Rng,
): void {
  const size = b.w;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const setCell = (x: number, y: number, tile: number, surf: number) => {
    const i = y * b.w + x;
    b.tiles[i] = tile;
    b.surface[i] = surf;
  };
  const inAnyRoom = (x: number, y: number, pad: number) => {
    for (const r of rooms) {
      if (x >= r.x - pad && x < r.x + r.w + pad && y >= r.y - pad && y < r.y + r.h + pad) return true;
    }
    return false;
  };

  if (layout === 'prairie') {
    // Logical fBm elevation + radial falloff island/expanse with natural monolith ridges & drainage basins.
    const maxR = size * 0.45;
    for (let y = 3; y < size - 3; y++) {
      for (let x = 3; x < size - 3; x++) {
        const d = Math.hypot(x - cx, y - cy);
        const falloff = d / maxR;
        const elev = fbm(noise, x, y, 0.038);
        const moist = fbm(noise, x + 113, y - 71, 0.045);
        const insideExpanse = falloff - elev * 0.22 < 1.0;
        const i = y * b.w + x;
        if (insideExpanse && b.tiles[i] === Tile.VOID) {
          // Natural high-elevation ridges stay solid monolith cover islands (never blocking rooms or corridors).
          const isRidge = elev > 0.34 && !inAnyRoom(x, y, 2) && !b.lane[i];
          if (!isRidge) {
            setCell(x, y, Tile.FLOOR, surfaceFromNoise(elev, moist, baseSurface));
          }
        }
      }
    }
  } else if (layout === 'spoke_ring') {
    // Two concentric hex ring-roads + 6 radial spoke avenues converging on a central vault arena.
    const rInner = size * 0.21;
    const rOuter = size * 0.37;
    const ringW = 3.2;
    for (let y = 3; y < size - 3; y++) {
      for (let x = 3; x < size - 3; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.hypot(dx, dy);
        const elev = fbm(noise, x, y, 0.045);
        const moist = fbm(noise, x + 97, y - 53, 0.05);
        if (d < 8.5 || Math.abs(d - rInner) < ringW || Math.abs(d - rOuter) < ringW) {
          setCell(x, y, Tile.FLOOR, surfaceFromNoise(elev, moist, baseSurface));
        } else if (d < rOuter + ringW) {
          const ang = ((Math.atan2(dy, dx) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3);
          const distToSpoke = Math.min(ang, Math.PI / 3 - ang) * d;
          if (distToSpoke < 2.2) setCell(x, y, Tile.FLOOR, surfaceFromNoise(elev, moist, baseSurface));
        }
      }
    }
  } else if (layout === 'cave') {
    // Organic fBm cavern chambers with natural flooded basins & damp rock edges.
    for (const r of rooms) {
      if (r.template) continue;
      const rc = rectCenter(r);
      const rad = Math.max(r.w, r.h) * 0.56;
      for (let y = Math.max(3, r.y - 2); y < Math.min(size - 3, r.y + r.h + 2); y++) {
        for (let x = Math.max(3, r.x - 2); x < Math.min(size - 3, r.x + r.w + 2); x++) {
          const d = Math.hypot(x - rc.x, y - rc.y);
          const elev = fbm(noise, x, y, 0.09);
          const moist = fbm(noise, x + 61, y - 41, 0.08);
          if (d < rad + elev * 3.6) {
            setCell(x, y, Tile.FLOOR, surfaceFromNoise(elev, moist, r.style.surface));
          }
        }
      }
    }
  }
}

/** Root seed of one sector attempt; every generation stream derives from it. */
export function sectorSeed(theme: SectorTheme, seed: number, depth: number): number {
  return deriveSeed(deriveSeed(seed, `theme:${theme}`), `depth:${depth}`);
}

/** One attempt at a sector. Pure: same theme, seed and depth give the same level. */
export function generateSector(theme: SectorTheme, seed: number, depth: number): Level {
  const levelSeed = sectorSeed(theme, seed, depth);
  const rLayout = createRng(deriveSeed(levelSeed, 'layout'));
  const rDeco = createRng(deriveSeed(levelSeed, 'decoration'));
  const rSpawn = createRng(deriveSeed(levelSeed, 'spawns'));
  const rLight = createRng(deriveSeed(levelSeed, 'lights'));
  const layout = rLayout.pick(MAP_LAYOUTS);
  const p = applyLayoutParams(sectorParams(theme, depth), layout);
  const size = p.size;
  const b = new LevelBuilder(size, size);

  // 1. Partition and rooms
  const root = split({ x: 1, y: 1, w: size - 2, h: size - 2, left: null, right: null, room: -1 }, p, rLayout);
  const leaves: BspNode[] = [];
  collectLeaves(root, leaves);
  const rooms = placeRooms(leaves, theme, p, rLayout);

  // 2. Room graph: BSP siblings give a spanning tree
  const tree: [number, number][] = [];
  connect(root, rooms, tree);
  const roles = pickRoles(rooms, tree, theme);
  const links = [...tree];
  addLoops(rooms, links, roles.exit, p, rLayout);

  // 3. Carve rooms, corridors, templates; then walls
  const noise = createNoise2D(() => rDeco.next());
  const plyNoise = createNoise2D(() => rDeco.next());
  const plywood =
    theme === 'stacks' && depth >= STACKS_SCALING.stagingDepth
      ? Math.min(
          STACKS_SCALING.maxPlywood,
          (depth - STACKS_SCALING.stagingDepth + 1) * STACKS_SCALING.plywoodPerDepth,
        )
      : 0;
  for (const room of rooms) carveRoom(b, room, noise, plyNoise, plywood);
  const exitRoom = rooms[roles.exit] as GenRoom;
  const segments: Segment[] = [];
  for (const [a, c] of links) {
    const wd = rLayout.int(p.corridorWidth[0], p.corridorWidth[1]);
    carveCorridor(
      b,
      rooms[a] as GenRoom,
      rooms[c] as GenRoom,
      wd,
      p,
      exitRoom,
      a === roles.exit || c === roles.exit,
      segments,
      rLayout,
    );
  }
  for (const room of rooms) if (room.template) stampTemplateTiles(b, room);
  applyMacroTopology(b, layout, rooms, p.corridorSurface, noise, rLayout);
  // Labyrinthos cellular cave interiors for some combat chambers (own RNG streams, see labyrinth.ts).
  if (labyrinthActive(theme, levelSeed, depth)) {
    const ids = labyrinthRooms(rooms, [roles.start, roles.exit, roles.elite], levelSeed);
    applyLabyrinthInteriors(b, rooms, ids, levelSeed, rectCenter(rooms[roles.start] as GenRoom));
  }
  b.enclose();

  // 4. Rooms in the level: generated rooms first, corridor segments after
  for (const room of rooms) {
    let kind: Room['kind'] = room.template ? 'anchor' : 'combat';
    if (room.id === roles.start) kind = 'start';
    else if (room.id === roles.exit) kind = 'exit';
    else if (room.id === roles.elite) kind = theme === 'foundry' ? 'boss' : 'elite';
    b.rooms.push({
      id: room.id,
      x: room.x,
      y: room.y,
      w: room.w,
      h: room.h,
      kind,
      zone: room.style.zone,
      anchor: !!room.template,
    });
  }
  for (const s of segments) {
    if (Math.max(s.w, s.h) < 4) continue;
    b.rooms.push({
      id: b.rooms.length,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      kind: 'corridor',
      zone: p.corridorZone,
      anchor: false,
    });
  }
  for (const [a, c] of links) b.links.push(a < c ? [a, c] : [c, a]);

  // 5. Start, exit, keep-free cells
  const sc = rectCenter(rooms[roles.start] as GenRoom);
  const ec = rectCenter(exitRoom);
  const start = { x: sc.x + 0.5, z: sc.y + 0.5 };
  const exit = { x: ec.x + 0.5, z: ec.y + 0.5 };
  b.reserve(sc.x, sc.y, 1);
  b.reserve(ec.x, ec.y, 1);
  for (const room of b.rooms) {
    const c = rectCenter(room);
    b.reserve(c.x, c.y, room.kind === 'corridor' ? 0 : 1);
  }
  b.stations.push({ kind: 'exit', x: exit.x, z: exit.z, rot: 0 });

  // 6. Props, lights, spawns
  const leafRooms = new Set(
    rooms.filter((r) => links.filter((l) => l[0] === r.id || l[1] === r.id).length === 1).map((r) => r.id),
  );
  for (const room of rooms) if (room.template) stampTemplateProps(b, room);
  decorate(b, rooms, roles, leafRooms, p, theme, depth, rDeco);
  light(b, rooms, segments, p, rLight);
  populate(b, rooms, roles, theme, p, sc, rSpawn);

  return b.toLevel(theme, seed, depth, start, exit);
}

// ---------------------------------------------------------------- layout

function split(node: BspNode, p: SectorParams, rng: Rng): BspNode {
  const canW = node.w >= p.minLeaf * 2;
  const canH = node.h >= p.minLeaf * 2;
  const big = node.w > p.maxLeaf || node.h > p.maxLeaf;
  // some leaves between min and max split anyway, for variety
  if (!(canW || canH) || (!big && !rng.chance(0.25))) return node;
  let vertical: boolean;
  if (canW && canH) vertical = node.w > node.h * 1.2 ? true : node.h > node.w * 1.2 ? false : rng.chance(0.5);
  else vertical = canW;
  const len = vertical ? node.w : node.h;
  const cut = rng.int(p.minLeaf, len - p.minLeaf);
  if (vertical) {
    node.left = split({ x: node.x, y: node.y, w: cut, h: node.h, left: null, right: null, room: -1 }, p, rng);
    node.right = split(
      { x: node.x + cut, y: node.y, w: node.w - cut, h: node.h, left: null, right: null, room: -1 },
      p,
      rng,
    );
  } else {
    node.left = split({ x: node.x, y: node.y, w: node.w, h: cut, left: null, right: null, room: -1 }, p, rng);
    node.right = split(
      { x: node.x, y: node.y + cut, w: node.w, h: node.h - cut, left: null, right: null, room: -1 },
      p,
      rng,
    );
  }
  return node;
}

function collectLeaves(n: BspNode, out: BspNode[]) {
  if (n.left && n.right) {
    collectLeaves(n.left, out);
    collectLeaves(n.right, out);
  } else out.push(n);
}

function placeRooms(leaves: BspNode[], theme: SectorTheme, p: SectorParams, rng: Rng): GenRoom[] {
  const templates = ANCHORS[theme];
  const wanted = theme === 'stacks' ? rng.int(2, 3) : rng.int(2, 4);
  const anchorAt = new Map<BspNode, AnchorTemplate>();
  const order = rng.shuffle([...leaves]);
  const pool = rng.shuffle([...templates]);
  for (const t of pool) {
    if (anchorAt.size >= wanted) break;
    const { w, h } = templateSize(t);
    const leaf = order.find((l) => !anchorAt.has(l) && l.w >= w + 2 && l.h >= h + 2);
    if (leaf) anchorAt.set(leaf, t);
  }
  if (anchorAt.size === 0) throw new LevelGenError('no leaf fits an anchor template');
  const rooms: GenRoom[] = [];
  for (const leaf of leaves) {
    const t = anchorAt.get(leaf) ?? null;
    let w: number;
    let h: number;
    let style: RoomStyle;
    if (t) {
      ({ w, h } = templateSize(t));
      const match = p.styles.find((s) => s.zone === t.zone) ?? (p.styles[0] as RoomStyle);
      style = { ...match, zone: t.zone, surface: t.surface, patchAmount: 0 };
    } else {
      const maxW = leaf.w - 2;
      const maxH = leaf.h - 2;
      // prefer rooms that fill most of their leaf, with the odd small one
      w = Math.max(
        p.minRoom,
        Math.min(maxW, rng.chance(0.2) ? rng.int(p.minRoom, maxW) : rng.int(Math.ceil(maxW * 0.65), maxW)),
      );
      h = Math.max(
        p.minRoom,
        Math.min(maxH, rng.chance(0.2) ? rng.int(p.minRoom, maxH) : rng.int(Math.ceil(maxH * 0.65), maxH)),
      );
      style = rng.weighted(p.styles, (s) => s.weight);
    }
    const x = rng.int(leaf.x + 1, leaf.x + leaf.w - 1 - w);
    const y = rng.int(leaf.y + 1, leaf.y + leaf.h - 1 - h);
    leaf.room = rooms.length;
    rooms.push({ id: rooms.length, x, y, w, h, style, template: t });
  }
  return rooms;
}

function subtreeRooms(n: BspNode, out: number[]) {
  if (n.left && n.right) {
    subtreeRooms(n.left, out);
    subtreeRooms(n.right, out);
  } else out.push(n.room);
}

const dist2 = (a: Rect, b: Rect) => {
  const ca = rectCenter(a);
  const cb = rectCenter(b);
  return (ca.x - cb.x) ** 2 + (ca.y - cb.y) ** 2;
};

function connect(n: BspNode, rooms: GenRoom[], links: [number, number][]) {
  if (!n.left || !n.right) return;
  connect(n.left, rooms, links);
  connect(n.right, rooms, links);
  const L: number[] = [];
  const R: number[] = [];
  subtreeRooms(n.left, L);
  subtreeRooms(n.right, R);
  let best: [number, number] = [L[0] as number, R[0] as number];
  let bestD = Number.POSITIVE_INFINITY;
  for (const a of L)
    for (const c of R) {
      const d = dist2(rooms[a] as GenRoom, rooms[c] as GenRoom);
      if (d < bestD) {
        bestD = d;
        best = [a, c];
      }
    }
  links.push(best);
}

function neighbours(links: readonly [number, number][], n: number): number[][] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, c] of links) {
    adj[a]?.push(c);
    adj[c]?.push(a);
  }
  return adj;
}

function hops(adj: number[][], from: number): { dist: number[]; parent: number[] } {
  const dist = adj.map(() => -1);
  const parent = adj.map(() => -1);
  dist[from] = 0;
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i] as number;
    for (const nb of adj[c] ?? []) {
      if (dist[nb] !== -1) continue;
      dist[nb] = (dist[c] as number) + 1;
      parent[nb] = c;
      queue.push(nb);
    }
  }
  return { dist, parent };
}

interface Roles {
  start: number;
  exit: number;
  elite: number;
}

/** Start and exit at the ends of a long tree path; the exit is a dead end behind the elite room. */
function pickRoles(rooms: GenRoom[], tree: [number, number][], theme: SectorTheme): Roles {
  const adj = neighbours(tree, rooms.length);
  const plain = (id: number) => !(rooms[id] as GenRoom).template;
  const minEliteArea = theme === 'foundry' ? 90 : 42;
  const fromZero = hops(adj, 0).dist;
  const starts = rooms
    .filter((r) => plain(r.id))
    .sort((a, c) => (fromZero[c.id] as number) - (fromZero[a.id] as number) || a.id - c.id);
  for (const s of starts.slice(0, 4)) {
    const { dist, parent } = hops(adj, s.id);
    let best: Roles | null = null;
    let bestScore = -1;
    for (const r of rooms) {
      if (r.id === s.id || !plain(r.id) || (adj[r.id]?.length ?? 0) !== 1) continue;
      const e = parent[r.id] as number;
      if (e < 0 || e === s.id || !plain(e)) continue;
      const er = rooms[e] as GenRoom;
      if (er.w * er.h < minEliteArea) continue;
      const score = (dist[r.id] as number) * 1000 + r.w * r.h;
      if (score > bestScore) {
        bestScore = score;
        best = { start: s.id, exit: r.id, elite: e };
      }
    }
    if (best && (dist[best.exit] as number) >= 3) return best;
  }
  // Fallback when strict elite area/start subset finds no match: pick the best valid leaf pair across all plain starts.
  for (const s of starts) {
    const { dist, parent } = hops(adj, s.id);
    let best: Roles | null = null;
    let bestScore = -1;
    for (const r of rooms) {
      if (r.id === s.id || !plain(r.id) || (adj[r.id]?.length ?? 0) !== 1) continue;
      const e = parent[r.id] as number;
      if (e < 0 || e === s.id || !plain(e)) continue;
      const er = rooms[e] as GenRoom;
      const score = (dist[r.id] as number) * 1000 + er.w * er.h;
      if (score > bestScore) {
        bestScore = score;
        best = { start: s.id, exit: r.id, elite: e };
      }
    }
    if (best && (dist[best.exit] as number) >= 2) return best;
  }
  throw new LevelGenError('no start/exit pair with an elite room before the exit');
}

function addLoops(rooms: GenRoom[], links: [number, number][], exit: number, p: SectorParams, rng: Rng) {
  const has = new Set(links.map(([a, c]) => (a < c ? `${a}:${c}` : `${c}:${a}`)));
  const reach2 = p.loopReach * p.loopReach;
  for (let a = 0; a < rooms.length; a++)
    for (let c = a + 1; c < rooms.length; c++) {
      if (a === exit || c === exit || has.has(`${a}:${c}`)) continue;
      if (dist2(rooms[a] as GenRoom, rooms[c] as GenRoom) > reach2) continue;
      if (!rng.chance(p.loopChance)) continue;
      has.add(`${a}:${c}`);
      links.push([a, c]);
    }
}

// ---------------------------------------------------------------- carving

function carveRoom(
  b: LevelBuilder,
  room: GenRoom,
  noise: (x: number, y: number) => number,
  ply: (x: number, y: number) => number,
  plywood: number,
) {
  const st = room.style;
  // Non-template procedural rooms carve genuine hexagonal chambers (clipped corners via hexDistance),
  // while static anchor templates keep their exact authored footprint.
  const useHexChamber = !room.template && room.w >= 7 && room.h >= 7;
  const cx = room.x + Math.floor(room.w / 2);
  const cy = room.y + Math.floor(room.h / 2);
  const hexRadius = Math.max(3, Math.floor(Math.min(room.w, room.h) * 0.58));
  for (let y = room.y; y < room.y + room.h; y++)
    for (let x = room.x; x < room.x + room.w; x++) {
      if (useHexChamber && hexDistance(x, y, cx, cy) > hexRadius) continue;
      let s = st.surface;
      if (st.patchAmount > 0 && noise(x * 0.16, y * 0.16) > 1 - st.patchAmount * 2) s = st.patch;
      if (plywood > 0 && ply(x * 0.09, y * 0.09) < -1 + plywood * 2) s = Surface.PLYWOOD;
      b.setFloor(x, y, s);
      b.roomOf[b.idx(x, y)] = room.id;
    }
}

function intersects(a: Rect, c: Rect) {
  return a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
}

function carveCorridor(
  b: LevelBuilder,
  ra: GenRoom,
  rc: GenRoom,
  wd: number,
  p: SectorParams,
  exitRoom: GenRoom,
  touchesExit: boolean,
  out: Segment[],
  rng: Rng,
) {
  const a = rectCenter(ra);
  const c = rectCenter(rc);
  const off = Math.floor((wd - 1) / 2);
  const plan = (hFirst: boolean): Segment[] => {
    const bend = hFirst ? { x: c.x, y: a.y } : { x: a.x, y: c.y };
    const s1 = seg(a, bend);
    const s2 = seg(bend, c);
    return [s1, s2];
  };
  const seg = (from: { x: number; y: number }, to: { x: number; y: number }): Segment => {
    const horizontal = from.y === to.y;
    const x0 = Math.min(from.x, to.x) - off;
    const y0 = Math.min(from.y, to.y) - off;
    return {
      x: x0,
      y: y0,
      w: Math.abs(to.x - from.x) + wd,
      h: Math.abs(to.y - from.y) + wd,
      horizontal,
    };
  };
  const guard: Rect = { x: exitRoom.x - 1, y: exitRoom.y - 1, w: exitRoom.w + 2, h: exitRoom.h + 2 };
  const first = rng.chance(0.5);
  let segs = plan(first);
  if (!touchesExit && segs.some((s) => intersects(s, guard))) {
    const other = plan(!first);
    if (!other.some((s) => intersects(s, guard))) segs = other;
  }
  for (const s of segs) {
    for (let y = s.y; y < s.y + s.h; y++)
      for (let x = s.x; x < s.x + s.w; x++) {
        if (x < 1 || y < 1 || x > b.w - 2 || y > b.h - 2) continue;
        const i = b.idx(x, y);
        if (b.tiles[i] !== Tile.FLOOR) b.setFloor(x, y, p.corridorSurface);
        b.lane[i] = 1;
      }
    if (s.w > wd || s.h > wd) out.push(s);
  }
}

function forTemplate(room: GenRoom, fn: (ch: string, x: number, y: number) => void) {
  const t = room.template as AnchorTemplate;
  t.rows.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) fn(row[tx] as string, room.x + tx, room.y + ty);
  });
}

function stampTemplateTiles(b: LevelBuilder, room: GenRoom) {
  forTemplate(room, (ch, x, y) => {
    const i = b.idx(x, y);
    if (ch === '#') {
      if (!b.lane[i]) b.setWall(x, y);
      return;
    }
    const s = SURFACE_CHARS[ch];
    if (s !== undefined) b.setFloor(x, y, s);
  });
}

function stampTemplateProps(b: LevelBuilder, room: GenRoom) {
  const t = room.template as AnchorTemplate;
  forTemplate(room, (ch, x, y) => {
    const kind = PROP_CHARS[ch];
    if (kind) b.addProp(kind, x, y, b.faceAwayFromWall(x, y));
    const li = '1234'.indexOf(ch);
    const tl = li >= 0 ? t.lights[li] : undefined;
    if (tl) {
      const recipe = LIGHT_RECIPES[tl.kind];
      b.lights.push({
        kind: tl.kind,
        x: x + 0.5,
        y: recipe.y[1],
        z: y + 0.5,
        color: PALETTE[tl.color],
        intensity: recipe.intensity[1],
        radius: recipe.radius[1],
        flicker: tl.flicker,
        rot: 0,
      });
    }
  });
}

// ---------------------------------------------------------------- props

const wallSide = (b: LevelBuilder, x: number, y: number) =>
  DIR4.some(([dx, dy]) => b.tile(x + dx, y + dy) === Tile.WALL);
const wallCount = (b: LevelBuilder, x: number, y: number) =>
  DIR4.reduce((n, [dx, dy]) => n + (b.tile(x + dx, y + dy) === Tile.WALL ? 1 : 0), 0);

/** Free room cells (not corridor lanes) of a room. */
function roomCells(
  b: LevelBuilder,
  room: Rect,
  filter: (x: number, y: number) => boolean,
): [number, number][] {
  const out: [number, number][] = [];
  for (let y = room.y; y < room.y + room.h; y++)
    for (let x = room.x; x < room.x + room.w; x++) {
      const i = b.idx(x, y);
      if (b.tiles[i] !== Tile.FLOOR || b.lane[i] || b.occupied[i]) continue;
      if (filter(x, y)) out.push([x, y]);
    }
  return out;
}

function decorate(
  b: LevelBuilder,
  rooms: GenRoom[],
  roles: Roles,
  leafRooms: Set<number>,
  p: SectorParams,
  theme: SectorTheme,
  depth: number,
  rng: Rng,
) {
  const staging = theme === 'stacks' && depth >= STACKS_SCALING.stagingDepth;
  const stagingWeight = staging ? Math.min(0.5, 0.15 + (depth - STACKS_SCALING.stagingDepth) * 0.05) : 0;
  const plain = rooms.filter((r) => !r.template);

  // camera posts in corners
  const posts = rng.int(p.cameraPosts[0], p.cameraPosts[1]);
  let placed = 0;
  for (const room of rng.shuffle(plain.filter((r) => r.id !== roles.start))) {
    if (placed >= posts) break;
    const corners = rng.shuffle(roomCells(b, room, (x, y) => wallCount(b, x, y) >= 2));
    for (const [x, y] of corners) {
      if (b.addProp('camera_post', x, y, b.faceAwayFromWall(x, y))) {
        placed++;
        break;
      }
    }
  }

  for (const room of plain) {
    const st = room.style;
    // telescreens on walls facing the room
    if (rng.chance(theme === 'tenement' ? 0.45 : 0.3)) {
      for (const [x, y] of rng.shuffle(roomCells(b, room, (x, y) => wallCount(b, x, y) === 1)).slice(0, 6))
        if (b.addProp('telescreen', x, y, b.faceAwayFromWall(x, y))) break;
    }
    // clutter along the walls
    const side = rng.shuffle(roomCells(b, room, (x, y) => wallSide(b, x, y)));
    const extra = leafRooms.has(room.id) && room.id !== roles.exit && room.id !== roles.start ? 0.18 : 0;
    const n = Math.round(side.length * (st.density + extra));
    for (const [x, y] of side.slice(0, n)) {
      let kind: PropKind = rng.pick(st.clutter);
      if (staging && rng.chance(stagingWeight)) kind = rng.chance(0.5) ? 'plywood_flat' : 'scaffold';
      if (extra > 0 && rng.chance(0.5)) kind = rng.chance(0.25) ? 'barrel_red' : 'crate';
      if (b.addProp(kind, x, y, b.faceAwayFromWall(x, y)) && kind === 'crate' && rng.chance(0.3)) {
        // a red barrel parked next to a crate, as one does
        const [dx, dy] = rng.pick(DIR4);
        if (
          wallSide(b, x + dx, y + dy) &&
          b.roomOf[b.idx(x + dx, y + dy)] === room.id &&
          !b.lane[b.idx(x + dx, y + dy)]
        )
          b.addProp('barrel_red', x + dx, y + dy, 0);
      }
    }
    // islands in big rooms so halls are not empty
    const area = room.w * room.h;
    if (area >= 80) {
      const inner = rng.shuffle(roomCells(b, room, (x, y) => !wallSide(b, x, y)));
      const islands = Math.floor(area / 45);
      let made = 0;
      for (const [x, y] of inner) {
        if (made >= islands) break;
        const kind: PropKind =
          staging && rng.chance(0.5) ? 'scaffold' : rng.pick(ISLAND_KINDS[st.zone] ?? DEFAULT_ISLAND);
        if (!b.addProp(kind, x, y, rng.int(0, 3))) continue;
        made++;
        // grow a small cluster
        for (let k = rng.int(0, 2); k > 0; k--) {
          const [dx, dy] = rng.pick(DIR4);
          if (b.roomOf[b.idx(x + dx, y + dy)] === room.id)
            b.addProp(kind === 'pipe' ? 'pipe' : rng.pick(st.clutter), x + dx, y + dy, rng.int(0, 3));
        }
      }
    }
    // a few loose non-solid bits
    for (const [x, y] of rng.shuffle(roomCells(b, room, () => true)).slice(0, Math.floor(area / 30)))
      if (rng.chance(0.5)) b.addProp(rng.chance(0.7) ? 'rubble' : 'cable_spool', x, y, rng.int(0, 3));
  }

  // red barrels scattered for good measure
  let reds = b.props.filter((pr) => pr.kind === 'barrel_red').length;
  const wantRed = rng.int(4, 8);
  for (const room of rng.shuffle([...plain])) {
    if (reds >= wantRed) break;
    if (room.id === roles.start) continue;
    const cells = rng.shuffle(roomCells(b, room, (x, y) => wallSide(b, x, y)));
    for (const [x, y] of cells.slice(0, 4))
      if (b.addProp('barrel_red', x, y, 0)) {
        reds++;
        break;
      }
  }
}

const DEFAULT_ISLAND: readonly PropKind[] = ['crate', 'barrel'];
const ISLAND_KINDS: Record<string, readonly PropKind[]> = {
  foundry: ['pipe', 'pipe', 'scaffold', 'crate', 'barrel'],
  vault: ['crate', 'locker', 'cart', 'terminal'],
  flooded: ['pipe', 'barrel', 'rubble'],
  street: ['dumpster', 'scaffold', 'crate', 'barrel'],
  alley: ['dumpster', 'barrel', 'crate'],
  tenement: ['table', 'crate', 'locker', 'cart'],
  shaft: ['crate', 'scaffold', 'pipe', 'barrel'],
};

// ---------------------------------------------------------------- lights

function pickFlicker(rng: Rng): LevelLight['flicker'] {
  return rng.weighted(FLICKER_WEIGHTS, ([, w]) => w)[0];
}

const WALL_MOUNTED = new Set<LevelLight['kind']>(['tube', 'sign', 'crt', 'emergency']);

function makeLight(b: LevelBuilder, kind: LevelLight['kind'], x: number, y: number, rng: Rng): LevelLight {
  const r = LIGHT_RECIPES[kind];
  let lx = x + 0.5;
  let lz = y + 0.5;
  let rot = 0;
  if (WALL_MOUNTED.has(kind)) {
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = DIR4[k] as readonly [number, number];
      if (b.tile(x + dx, y + dy) === Tile.WALL) {
        lx += dx * 0.35;
        lz += dy * 0.35;
        rot = k % 2 === 0 ? 0 : 1;
        break;
      }
    }
  }
  return {
    kind,
    x: r2(lx),
    y: r2(rng.range(r.y[0], r.y[1])),
    z: r2(lz),
    color: PALETTE[rng.pick(r.colors)],
    intensity: r2(rng.range(r.intensity[0], r.intensity[1])),
    radius: r2(rng.range(r.radius[0], r.radius[1])),
    flicker: pickFlicker(rng),
    rot,
  };
}

function light(b: LevelBuilder, rooms: GenRoom[], segments: Segment[], p: SectorParams, rng: Rng) {
  const used = new Set<number>(b.lights.map((l) => b.idx(Math.floor(l.x), Math.floor(l.z))));
  const tooClose = (x: number, y: number, d: number) =>
    b.lights.some((l) => Math.abs(l.x - (x + 0.5)) < d && Math.abs(l.z - (y + 0.5)) < d);
  for (const room of rooms) {
    if (b.lights.length >= MAX_LIGHTS) return;
    const area = room.w * room.h;
    const have = room.template ? room.template.lights.length : 0;
    const n = Math.min(4, Math.max(1, Math.round(area / 45) + rng.int(0, 1))) - have;
    for (let k = 0; k < n && b.lights.length < MAX_LIGHTS; k++) {
      const kind = rng.pick(room.style.lights);
      const wallMounted = WALL_MOUNTED.has(kind);
      const cells = rng.shuffle(
        roomCells(b, room, (x, y) => (wallMounted ? wallSide(b, x, y) : !wallSide(b, x, y))),
      );
      const cell = cells.find(([x, y]) => !used.has(b.idx(x, y)) && !tooClose(x, y, 3.5)) ?? cells[0];
      if (!cell) continue;
      const [x, y] = cell;
      if (kind === 'barrel_fire') b.addProp('barrel', x, y, 0);
      used.add(b.idx(x, y));
      b.lights.push(makeLight(b, kind, x, y, rng));
    }
  }
  for (const s of segments) {
    const len = s.horizontal ? s.w : s.h;
    for (let d = 3; d < len - 1 && b.lights.length < MAX_LIGHTS; d += CORRIDOR_LIGHT_STEP) {
      // light on the edge of the lane, next to its wall where there is one
      const x = s.horizontal ? s.x + d : s.x;
      const y = s.horizontal ? s.y : s.y + d;
      if (!b.isFloor(x, y) || (b.roomOf[b.idx(x, y)] ?? -1) >= 0 || tooClose(x, y, 4)) continue;
      b.lights.push(makeLight(b, rng.pick(p.corridorLights), x, y, rng));
    }
  }
}

// ---------------------------------------------------------------- spawns

function populate(
  b: LevelBuilder,
  rooms: GenRoom[],
  roles: Roles,
  theme: SectorTheme,
  p: SectorParams,
  sc: { x: number; y: number },
  rng: Rng,
) {
  const reach = b.reach(sc.x, sc.y);
  const taken = new Uint8Array(b.w * b.h);
  // cell centres at least R + 0.5 m away, so the jitter below cannot bring a spawn closer than R
  const clear2 = (SPAWN_CLEAR_RADIUS + 0.5) ** 2;
  const ok = (x: number, y: number) => {
    if (!b.inside(x, y)) return false;
    const i = b.idx(x, y);
    if (reach[i] === -1 || taken[i]) return false;
    return (x - sc.x) ** 2 + (y - sc.y) ** 2 >= clear2;
  };
  let pack = 0;
  const target = rng.int(p.spawnTotal[0], p.spawnTotal[1]);
  const enemy = (): EnemyKind => rng.weighted(p.enemies, ([, w]) => w)[0];

  /** Puts `kinds` around a cell of the room, nearest free cells first. */
  const place = (
    room: Rect & { id: number },
    kinds: { kind: EnemyKind; elite: boolean }[],
    seed?: [number, number],
  ) => {
    const cells = roomCells(b, room, ok);
    const actualCount = seed ? Math.min(kinds.length, cells.length) : kinds.length;
    if (actualCount === 0 || cells.length < actualCount) return 0;
    const chosen = kinds.slice(0, actualCount);
    const inner = cells.filter(([x, y]) => !wallSide(b, x, y) && !b.lane[b.idx(x, y)]);
    const [cx, cy] = seed ?? rng.pick(inner.length > 0 ? inner : cells);
    cells.sort(
      (u, v) =>
        (u[0] - cx) ** 2 + (u[1] - cy) ** 2 - ((v[0] - cx) ** 2 + (v[1] - cy) ** 2) ||
        u[1] - v[1] ||
        u[0] - v[0],
    );
    chosen.forEach((k, j) => {
      const [x, y] = cells[j] as [number, number];
      taken[b.idx(x, y)] = 1;
      b.spawns.push({
        kind: k.kind,
        x: r2(x + 0.5 + rng.range(-0.2, 0.2)),
        z: r2(y + 0.5 + rng.range(-0.2, 0.2)),
        pack,
        room: room.id,
        elite: k.elite,
      });
    });
    pack++;
    return chosen.length;
  };

  // the elite or boss room before the exit
  const eliteRoom = rooms[roles.elite] as GenRoom;
  const ec = rectCenter(eliteRoom);
  if (theme === 'foundry') {
    const escort = Array.from({ length: rng.int(3, 4) }, () => ({ kind: rng.pick(p.escorts), elite: false }));
    const n = place(eliteRoom, [{ kind: 'understudy', elite: true }, ...escort], [ec.x, ec.y]);
    if (n === 0) throw new LevelGenError('boss room has no space');
  } else {
    const size = rng.int(Math.max(4, p.packSize[0]), Math.max(5, p.packSize[1]));
    const leaders = rng.int(1, 2);
    const kinds = Array.from({ length: size }, (_, j) =>
      j < leaders ? { kind: rng.pick(p.escorts.slice(0, 2)), elite: true } : { kind: enemy(), elite: false },
    );
    if (place(eliteRoom, kinds, [ec.x, ec.y]) === 0) throw new LevelGenError('elite room has no space');
  }

  // anchor rooms: their spawn marks form one pack
  for (const room of rooms) {
    if (!room.template) continue;
    const marks: [number, number, boolean][] = [];
    forTemplate(room, (ch, x, y) => {
      if ((ch === 'e' || ch === 'E') && ok(x, y) && !b.solid[b.idx(x, y)]) marks.push([x, y, ch === 'E']);
    });
    if (marks.length < 3) continue;
    for (const [x, y, elite] of marks.slice(0, 9)) {
      taken[b.idx(x, y)] = 1;
      b.spawns.push({
        kind: elite ? rng.pick(p.escorts) : enemy(),
        x: x + 0.5,
        z: y + 0.5,
        pack,
        room: room.id,
        elite,
      });
    }
    pack++;
  }

  // the rest by packs into combat rooms, bigger rooms more often
  const packsIn = new Map<number, number>();
  const candidates = rooms.filter((r) => r.id !== roles.start && r.id !== roles.exit && r.id !== roles.elite);
  let guard = 0;
  while (b.spawns.length < target && guard++ < 200) {
    const open = candidates.filter(
      (r) => (packsIn.get(r.id) ?? 0) < (r.w * r.h >= 70 ? 2 : 1) - (r.template ? 1 : 0),
    );
    if (open.length === 0) break;
    const room = rng.weighted(open, (r) => r.w * r.h);
    packsIn.set(room.id, (packsIn.get(room.id) ?? 0) + 1);
    const left = Math.min(target, MAX_SPAWNS) - b.spawns.length;
    const size = Math.min(Math.max(3, left), rng.int(p.packSize[0], p.packSize[1]));
    const elitePack = rng.chance(0.25);
    const kinds = Array.from({ length: size }, (_, j) => ({ kind: enemy(), elite: elitePack && j === 0 }));
    place(room, kinds);
  }
  if (b.spawns.length > MAX_SPAWNS) b.spawns.length = MAX_SPAWNS;
}
