import type { Level, LevelLight, Prop, PropKind, Room, Spawn, Station, Theme } from './schema';
import { GENERATOR_VERSION, Tile } from './schema';
import type { SurfaceId } from './tuning';
import { PROP_RULES } from './tuning';

/** Neighbour offsets, ring order N, NE, E, SE, S, SW, W, NW (consecutive entries are 4-adjacent). */
export const RING: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];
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
    return this.inside(cx, cy) ? (this.tiles[this.idx(cx, cy)] as number) : Tile.VOID;
  }
  isFloor(cx: number, cy: number) {
    return this.tile(cx, cy) === Tile.FLOOR;
  }
  /** Floor without a solid prop. */
  walkable(cx: number, cy: number) {
    return this.isFloor(cx, cy) && this.solid[this.idx(cx, cy)] === 0;
  }

  setFloor(cx: number, cy: number, surface: SurfaceId) {
    const i = this.idx(cx, cy);
    this.tiles[i] = Tile.FLOOR;
    this.surface[i] = surface;
  }
  setWall(cx: number, cy: number) {
    const i = this.idx(cx, cy);
    this.tiles[i] = Tile.WALL;
    this.surface[i] = 0;
  }

  fillRect(r: Rect, surface: SurfaceId) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) this.setFloor(x, y, surface);
  }

  /** Keeps a (2r+1)^2 square free of solid props. */
  reserve(cx: number, cy: number, r = 1) {
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) if (this.inside(x, y)) this.keep[this.idx(x, y)] = 1;
  }

  /** Every VOID cell that touches FLOOR (8-neighbourhood) becomes WALL. */
  enclose() {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.tiles[this.idx(x, y)] !== Tile.VOID) continue;
        for (const [dx, dy] of RING)
          if (this.isFloor(x + dx, y + dy)) {
            this.setWall(x, y);
            break;
          }
      }
  }

  /**
   * True when a solid prop on (cx, cy) keeps every walkable neighbour connected to the others
   * through the 8-ring alone, so no path anywhere in the level can be cut.
   */
  canBlock(cx: number, cy: number) {
    const open: boolean[] = RING.map(([dx, dy]) => this.walkable(cx + dx, cy + dy));
    // count closed-to-open transitions around the ring; all open is one run
    let runs = 0;
    for (let k = 0; k < 8; k++) if (open[k] && !open[(k + 7) % 8]) runs++;
    return runs <= 1;
  }

  /** Places a prop on a cell centre. Solid props respect `keep`, lanes and connectivity. */
  addProp(kind: PropKind, cx: number, cy: number, rot: number, opts: { force?: boolean } = {}): boolean {
    if (!this.isFloor(cx, cy)) return false;
    const i = this.idx(cx, cy);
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
    if (this.tile(cx, cy - 1) === Tile.WALL) return 0;
    if (this.tile(cx - 1, cy) === Tile.WALL) return 1;
    if (this.tile(cx, cy + 1) === Tile.WALL) return 2;
    if (this.tile(cx + 1, cy) === Tile.WALL) return 3;
    return 0;
  }

  /** Breadth-first walk over walkable cells from one cell; returns steps per cell (-1 unreachable). */
  reach(cx: number, cy: number): Int32Array {
    const dist = new Int32Array(this.w * this.h).fill(-1);
    if (!this.walkable(cx, cy)) return dist;
    const queue = new Int32Array(this.w * this.h);
    let head = 0;
    let tail = 0;
    const s = this.idx(cx, cy);
    dist[s] = 0;
    queue[tail++] = s;
    while (head < tail) {
      const c = queue[head++] as number;
      const x = c % this.w;
      const y = (c - x) / this.w;
      for (const [dx, dy] of DIR4) {
        const nx = x + dx;
        const ny = y + dy;
        if (!this.walkable(nx, ny)) continue;
        const n = this.idx(nx, ny);
        if (dist[n] !== -1) continue;
        dist[n] = (dist[c] as number) + 1;
        queue[tail++] = n;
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
    return {
      v: GENERATOR_VERSION,
      theme,
      seed,
      depth,
      w: this.w,
      h: this.h,
      tiles: Array.from(this.tiles),
      surface: Array.from(this.surface),
      rooms: this.rooms,
      links: this.links,
      props: this.props,
      lights: this.lights,
      spawns: this.spawns,
      stations: this.stations,
      start,
      exit,
    };
  }
}

/** Rounds to 2 decimals so the JSON stays short and stable. */
export const r2 = (v: number) => Math.round(v * 100) / 100;
