/**
 * Spatial index for the shots of one step. Every answer is in list order, because the order in which a
 * shot meets its targets decides the outcome: the first body in the list takes the hit, not the nearest.
 *
 * The buffers are refilled in every step and shared between worlds, as in `world/nav.ts`: nothing reads
 * them after the synchronous `projectileStep` that filled them.
 */
import { type Entity, getStore, type World } from 'koota';
import { hexWorldBounds } from '../core';
import { Q_ENEMY_POS_BODY, Q_PROP_POS } from '../world/queries';
import type { NavGrid } from '../world/sim';
import { Body, Position } from '../world/traits';
import { enemyColumns } from './enemies/columns';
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
  next = new Int32Array(256);
  head = new Int32Array(0);
  gw = 1;
  gh = 1;
  private touched = new Int32Array(256);
  private touchedCount = 0;

  /** Makes room for `count` points. Write `xs` and `zs`, then call `link`. */
  reserve(count: number): void {
    if (this.xs.length >= count) return;
    const size = Math.max(count, this.xs.length * 2);
    this.xs = new Float64Array(size);
    this.zs = new Float64Array(size);
    this.hits = new Int32Array(size);
    this.next = new Int32Array(size);
    // The next `link` still has to clear the cells of the points before.
    const touched = new Int32Array(size);
    touched.set(this.touched);
    this.touched = touched;
  }

  link(nav: Pick<NavGrid, 'w' | 'h'>, count: number): void {
    const { worldW, worldH } = hexWorldBounds(nav.w, nav.h);
    this.gw = Math.ceil(worldW / CELL) + 1;
    this.gh = Math.ceil(worldH / CELL) + 1;
    const cells = this.gw * this.gh;
    if (this.head.length < cells) {
      this.head = new Int32Array(cells);
      this.head.fill(-1);
      this.touchedCount = 0;
    } else if (this.touchedCount > 0) {
      const head = this.head;
      const touched = this.touched;
      for (let k = 0; k < this.touchedCount; k++) head[touched[k] as number] = -1;
      this.touchedCount = 0;
    }
    const head = this.head;
    const next = this.next;
    const touched = this.touched;
    const xs = this.xs;
    const zs = this.zs;
    const gw = this.gw;
    const gw1 = gw - 1;
    const gh1 = this.gh - 1;
    let touchedCount = 0;
    // Insert descending so each cell's linked list iterates in ascending index order.
    for (let i = count - 1; i >= 0; i--) {
      let cx = Math.floor((xs[i] as number) / CELL);
      if (cx < 0) cx = 0;
      else if (cx > gw1) cx = gw1;
      let cz = Math.floor((zs[i] as number) / CELL);
      if (cz < 0) cz = 0;
      else if (cz > gh1) cz = gh1;
      const c = cz * gw + cx;
      const prev = head[c] as number;
      if (prev === -1) touched[touchedCount++] = c;
      next[i] = prev;
      head[c] = i;
    }
    this.touchedCount = touchedCount;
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
  column(x: number): number {
    return Math.min(this.gw - 1, Math.max(0, Math.floor(x / CELL)));
  }

  row(z: number): number {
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
  private world: World | null = null;
  private posStore: ReturnType<typeof getStore<typeof Position>> | null = null;
  private bodyStore: ReturnType<typeof getStore<typeof Body>> | null = null;

  fill(sim: SimInternal): void {
    const list = sim.world.query(Q_ENEMY_POS_BODY);
    const n = list.length;
    this.list = list;
    this.widest = 0;
    this.world = sim.world;
    if (n === 0) {
      this.posStore = null;
      this.bodyStore = null;
      return;
    }
    this.grid.reserve(n);
    if (this.radii.length < n) this.radii = new Float64Array(this.grid.xs.length);
    const { position, body } = enemyColumns(sim.world);
    this.posStore = position;
    this.bodyStore = body;
    const xs = this.grid.xs;
    const zs = this.grid.zs;
    const radii = this.radii;
    let widest = 0;
    for (let i = 0; i < n; i++) {
      const row = (list[i] as number) & 0xfffff;
      xs[i] = position.x[row] as number;
      zs[i] = position.z[row] as number;
      const r = body.radius[row] as number;
      radii[i] = r;
      if (r > widest) widest = r;
    }
    this.widest = widest;
    this.grid.link(sim.nav, n);
  }

  /**
   * Attempts to update one surviving hit enemy's cached position in place. Returns `true` when
   * the enemy stayed alive in the same spatial cell and the enemy count did not change, avoiding
   * a full `PointGrid` rebuild across multi-pellet shotgun volleys.
   */
  syncSingle(at: number, entity: Entity): boolean {
    const { world, posStore, bodyStore, grid, list } = this;
    if (!world || !posStore || !bodyStore) return false;
    if (!world.has(entity) || !entity.has(Position) || !entity.has(Body)) return false;
    if (world.query(Q_ENEMY_POS_BODY).length !== list.length) return false;
    const row = (entity as number) & 0xfffff;
    const nx = posStore.x[row] as number;
    const nz = posStore.z[row] as number;
    const ox = grid.xs[at] as number;
    const oz = grid.zs[at] as number;
    if (grid.column(nx) !== grid.column(ox) || grid.row(nz) !== grid.row(oz)) return false;
    const nr = bodyStore.radius[row] as number;
    if (nr > this.widest) return false;
    grid.xs[at] = nx;
    grid.zs[at] = nz;
    this.radii[at] = nr;
    return true;
  }

  /** Index of the first enemy that a round body at (x, z) touches and that is not in `spared`; -1 for none. */
  firstTouch(x: number, z: number, radius: number, spared: readonly Entity[] | undefined): number {
    const { grid, list, radii } = this;
    const n = list.length;
    if (n === 0) return -1;
    const range = this.widest + radius + SLACK;
    const x0 = grid.column(x - range);
    const x1 = grid.column(x + range);
    const z0 = grid.row(z - range);
    const z1 = grid.row(z + range);
    const { head, next, gw, xs, zs } = grid;
    let best = n;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        for (let i = head[cz * gw + cx] as number; i !== -1; i = next[i] as number) {
          if (i >= best) break;
          const dx = (xs[i] as number) - x;
          const dz = (zs[i] as number) - z;
          const reach = (radii[i] as number) + radius;
          if (dx * dx + dz * dz > reach * reach) continue;
          if (!spared?.includes(list[i] as Entity)) {
            best = i;
            break;
          }
        }
      }
    }
    return best < n ? best : -1;
  }

  /** `firstTouch` from `start` on with live positions, for the rest of the list after a hit changed the world. */
  nextTouch(
    start: number,
    x: number,
    z: number,
    radius: number,
    spared: readonly Entity[] | undefined,
  ): number {
    const { list, world, posStore, bodyStore } = this;
    if (world && posStore && bodyStore) {
      for (let i = start; i < list.length; i++) {
        const e = list[i] as Entity;
        if (spared?.includes(e)) continue;
        // An earlier kill of this round can splash a later entry to death.
        if (!world.has(e) || !e.has(Position) || !e.has(Body)) continue;
        const row = (e as number) & 0xfffff;
        const dx = (posStore.x[row] as number) - x;
        const dz = (posStore.z[row] as number) - z;
        const reach = (bodyStore.radius[row] as number) + radius;
        if (dx * dx + dz * dz <= reach * reach) return i;
      }
      return -1;
    }
    for (let i = start; i < list.length; i++) {
      const e = list[i] as Entity;
      if (spared?.includes(e)) continue;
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
    this.world = null;
    this.posStore = null;
    this.bodyStore = null;
  }
}

/** The breakable props of the step. They never move; whether one still stands is asked at the hit. */
export class PropIndex {
  list: readonly Entity[] = [];
  readonly grid = new PointGrid();

  fill(sim: SimInternal): void {
    const list = sim.world.query(Q_PROP_POS);
    const n = list.length;
    this.list = list;
    this.grid.reserve(n);
    if (n > 0) {
      const position = getStore(sim.world, Position);
      const xs = this.grid.xs;
      const zs = this.grid.zs;
      for (let i = 0; i < n; i++) {
        const row = (list[i] as number) & 0xfffff;
        xs[i] = position.x[row] as number;
        zs[i] = position.z[row] as number;
      }
    }
    this.grid.link(sim.nav, n);
  }

  clear(): void {
    this.list = [];
  }
}
