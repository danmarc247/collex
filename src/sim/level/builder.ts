import { HEX_DIRS, HEX_ROW, HEX_W, hexDistance, hexToWorld } from '../core';
import { round2 } from '../math/rounding';
import type { Level, LevelLight, Prop, PropKind, Room, Spawn, Station, Theme } from './schema';
import { GENERATOR_VERSION, Tile } from './schema';
import type { SurfaceId } from './tuning';
import { PROP_RULES } from './tuning';

const TILE_VOID = Tile.VOID;
const TILE_FLOOR = Tile.FLOOR;
const TILE_WALL = Tile.WALL;
const EVEN_DIRS = HEX_DIRS[0] as readonly (readonly [number, number])[];
const ODD_DIRS = HEX_DIRS[1] as readonly (readonly [number, number])[];
const HEX_W_OFF = HEX_W * 0.65;
const HEX_ROW_OFF = HEX_ROW * 0.65;

export const DIR4: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const rectCenter = (r: Rect) => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });

/**
 * Mutable grid plus the object lists of a level under construction. Cell flags:
 * `solid` (a solid prop stands here), `keep` (no solid prop may go here), `lane` (corridor cell),
 * `roomOf` (generated room id or -1).
 */
export class LevelBuilder {
  readonly tiles: Uint8Array;
  readonly surface: Uint8Array;
  readonly solid: Uint8Array;
  readonly occupied: Uint8Array;
  readonly keep: Uint8Array;
  readonly lane: Uint8Array;
  readonly roomOf: Int16Array;
  readonly rooms: Room[] = [];
  readonly links: [number, number][] = [];
  readonly props: Prop[] = [];
  readonly lights: LevelLight[] = [];
  readonly spawns: Spawn[] = [];
  readonly stations: Station[] = [];

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    const n = w * h;
    this.tiles = new Uint8Array(n);
    this.surface = new Uint8Array(n);
    this.solid = new Uint8Array(n);
    this.occupied = new Uint8Array(n);
    this.keep = new Uint8Array(n);
    this.lane = new Uint8Array(n);
    this.roomOf = new Int16Array(n).fill(-1);
  }

  inside(cx: number, cy: number) {
    return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h;
  }
  idx(cx: number, cy: number) {
    return cy * this.w + cx;
  }
  tile(cx: number, cy: number): number {
    return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h
      ? (this.tiles[cy * this.w + cx] as number)
      : TILE_VOID;
  }
  isFloor(cx: number, cy: number) {
    return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h && this.tiles[cy * this.w + cx] === TILE_FLOOR;
  }
  /** Floor without a solid prop. */
  walkable(cx: number, cy: number) {
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return false;
    const i = cy * this.w + cx;
    return this.tiles[i] === TILE_FLOOR && this.solid[i] === 0;
  }

  setFloor(cx: number, cy: number, surface: SurfaceId) {
    const i = cy * this.w + cx;
    this.tiles[i] = TILE_FLOOR;
    this.surface[i] = surface;
  }
  setWall(cx: number, cy: number) {
    const i = cy * this.w + cx;
    this.tiles[i] = TILE_WALL;
    this.surface[i] = 0;
  }

  fillRect(r: Rect, surface: SurfaceId) {
    const w = this.w;
    const tiles = this.tiles;
    const surf = this.surface;
    const x1 = r.x + r.w;
    const y1 = r.y + r.h;
    for (let y = r.y; y < y1; y++) {
      const rowOff = y * w;
      for (let x = r.x; x < x1; x++) {
        const i = rowOff + x;
        tiles[i] = TILE_FLOOR;
        surf[i] = surface;
      }
    }
  }

  /** Carves a true non-orthogonal hexagonal chamber inscribed inside `r`. */
  fillHexChamber(r: Rect, surface: SurfaceId) {
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    const rad = Math.max(2, Math.floor(Math.min(r.w, r.h) * 0.52));
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (hexDistance(x, y, cx, cy) <= rad) this.setFloor(x, y, surface);
      }
    }
  }

  /** Keeps a (2r+1)^2 square free of solid props. */
  reserve(cx: number, cy: number, r = 1) {
    const x0 = Math.max(0, cx - r);
    const y0 = Math.max(0, cy - r);
    const x1 = Math.min(this.w - 1, cx + r);
    const y1 = Math.min(this.h - 1, cy + r);
    const w = this.w;
    const keep = this.keep;
    for (let y = y0; y <= y1; y++) {
      const rowOff = y * w;
      for (let x = x0; x <= x1; x++) keep[rowOff + x] = 1;
    }
  }

  /** Every VOID cell that touches FLOOR (6-hex-neighbourhood) becomes WALL. */
  enclose() {
    const w = this.w;
    const h = this.h;
    const tiles = this.tiles;
    const surf = this.surface;
    for (let y = 0; y < h; y++) {
      const dirs = (y & 1) === 0 ? EVEN_DIRS : ODD_DIRS;
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowOff + x;
        if (tiles[idx] !== TILE_VOID) continue;
        for (let d = 0; d < 6; d++) {
          const dir = dirs[d] as readonly [number, number];
          const nx = x + dir[0];
          const ny = y + dir[1];
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && tiles[ny * w + nx] === TILE_FLOOR) {
            tiles[idx] = TILE_WALL;
            surf[idx] = 0;
            break;
          }
        }
      }
    }
  }

  /**
   * True when a solid prop on (cx, cy) keeps every walkable hex neighbour connected to the others
   * through the 6-hex-ring alone, so no path anywhere in the level can be cut.
   */
  canBlock(cx: number, cy: number) {
    const w = this.w;
    const h = this.h;
    const tiles = this.tiles;
    const solid = this.solid;
    const dirs = (cy & 1) === 0 ? EVEN_DIRS : ODD_DIRS;
    let mask = 0;
    for (let k = 0; k < 6; k++) {
      const dir = dirs[k] as readonly [number, number];
      const nx = cx + dir[0];
      const ny = cy + dir[1];
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) {
        const idx = ny * w + nx;
        if (tiles[idx] === TILE_FLOOR && solid[idx] === 0) mask |= 1 << k;
      }
    }
    const prev = ((mask << 1) | (mask >>> 5)) & 0x3f;
    const starts = mask & ~prev;
    return (starts & (starts - 1)) === 0;
  }

  /** Places a prop on a cell centre. Solid props respect `keep`, lanes and connectivity. */
  addProp(kind: PropKind, cx: number, cy: number, rot: number, opts: { force?: boolean } = {}): boolean {
    if (!this.isFloor(cx, cy)) return false;
    const i = cy * this.w + cx;
    if (this.occupied[i]) return false;
    const rule = PROP_RULES[kind];
    if (rule.solid && !opts.force) {
      if (this.keep[i] || this.lane[i] || !this.canBlock(cx, cy)) return false;
    }
    this.occupied[i] = 1;
    if (rule.solid) this.solid[i] = 1;
    this.props.push({
      kind,
      x: cx + 0.5,
      z: cy + 0.5,
      rot: rot & 3,
      solid: rule.solid,
      breakable: rule.breakable,
    });
    return true;
  }

  /** Quarter turn that faces away from an adjacent wall (rot 0 faces +z). */
  faceAwayFromWall(cx: number, cy: number): number {
    if (this.tile(cx, cy - 1) === TILE_WALL) return 0;
    if (this.tile(cx - 1, cy) === TILE_WALL) return 1;
    if (this.tile(cx, cy + 1) === TILE_WALL) return 2;
    if (this.tile(cx + 1, cy) === TILE_WALL) return 3;
    return 0;
  }

  /** Breadth-first walk over walkable cells from one cell; returns steps per cell (-1 unreachable). */
  reach(cx: number, cy: number): Int32Array {
    const w = this.w;
    const h = this.h;
    const n = w * h;
    const dist = new Int32Array(n).fill(-1);
    if (!this.walkable(cx, cy)) return dist;
    const tiles = this.tiles;
    const solid = this.solid;
    const queue = new Int32Array(n);
    let head = 0;
    let tail = 0;
    const s = cy * w + cx;
    dist[s] = 0;
    queue[tail++] = s;
    while (head < tail) {
      const c = queue[head++] as number;
      const x = c % w;
      const y = (c - x) / w;
      const nextDist = (dist[c] as number) + 1;
      const dirs = (y & 1) === 0 ? EVEN_DIRS : ODD_DIRS;
      for (let d = 0; d < 6; d++) {
        const dir = dirs[d] as readonly [number, number];
        const nx = x + dir[0];
        const ny = y + dir[1];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const idx = ny * w + nx;
        if (tiles[idx] !== TILE_FLOOR || solid[idx] !== 0 || dist[idx] !== -1) continue;
        dist[idx] = nextDist;
        queue[tail++] = idx;
      }
    }
    return dist;
  }

  toLevel(
    theme: Theme,
    seed: number,
    depth: number,
    start: { x: number; z: number },
    exit: { x: number; z: number },
  ): Level {
    const n = this.tiles.length;
    const tiles = new Array<number>(n);
    const surface = new Array<number>(n);
    const srcTiles = this.tiles;
    const srcSurface = this.surface;
    for (let i = 0; i < n; i++) {
      tiles[i] = srcTiles[i] as number;
      surface[i] = srcSurface[i] as number;
    }

    const tmp = { x: 0, z: 0 };
    const toHex = (x: number, z: number) => {
      const col = Math.floor(x);
      const row = Math.floor(z);
      hexToWorld(col, row, tmp);
      tmp.x = round2(tmp.x + (x - (col + 0.5)) * HEX_W_OFF);
      tmp.z = round2(tmp.z + (z - (row + 0.5)) * HEX_ROW_OFF);
    };

    const props = new Array<Prop>(this.props.length);
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i] as Prop;
      toHex(p.x, p.z);
      props[i] = { ...p, x: tmp.x, z: tmp.z };
    }
    const lights = new Array<LevelLight>(this.lights.length);
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i] as LevelLight;
      toHex(l.x, l.z);
      lights[i] = { ...l, x: tmp.x, z: tmp.z };
    }
    const spawns = new Array<Spawn>(this.spawns.length);
    for (let i = 0; i < this.spawns.length; i++) {
      const s = this.spawns[i] as Spawn;
      toHex(s.x, s.z);
      spawns[i] = { ...s, x: tmp.x, z: tmp.z };
    }
    const stations = new Array<Station>(this.stations.length);
    for (let i = 0; i < this.stations.length; i++) {
      const s = this.stations[i] as Station;
      toHex(s.x, s.z);
      stations[i] = { ...s, x: tmp.x, z: tmp.z };
    }
    toHex(start.x, start.z);
    const startPt = { x: tmp.x, z: tmp.z };
    toHex(exit.x, exit.z);
    const exitPt = { x: tmp.x, z: tmp.z };

    return {
      v: theme === 'reference' || theme === 'hub' ? 1 : GENERATOR_VERSION,
      theme,
      seed,
      depth,
      w: this.w,
      h: this.h,
      tiles,
      surface,
      rooms: this.rooms,
      links: this.links,
      props,
      lights,
      spawns,
      stations,
      start: startPt,
      exit: exitPt,
    };
  }
}
