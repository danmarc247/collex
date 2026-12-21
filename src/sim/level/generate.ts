import { createNoise2D } from 'simplex-noise';
import { linear, stepped } from '../curves';
import type { SpeciesSpec } from '../enemies/ecology';
import { TILESET_ECOLOGIES, type TilesetEcology } from '../enemies/ecology';
import { sectorEcology } from '../enemies/tilesets';
import { hexToWorld, worldToHex } from '../hex';
import type { Rng } from '../rng';
import { createRng, deriveSeed } from '../rng';
import { SpatialIndex2D } from '../spatial/flatbushIndex';
import type { Rect } from './builder';
import { DIR4, LevelBuilder, r2, rectCenter } from './builder';
import { applyLabyrinthInteriors, labyrinthActive, labyrinthRooms } from './labyrinth';
import type { PlacementPrecomputed } from './placement';
import {
  blockWorldSeed,
  computeBannedCells,
  densityRange,
  densityStep,
  eliteEvery,
  fastReach,
  PlacementError,
  packRadius,
  placeEnemies,
  progressBand,
  roleSpecies,
  roomSlots,
  stampCells,
  stampedAroundAtLeast,
  stampHalo,
  swarmCap,
} from './placement';
import type { PackRole, TemplateId } from './placementTuning';
import {
  AREA_TOP_UP,
  DEPTH_EXTRA_EVERY,
  DEPTH_EXTRA_MAX,
  ESCORT_RADIUS,
  OPENING_PROGRESS,
  PACK_SEED_GAP,
  ROOM_TEMPLATE_WEIGHTS,
  TEMPLATES,
} from './placementTuning';
import type { Level, LevelLight, PropKind, Room } from './schema';
import { Surface, Tile } from './schema';
import type { AnchorTemplate } from './templates';
import { ANCHORS, PROP_CHARS, SURFACE_CHARS, templateSize } from './templates';
import type { RoomStyle, SectorParams, SectorTheme } from './tuning';
import {
  BUILD_136_DENSITY_PER_100,
  CORRIDOR_LIGHT_STEP,
  FLICKER_WEIGHTS,
  LIGHT_RECIPES,
  MAX_LIGHTS,
  MAX_SPAWNS,
  PALETTE,
  SECTOR_PARAMS,
  STACKS_SCALING,
} from './tuning';

// Cache imported enum values once at module load to avoid Vitest getter overhead in tight grid loops.
const TILE_VOID = Tile.VOID;
const TILE_FLOOR = Tile.FLOOR;
const TILE_WALL = Tile.WALL;
const SURF_FLOODED = Surface.FLOODED;
const SURF_GRATE = Surface.GRATE;
const SURF_PLYWOOD = Surface.PLYWOOD;
const C_PACK_SEED_GAP = PACK_SEED_GAP;
const C_ESCORT_RADIUS = ESCORT_RADIUS;

function fastHexDist(c1: number, r1: number, c2: number, r2: number): number {
  const q1 = c1 - ((r1 - (r1 & 1)) >> 1);
  const q2 = c2 - ((r2 - (r2 & 1)) >> 1);
  const dq = q1 - q2;
  const dr = r1 - r2;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) * 0.5;
}

/** Thrown when one attempt cannot produce a sector; the caller retries with a derived seed. */
export class LevelGenError extends Error {}

/** Creates a deterministic 2D simplex noise sampler seeded from `rng`. */
export function createSimplexNoise2D(rng: Rng): (x: number, y: number) => number {
  return createNoise2D(() => rng.next());
}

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

/** Plywood floor share of a Stacks floor: 0 before the staging depth, then it grows per floor up to the cap. */
export function stacksPlywood(depth: number): number {
  const s = STACKS_SCALING;
  if (depth < s.stagingDepth) return 0;
  return Math.min(s.maxPlywood, linear(0, s.plywoodPerDepth, depth - s.stagingDepth + 1));
}

/** Theme parameters with the endless-floor scaling applied. */
export function sectorParams(theme: SectorTheme, depth: number): SectorParams {
  const base = SECTOR_PARAMS[theme];
  // spawn totals follow the density curve of enemy placement (placementTuning.ts)
  if (theme !== 'stacks') return { ...base, spawnTotal: densityRange(theme, depth) };
  const s = STACKS_SCALING;
  const step = stepped(0, 1, depth, s.packStepDepth);
  // growing-sectors: floor 0 at the base side, every deeper floor at the capped side
  const size = depth >= 1 ? s.cappedSize : base.size;
  return {
    ...base,
    size,
    spawnTotal: densityRange(theme, depth),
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

/** Fast 2-octave fBm over Simplex 2D noise for full-grid macro drainage passes. */
function fbm2(noise: (x: number, y: number) => number, x: number, y: number, freq: number): number {
  return 0.65 * noise(x * freq, y * freq) + 0.35 * noise(x * freq * 2.03 + 17.3, y * freq * 2.03 - 9.1);
}

/** Domain-warped fBm over Simplex 2D noise: warps coordinates for sweeping macro terrain & drainage contours. */
function warpedFbm(
  noise: (x: number, y: number) => number,
  x: number,
  y: number,
  freq: number,
  warpAmp = 6.5,
): number {
  const wf = freq * 0.65;
  const wx = noise(x * wf + 53.1, y * wf - 29.7) * warpAmp;
  const wy = noise(x * wf - 41.9, y * wf + 67.3) * warpAmp;
  return fbm2(noise, x + wx, y + wy, freq);
}

/** Maps elevation + moisture noise into logical drainage/surface bands (flooded basins -> grates -> dry slabs). */
function surfaceFromNoise(elev: number, moisture: number, baseSurface: number, allowGrate: boolean): number {
  if (elev < -0.26 && moisture > 0.06) return SURF_FLOODED;
  if (allowGrate && elev < -0.08 && moisture > 0.2) return SURF_GRATE;
  return baseSurface;
}

/**
 * Stamps macro-scale terrain features (domain-warped clearings, organic room aprons, elevation ridges
 * and continuous drainage/surface contours) using Simplex 2D noise directly onto the hex grid before
 * `b.enclose()` seals all playable edges with crisp walls.
 */
function applyMacroTopology(
  b: LevelBuilder,
  layout: MapLayout,
  rooms: readonly GenRoom[],
  baseSurface: number,
  allowGrate: boolean,
  noise: (x: number, y: number) => number,
  _rng: Rng,
): void {
  const size = b.w;
  const tiles = b.tiles;
  const surface = b.surface;
  const lane = b.lane;
  const roomOf = b.roomOf;
  const cx = size * 0.5;
  const cy = size * 0.5;
  // Softly scale noise frequency so larger 200+ cell maps keep sweeping macro-scale contours.
  const freqScale = Math.max(0.65, Math.min(1.0, 148 / size));

  if (layout === 'prairie') {
    // Domain-warped fBm elevation + radial falloff expanse with natural monolith ridges & drainage basins.
    const roomPadIndex = SpatialIndex2D.fromBoxes(
      rooms.map((r) => ({ minX: r.x - 2, minY: r.y - 2, maxX: r.x + r.w + 1, maxY: r.y + r.h + 1 })),
    );
    const maxR = size * 0.45;
    const elevFreq = 0.036 * freqScale;
    const moistFreq = 0.044 * freqScale;
    for (let y = 3; y < size - 3; y++) {
      const dy = y - cy;
      const rowOff = y * size;
      for (let x = 3; x < size - 3; x++) {
        const i = rowOff + x;
        if (tiles[i] !== TILE_VOID) continue;
        const falloff = Math.hypot(x - cx, dy) / maxR;
        if (falloff > 1.24) continue;
        const elev = warpedFbm(noise, x, y, elevFreq, 7.5);
        if (falloff - elev * 0.22 >= 1.0) continue;
        // Natural high-elevation ridges stay solid monolith cover islands (never blocking rooms or corridors).
        if (elev > 0.34 && !lane[i] && !roomPadIndex.collidesBox(x, y, x, y)) continue;
        tiles[i] = TILE_FLOOR;
        surface[i] =
          elev < -0.08
            ? surfaceFromNoise(elev, fbm(noise, x + 113, y - 71, moistFreq), baseSurface, allowGrate)
            : baseSurface;
      }
    }
  } else if (layout === 'spoke_ring') {
    // Two concentric hex ring-roads + 6 radial spoke avenues converging on a central vault arena.
    const rInner = size * 0.21;
    const rOuter = size * 0.37;
    const ringW = 3.4;
    const elevFreq = 0.042 * freqScale;
    const moistFreq = 0.048 * freqScale;
    const sectorAng = Math.PI / 3;
    for (let y = 3; y < size - 3; y++) {
      const dy = y - cy;
      const rowOff = y * size;
      for (let x = 3; x < size - 3; x++) {
        const dx = x - cx;
        const d = Math.hypot(dx, dy);
        if (d > rOuter + ringW + 2) continue;
        const onRing = d < 9.0 || Math.abs(d - rInner) < ringW || Math.abs(d - rOuter) < ringW;
        let onSpoke = false;
        if (!onRing && d < rOuter + ringW) {
          const ang = ((Math.atan2(dy, dx) % sectorAng) + sectorAng) % sectorAng;
          onSpoke = Math.min(ang, sectorAng - ang) * d < 2.3;
        }
        if (onRing || onSpoke) {
          const i = rowOff + x;
          const elev = warpedFbm(noise, x, y, elevFreq, 5.0);
          tiles[i] = TILE_FLOOR;
          surface[i] =
            elev < -0.08
              ? surfaceFromNoise(elev, fbm(noise, x + 97, y - 53, moistFreq), baseSurface, allowGrate)
              : baseSurface;
        }
      }
    }
  } else if (layout === 'cave') {
    // Organic domain-warped fBm cavern chambers with natural flooded basins & damp rock edges.
    const elevFreq = 0.085 * freqScale;
    const moistFreq = 0.075 * freqScale;
    for (const r of rooms) {
      if (r.template) continue;
      const rc = rectCenter(r);
      const rad = Math.max(r.w, r.h) * 0.56;
      const rSurf = r.style.surface;
      const y0 = Math.max(3, r.y - 3);
      const y1 = Math.min(size - 3, r.y + r.h + 3);
      const x0 = Math.max(3, r.x - 3);
      const x1 = Math.min(size - 3, r.x + r.w + 3);
      for (let y = y0; y < y1; y++) {
        const dy = y - rc.y;
        const rowOff = y * size;
        for (let x = x0; x < x1; x++) {
          const d = Math.hypot(x - rc.x, dy);
          const elev = warpedFbm(noise, x, y, elevFreq, 3.5);
          if (d < rad + elev * 3.8) {
            const i = rowOff + x;
            tiles[i] = TILE_FLOOR;
            surface[i] =
              elev < -0.08
                ? surfaceFromNoise(elev, fbm(noise, x + 61, y - 41, moistFreq), rSurf, allowGrate)
                : rSurf;
          }
        }
      }
    }
  } else if (layout === 'courtyard') {
    // Domain-warped central civic plaza clearing with elevated monolith plinths and drainage troughs.
    const roomPadIndex = SpatialIndex2D.fromBoxes(
      rooms.map((r) => ({ minX: r.x - 2, minY: r.y - 2, maxX: r.x + r.w + 1, maxY: r.y + r.h + 1 })),
    );
    const plazaR = size * 0.24;
    const elevFreq = 0.04 * freqScale;
    const moistFreq = 0.046 * freqScale;
    for (let y = 3; y < size - 3; y++) {
      const dy = y - cy;
      const rowOff = y * size;
      for (let x = 3; x < size - 3; x++) {
        const i = rowOff + x;
        if (tiles[i] !== TILE_VOID) continue;
        const d = Math.hypot(x - cx, dy);
        if (d > plazaR * 1.28) continue;
        const elev = warpedFbm(noise, x, y, elevFreq, 6.0);
        if (d >= plazaR * (1 + elev * 0.22)) continue;
        if (elev > 0.36 && !lane[i] && !roomPadIndex.collidesBox(x, y, x, y)) continue;
        tiles[i] = TILE_FLOOR;
        surface[i] =
          elev < -0.08
            ? surfaceFromNoise(elev, fbm(noise, x + 79, y - 43, moistFreq), baseSurface, allowGrate)
            : baseSurface;
      }
    }
  } else if (layout === 'catwalk_islands') {
    // Organic elevated island aprons around chambers with grated/flooded perimeter contours.
    const elevFreq = 0.075 * freqScale;
    const moistFreq = 0.065 * freqScale;
    const fallbackSurf = allowGrate ? SURF_GRATE : baseSurface;
    for (const r of rooms) {
      if (r.template) continue;
      const rc = rectCenter(r);
      const rad = Math.max(r.w, r.h) * 0.54;
      const y0 = Math.max(3, r.y - 2);
      const y1 = Math.min(size - 3, r.y + r.h + 2);
      const x0 = Math.max(3, r.x - 2);
      const x1 = Math.min(size - 3, r.x + r.w + 2);
      for (let y = y0; y < y1; y++) {
        const dy = y - rc.y;
        const rowOff = y * size;
        for (let x = x0; x < x1; x++) {
          const i = rowOff + x;
          if (tiles[i] !== TILE_VOID) continue;
          const d = Math.hypot(x - rc.x, dy);
          const elev = warpedFbm(noise, x, y, elevFreq, 3.0);
          if (d < rad + elev * 2.6) {
            tiles[i] = TILE_FLOOR;
            surface[i] =
              elev < -0.08
                ? surfaceFromNoise(elev, fbm(noise, x + 37, y - 83, moistFreq), fallbackSurf, allowGrate)
                : fallbackSurf;
          }
        }
      }
    }
  }

  // Macro drainage & elevation surface contours across all carved floor cells (preserves anchor templates & plywood).
  const isTemplateRoom = new Uint8Array(rooms.length);
  for (let i = 0; i < rooms.length; i++) if (rooms[i]?.template) isTemplateRoom[i] = 1;
  const contourFreq = 0.032 * freqScale;
  const moistFreq = 0.042 * freqScale;
  for (let y = 2; y < size - 2; y++) {
    const rowOff = y * size;
    for (let x = 2; x < size - 2; x++) {
      const i = rowOff + x;
      if (tiles[i] !== TILE_FLOOR) continue;
      const cur = surface[i] as number;
      if (cur === SURF_PLYWOOD) continue;
      const rid = roomOf[i] as number;
      if (rid >= 0 && isTemplateRoom[rid]) continue;
      const elev = fbm2(noise, x, y, contourFreq);
      if (elev >= -0.1) continue;
      const moist = noise((x + 131) * moistFreq, (y - 59) * moistFreq);
      const next = surfaceFromNoise(elev, moist, cur, allowGrate);
      if (next !== cur) surface[i] = next;
    }
  }
}

/** Root seed of one sector attempt; every generation stream derives from it. */
export function sectorSeed(theme: SectorTheme, seed: number, depth: number): number {
  return deriveSeed(deriveSeed(seed, `theme:${theme}`), `depth:${depth}`);
}

/** One attempt at a sector. Pure: same theme, seed and depth give the same level. */
export function generateSector(
  theme: SectorTheme,
  seed: number,
  depth: number,
  sizeOverride?: number,
  ecologyId?: string,
): Level {
  const levelSeed = sectorSeed(theme, seed, depth);
  const rLayout = createRng(deriveSeed(levelSeed, 'layout'));
  const rDeco = createRng(deriveSeed(levelSeed, 'decoration'));
  const rSpawn = createRng(deriveSeed(levelSeed, 'spawns'));
  const rLight = createRng(deriveSeed(levelSeed, 'lights'));
  const layout = rLayout.pick(MAP_LAYOUTS);
  const baseParams = sectorParams(theme, depth);
  const p = applyLayoutParams(
    sizeOverride !== undefined ? { ...baseParams, size: sizeOverride } : baseParams,
    layout,
  );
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
  const plywood = theme === 'stacks' ? stacksPlywood(depth) : 0;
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
  applyMacroTopology(b, layout, rooms, p.corridorSurface, theme !== 'tenement', noise, rLayout);
  // Cellular cave interiors for some combat chambers (own RNG streams, see labyrinth.ts).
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
    b.reserve(c.x, c.y, room.kind === 'corridor' || room.kind === 'elite' || room.kind === 'boss' ? 0 : 1);
  }
  b.stations.push({ kind: 'exit', x: exit.x, z: exit.z, rot: 0 });

  // 6. Props, lights, spawns
  const leafRooms = new Set(
    rooms.filter((r) => links.filter((l) => l[0] === r.id || l[1] === r.id).length === 1).map((r) => r.id),
  );
  for (const room of rooms) if (room.template) stampTemplateProps(b, room);
  decorate(b, rooms, roles, leafRooms, p, theme, depth, rDeco);
  light(b, rooms, segments, p, rLight);
  try {
    const precomputed: PlacementPrecomputed = {};
    const ecology = ecologyId ? TILESET_ECOLOGIES[ecologyId] : undefined;
    placeEnemies({ b, rooms, links, roles, theme, seed, depth, rng: rSpawn, precomputed, ecology });
    topUpAreaSpawns(b, rooms, roles, theme, seed, depth, rSpawn, precomputed, ecology);
  } catch (e) {
    if (e instanceof PlacementError) throw new LevelGenError(e.message);
    throw e;
  }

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
  const minEliteArea = theme === 'foundry' ? 90 : 56;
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
      if (dist2(s, er) < 24 * 24) continue;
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
  const centers = rooms.map((r) => rectCenter(r));
  const index = SpatialIndex2D.fromPoints(centers);
  for (let a = 0; a < rooms.length; a++) {
    if (a === exit) continue;
    const ca = centers[a] as { x: number; y: number };
    const candidates = index.withinRadius(ca.x, ca.y, p.loopReach);
    for (let k = 0; k < candidates.length; k++) {
      const c = candidates[k] as number;
      if (c <= a || c === exit) continue;
      const key = `${a}:${c}`;
      if (has.has(key)) continue;
      if (!rng.chance(p.loopChance)) continue;
      has.add(key);
      links.push([a, c]);
    }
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
  const organicRim = useHexChamber && room.w >= 11 && room.h >= 11;
  const cx = room.x + Math.floor(room.w / 2);
  const cy = room.y + Math.floor(room.h / 2);
  const hexRadius = Math.max(3, Math.floor(Math.min(room.w, room.h) * 0.58));
  const w = b.w;
  const tiles = b.tiles;
  const surface = b.surface;
  const roomOf = b.roomOf;
  for (let y = room.y; y < room.y + room.h; y++) {
    const rowOff = y * w;
    for (let x = room.x; x < room.x + room.w; x++) {
      if (useHexChamber) {
        const d = fastHexDist(x, y, cx, cy);
        const rimJitter = organicRim ? Math.round(noise(x * 0.22 + 19.3, y * 0.22 - 11.7)) : 0;
        const limit = Math.max(hexRadius - 1, hexRadius + rimJitter);
        if (d > limit) continue;
      }
      let s = st.surface;
      if (st.patchAmount > 0 && noise(x * 0.16, y * 0.16) > 1 - st.patchAmount * 2) s = st.patch;
      if (plywood > 0 && ply(x * 0.09, y * 0.09) < -1 + plywood * 2) s = SURF_PLYWOOD;
      const i = rowOff + x;
      tiles[i] = TILE_FLOOR;
      surface[i] = s;
      roomOf[i] = room.id;
    }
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

function countWalls4(tiles: Uint8Array, w: number, h: number, x: number, y: number, i: number): number {
  let n = 0;
  if (y > 0 && tiles[i - w] === TILE_WALL) n++;
  if (x + 1 < w && tiles[i + 1] === TILE_WALL) n++;
  if (y + 1 < h && tiles[i + w] === TILE_WALL) n++;
  if (x > 0 && tiles[i - 1] === TILE_WALL) n++;
  return n;
}

function hasWall4(tiles: Uint8Array, w: number, h: number, x: number, y: number, i: number): boolean {
  return (
    (y > 0 && tiles[i - w] === TILE_WALL) ||
    (x + 1 < w && tiles[i + 1] === TILE_WALL) ||
    (y + 1 < h && tiles[i + w] === TILE_WALL) ||
    (x > 0 && tiles[i - 1] === TILE_WALL)
  );
}

const wallSide = (b: LevelBuilder, x: number, y: number) =>
  x >= 0 && y >= 0 && x < b.w && y < b.h && hasWall4(b.tiles, b.w, b.h, x, y, y * b.w + x);

type RoomCellMode = 'any' | 'wall' | 'inner' | 'single_wall' | 'corner';

/** Free room cells (not corridor lanes) of a room, matching a 4-neighbour wall predicate. */
function roomCellsMode(b: LevelBuilder, room: Rect, mode: RoomCellMode): [number, number][] {
  const out: [number, number][] = [];
  const w = b.w;
  const h = b.h;
  const tiles = b.tiles;
  const lane = b.lane;
  const occupied = b.occupied;
  const x0 = Math.max(0, room.x);
  const y0 = Math.max(0, room.y);
  const x1 = Math.min(w, room.x + room.w);
  const y1 = Math.min(h, room.y + room.h);
  for (let y = y0; y < y1; y++) {
    const rowOff = y * w;
    for (let x = x0; x < x1; x++) {
      const i = rowOff + x;
      if (tiles[i] !== TILE_FLOOR || lane[i] || occupied[i]) continue;
      if (mode === 'any') {
        out.push([x, y]);
      } else if (mode === 'wall') {
        if (hasWall4(tiles, w, h, x, y, i)) out.push([x, y]);
      } else if (mode === 'inner') {
        if (!hasWall4(tiles, w, h, x, y, i)) out.push([x, y]);
      } else if (mode === 'single_wall') {
        if (countWalls4(tiles, w, h, x, y, i) === 1) out.push([x, y]);
      } else {
        if (countWalls4(tiles, w, h, x, y, i) >= 2) out.push([x, y]);
      }
    }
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
    const corners = rng.shuffle(roomCellsMode(b, room, 'corner'));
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
      for (const [x, y] of rng.shuffle(roomCellsMode(b, room, 'single_wall')).slice(0, 6))
        if (b.addProp('telescreen', x, y, b.faceAwayFromWall(x, y))) break;
    }
    // clutter along the walls
    const side = rng.shuffle(roomCellsMode(b, room, 'wall'));
    const extra = leafRooms.has(room.id) && room.id !== roles.exit && room.id !== roles.start ? 0.18 : 0;
    const density = room.id === roles.elite ? Math.min(st.density, 0.15) : st.density + extra;
    const n = Math.round(side.length * density);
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
      const inner = rng.shuffle(roomCellsMode(b, room, 'inner'));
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
    for (const [x, y] of rng.shuffle(roomCellsMode(b, room, 'any')).slice(0, Math.floor(area / 30)))
      if (rng.chance(0.5)) b.addProp(rng.chance(0.7) ? 'rubble' : 'cable_spool', x, y, rng.int(0, 3));
  }

  // red barrels scattered for good measure
  let reds = b.props.filter((pr) => pr.kind === 'barrel_red').length;
  const wantRed = rng.int(4, 8);
  for (const room of rng.shuffle([...plain])) {
    if (reds >= wantRed) break;
    if (room.id === roles.start) continue;
    const cells = rng.shuffle(roomCellsMode(b, room, 'wall'));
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
  const w = b.w;
  const used = new Uint8Array(w * b.h);
  for (const l of b.lights) used[Math.floor(l.z) * w + Math.floor(l.x)] = 1;
  const tooClose = (x: number, y: number, d: number) => {
    const cx = x + 0.5;
    const cz = y + 0.5;
    for (let i = 0; i < b.lights.length; i++) {
      const l = b.lights[i] as LevelLight;
      if (Math.abs(l.x - cx) < d && Math.abs(l.z - cz) < d) return true;
    }
    return false;
  };
  for (const room of rooms) {
    if (b.lights.length >= MAX_LIGHTS) return;
    const area = room.w * room.h;
    const have = room.template ? room.template.lights.length : 0;
    const n = Math.min(4, Math.max(1, Math.round(area / 45) + rng.int(0, 1))) - have;
    for (let k = 0; k < n && b.lights.length < MAX_LIGHTS; k++) {
      const kind = rng.pick(room.style.lights);
      const wallMounted = WALL_MOUNTED.has(kind);
      const cells = rng.shuffle(roomCellsMode(b, room, wallMounted ? 'wall' : 'inner'));
      let cell = cells[0];
      for (let c = 0; c < cells.length; c++) {
        const pt = cells[c] as [number, number];
        if (!used[pt[1] * w + pt[0]] && !tooClose(pt[0], pt[1], 3.5)) {
          cell = pt;
          break;
        }
      }
      if (!cell) continue;
      const [x, y] = cell;
      if (kind === 'barrel_fire') b.addProp('barrel', x, y, 0);
      used[y * w + x] = 1;
      b.lights.push(makeLight(b, kind, x, y, rng));
    }
  }
  for (const s of segments) {
    const len = s.horizontal ? s.w : s.h;
    for (let d = 3; d < len - 1 && b.lights.length < MAX_LIGHTS; d += CORRIDOR_LIGHT_STEP) {
      // light on the edge of the lane, next to its wall where there is one
      const x = s.horizontal ? s.x + d : s.x;
      const y = s.horizontal ? s.y : s.y + d;
      if (!b.isFloor(x, y) || (b.roomOf[y * w + x] ?? -1) >= 0 || tooClose(x, y, 4)) continue;
      b.lights.push(makeLight(b, rng.pick(p.corridorLights), x, y, rng));
    }
  }
}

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
function topUpAreaSpawns(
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

  const eliteCadence = eliteEvery(step);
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
    const template: TemplateId =
      remaining < 10
        ? 'swarm'
        : extraPacks % eliteCadence === 0
          ? 'elite_guard'
          : rng.weighted(ROOM_TEMPLATE_WEIGHTS, (wt) => wt.weight + wt.perStep * step).id;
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

export {
  buildPrologueCorridorLevel,
  createPrologueGuaranteedWhiteDrop,
  PROLOGUE_DEFAULT_SEED,
  PROLOGUE_ZONE_ID,
} from './prologueCorridor';
