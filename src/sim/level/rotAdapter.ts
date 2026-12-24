/**
 * Adapter for `rot-js@2.2.1` (BSD-3-Clause): hex cellular caves, hex field of view and hex paths.
 *
 * Only deep `rot-js/lib/...` paths are imported: the package root pulls in DOM display code.
 *
 * Coordinates: rot's `topology: 6` uses a double-width hex layout (valid cells have x + y even,
 * the map is 2W wide). Our grids are odd-r offset (`src/sim/core/hex.ts`):
 *   odd-r to rot: x = 2 * col + (row & 1), y = row
 *   rot to odd-r: col = (x - (y & 1)) >> 1, row = y
 * Callbacks report off-lattice and out-of-bounds cells as blocked.
 *
 * Determinism: rot's random generator is a global singleton (Alea) seeded from the wall clock on
 * import. Every call that draws from it goes through `withSeed`, which saves the generator state,
 * seeds it from our seed, runs, and restores the saved state in a `finally`, so a call leaves no
 * trace and its result depends on the seed alone. Generation stays synchronous. rot's `Digger`,
 * `Uniform`, `Rogue` and maze generators are square-only and use wall-clock time limits: not used.
 */
import PreciseShadowcasting from 'rot-js/lib/fov/precise-shadowcasting.js';
import Cellular from 'rot-js/lib/map/cellular.js';
import AStar from 'rot-js/lib/path/astar.js';
import RNG from 'rot-js/lib/rng.js';
import { markUsed } from '../core';

/** Odd-r (col, row) to rot double-width (x, y). */
export function toRot(col: number, row: number): { x: number; y: number } {
  return { x: 2 * col + (row & 1), y: row };
}

/** Rot double-width (x, y) to odd-r (col, row). Only meaningful when (x + y) is even. */
export function fromRot(x: number, y: number): { col: number; row: number } {
  return { col: (x - (y & 1)) >> 1, row: y };
}

/**
 * Runs `fn` with rot's global RNG seeded from `seed`, then restores the RNG exactly as it was.
 * `setSeed(0)` is degenerate in rot (1 / 0), hence the `+ 1`.
 */
export function withSeed<T>(seed: number, fn: () => T): T {
  const saved = RNG.getState();
  const savedSeed = RNG._seed;
  try {
    RNG.setSeed((seed >>> 0) + 1);
    return fn();
  } finally {
    RNG.setState(saved);
    RNG._seed = savedSeed;
  }
}

export interface RotCaveOptions {
  /** Initial rock chance per cell. */
  fill?: number;
  /** Rock neighbour counts (of 6) that turn an open cell into rock. */
  born?: readonly number[];
  /** Rock neighbour counts (of 6) that keep a rock cell rock. */
  survive?: readonly number[];
  iterations?: number;
  /** Join separate open regions with rot's `connect()`. */
  connect?: boolean;
  /**
   * Parity of the first mask row in the full grid (`room.y & 1`), so hex neighbourhoods inside
   * the mask match the odd-r grid it is placed into.
   */
  rowParity?: number;
}

const CAVE_DEFAULTS = {
  fill: 0.42,
  born: [4, 5, 6],
  survive: [3, 4, 5, 6],
  iterations: 4,
  connect: true,
};

/**
 * A w x h hex cave mask in odd-r order (index `row * w + col`), `1 = floor`, `0 = rock`: the same
 * contract as `generateLabyrinthMask`. Rock is alive in rot's automaton; the outer ring is sealed
 * as rock after every generation (rot counts out-of-bounds cells as empty).
 */
export function generateRotCaveMask(
  w: number,
  h: number,
  seed: number,
  opts: RotCaveOptions = {},
): Uint8Array {
  markUsed('rot-js');
  const o = { ...CAVE_DEFAULTS, ...opts };
  const parity = (opts.rowParity ?? 0) & 1;
  const rows = h + parity;
  const out = new Uint8Array(w * h);
  if (w <= 0 || h <= 0) return out;
  withSeed(seed, () => {
    const map = new Cellular(2 * w, rows, { topology: 6, born: [...o.born], survive: [...o.survive] });
    map.randomize(o.fill);
    const seal = () => {
      for (let y = 0; y < rows; y++)
        for (let x = y & 1; x < 2 * w; x += 2) {
          const { col } = fromRot(x, y);
          if (y < parity + 1 || y === rows - 1 || col === 0 || col === w - 1) map.set(x, y, 1);
        }
    };
    seal();
    for (let i = 0; i < o.iterations; i++) {
      map.create();
      seal();
    }
    if (o.connect) {
      let open = false;
      for (let y = 0; y < rows && !open; y++)
        for (let x = y & 1; x < 2 * w; x += 2) if (map._map[x]?.[y] === 0) open = true;
      if (open) map.connect(() => {}, 0);
    }
    for (let y = parity; y < rows; y++)
      for (let x = y & 1; x < 2 * w; x += 2) {
        const { col } = fromRot(x, y);
        out[(y - parity) * w + col] = map._map[x]?.[y] === 1 ? 0 : 1;
      }
  });
  return out;
}

/** Open-cell test on an odd-r grid, wrapped for rot: off-lattice and out-of-bounds are blocked. */
function rotPasses(open: HexOpenGrid): (x: number, y: number) => boolean {
  return (x, y) => {
    if (((x + y) & 1) !== 0 || y < 0 || y >= open.h) return false;
    const { col } = fromRot(x, y);
    return col >= 0 && col < open.w && open.cells[y * open.w + col] === 1;
  };
}

/** An odd-r grid of `1 = open` cells (index `row * w + col`). */
export interface HexOpenGrid {
  w: number;
  h: number;
  cells: ArrayLike<number>;
}

/**
 * Cells visible from (col, row) within `radius` hex steps (rot precise shadowcasting, hex
 * topology). Returns odd-r indices `row * w + col`, sorted; blocked cells that bound the view are
 * included, as rot reports them. No randomness.
 */
export function hexFov(open: HexOpenGrid, col: number, row: number, radius: number): number[] {
  markUsed('rot-js');
  const seen = new Set<number>();
  const fov = new PreciseShadowcasting(rotPasses(open), { topology: 6 });
  const { x, y } = toRot(col, row);
  fov.compute(x, y, radius, (vx, vy) => {
    if (((vx + vy) & 1) !== 0 || vy < 0 || vy >= open.h) return;
    const c = fromRot(vx, vy);
    if (c.col < 0 || c.col >= open.w) return;
    seen.add(vy * open.w + c.col);
  });
  return [...seen].sort((a, b) => a - b);
}

/**
 * Shortest hex path over open cells from `from` to `to` (rot A*, unit edge cost), both ends
 * included, as odd-r cells. Empty when unreachable or when either end is blocked. No randomness.
 */
export function hexPath(
  open: HexOpenGrid,
  from: { col: number; row: number },
  to: { col: number; row: number },
): { col: number; row: number }[] {
  markUsed('rot-js');
  const passes = rotPasses(open);
  const a = toRot(from.col, from.row);
  const b = toRot(to.col, to.row);
  if (!passes(a.x, a.y) || !passes(b.x, b.y)) return [];
  const out: { col: number; row: number }[] = [];
  new AStar(b.x, b.y, passes, { topology: 6 }).compute(a.x, a.y, (x, y) => {
    out.push(fromRot(x, y));
  });
  return out;
}
