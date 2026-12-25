/**
 * Spatial index for the shots of one step. Every answer is in list order, because the order in which a
 * shot meets its targets decides the outcome: the first body in the list takes the hit, not the nearest.
 *
 * The buffers are refilled in every step and shared between worlds, as in `world/nav.ts`: nothing reads
 * them after the synchronous `projectileStep` that filled them.
 */
import { type Entity, getStore } from 'koota';
import type { NavGrid } from '../world/sim';
import { Body, Enemy, Position, PropEntity } from '../world/traits';
import { enemyColumns, rowOf } from './enemies/columns';
import type { SimInternal } from './internal';

/** Metres per cell. */
const CELL = 2;

/** Points in a grid of linked lists. `near` returns a superset, sorted by index. */
export class PointGrid {
  xs = new Float64Array(256);
  zs = new Float64Array(256);
  /** Indices of the last `near`, ascending; only the first `found` entries count. */
  hits = new Int32Array(256);
  found = 0;
  private next = new Int32Array(256);
  private head = new Int32Array(0);
  private gw = 1;
  private gh = 1;

  /** Makes room for `count` points. Write `xs` and `zs`, then call `link`. */
  reserve(count: number): void {
    if (this.xs.length >= count) return;
    const size = Math.max(count, this.xs.length * 2);
    this.xs = new Float64Array(size);
    this.zs = new Float64Array(size);
    this.hits = new Int32Array(size);
    this.next = new Int32Array(size);
  }

  link(nav: Pick<NavGrid, 'w' | 'h'>, count: number): void {
    this.gw = Math.ceil(nav.w / CELL) + 1;
    this.gh = Math.ceil(nav.h / CELL) + 1;
    const cells = this.gw * this.gh;
    if (this.head.length < cells) this.head = new Int32Array(cells);
    this.head.fill(-1, 0, cells);
    for (let i = 0; i < count; i++) {
      const c = this.row(this.zs[i] as number) * this.gw + this.column(this.xs[i] as number);
      this.next[i] = this.head[c] as number;
      this.head[c] = i;
    }
  }

  /** Finds every point within `range` of (x, z), and some a little farther away. */
  near(x: number, z: number, range: number): number {
    const x1 = this.column(x + range);
    const z0 = this.row(z - range);
    const z1 = this.row(z + range);
    const { hits, next, head, gw } = this;
    let found = 0;
    for (let cx = this.column(x - range); cx <= x1; cx++)
      for (let cz = z0; cz <= z1; cz++)
        for (let i = head[cz * gw + cx] as number; i !== -1; i = next[i] as number) {
          let at = found++;
          for (; at > 0 && (hits[at - 1] as number) > i; at--) hits[at] = hits[at - 1] as number;
          hits[at] = i;
        }
    this.found = found;
    return found;
  }

  // Points outside the level belong to the cells at its edge, for the points and for the question.
  private column(x: number): number {
    return Math.min(this.gw - 1, Math.max(0, Math.floor(x / CELL)));
  }

  private row(z: number): number {
    return Math.min(this.gh - 1, Math.max(0, Math.floor(z / CELL)));
  }
}

/** Keeps a point at exactly `range` inside the cells that `near` reads. */
const SLACK = 1e-6;

/** The enemies as a shot sees them. Fill it again after anything that may move, wake or kill one. */
export class EnemyIndex {
  list: readonly Entity[] = [];
  private readonly grid = new PointGrid();
  private radii = new Float64Array(256);
  private widest = 0;

  fill(sim: SimInternal): void {
    const list = sim.world.query(Enemy, Position, Body);
    const n = list.length;
    this.list = list;
    this.widest = 0;
    if (n === 0) return;
    this.grid.reserve(n);
    if (this.radii.length < n) this.radii = new Float64Array(this.grid.xs.length);
    const { position, body } = enemyColumns(sim.world);
    for (let i = 0; i < n; i++) {
      const row = rowOf(list[i] as Entity);
      this.grid.xs[i] = position.x[row] as number;
      this.grid.zs[i] = position.z[row] as number;
      const r = body.radius[row] as number;
      this.radii[i] = r;
      if (r > this.widest) this.widest = r;
    }
    this.grid.link(sim.nav, n);
  }

  /** Index of the first enemy that a round body at (x, z) touches and that is not in `spared`; -1 for none. */
  firstTouch(x: number, z: number, radius: number, spared: readonly Entity[] | undefined): number {
    const { grid, list, radii } = this;
    if (list.length === 0) return -1;
    const found = grid.near(x, z, this.widest + radius + SLACK);
    for (let k = 0; k < found; k++) {
      const i = grid.hits[k] as number;
      const reach = (radii[i] as number) + radius;
      if (((grid.xs[i] as number) - x) ** 2 + ((grid.zs[i] as number) - z) ** 2 > reach ** 2) continue;
      if (!spared?.includes(list[i] as Entity)) return i;
    }
    return -1;
  }

  /** `firstTouch` from `start` on with live positions, for the rest of the list after a hit changed the world. */
  nextTouch(
    start: number,
    x: number,
    z: number,
    radius: number,
    spared: readonly Entity[] | undefined,
  ): number {
    for (let i = start; i < this.list.length; i++) {
      const e = this.list[i] as Entity;
      if (spared?.includes(e)) continue;
      // An earlier kill of this round can splash a later entry to death.
      const at = e.get(Position);
      const own = e.get(Body)?.radius;
      if (!at || own === undefined) continue;
      if ((at.x - x) ** 2 + (at.z - z) ** 2 <= (own + radius) ** 2) return i;
    }
    return -1;
  }

  /** Drops the entities of the finished step. */
  clear(): void {
    this.list = [];
  }
}

/** The breakable props of the step. They never move; whether one still stands is asked at the hit. */
export class PropIndex {
  list: readonly Entity[] = [];
  readonly grid = new PointGrid();

  fill(sim: SimInternal): void {
    const list = sim.world.query(PropEntity, Position);
    const n = list.length;
    this.list = list;
    this.grid.reserve(n);
    if (n > 0) {
      const position = getStore(sim.world, Position);
      for (let i = 0; i < n; i++) {
        const row = rowOf(list[i] as Entity);
        this.grid.xs[i] = position.x[row] as number;
        this.grid.zs[i] = position.z[row] as number;
      }
    }
    this.grid.link(sim.nav, n);
  }

  clear(): void {
    this.list = [];
  }
}
