/** A separate path for arena enemies that cannot fit through a one-cell passage.
 * Reserve all six neighbours for a boss's body. If the player stands where the boss
 * cannot go, approach the nearest cell of the boss's own area instead of a wall.
 */
import { HEX_DIRS, hexToWorld, openFloor } from '../core';
import { type BossRoutes, cellAt, descend, fillField, UNREACHABLE } from './nav';
import type { NavGrid } from './sim';

/** The cell the boss stands on, or its open neighbour closest to the player after a push. 0: none. */
function areaAt(nav: NavGrid, { floor }: BossRoutes, start: number): number {
  const own = floor.area[start] as number;
  if (own) return own;
  const row = Math.floor(start / nav.w);
  let area = 0;
  let cost = UNREACHABLE;
  for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
    const c = (start % nav.w) + dc;
    if (c < 0 || c >= nav.w) continue;
    const cell = (row + dr) * nav.w + c;
    const d = nav.dist[cell] ?? UNREACHABLE;
    if (d >= cost || !floor.area[cell]) continue;
    cost = d;
    area = floor.area[cell] as number;
  }
  return area;
}

/** The way through one area to its cell closest to the player. */
function routeThrough(nav: NavGrid, { floor, byArea }: BossRoutes, area: number): NavGrid {
  let route = byArea.get(area);
  if (!route) {
    const cells = floor.area;
    const walk = new Uint8Array(cells.length);
    for (let i = 0; i < walk.length; i++) if (cells[i] === area) walk[i] = 1;
    route = { w: nav.w, h: nav.h, walk, dist: new Uint16Array(walk.length).fill(UNREACHABLE), target: -1 };
    byArea.set(area, route);
  }
  if (route.target === nav.target) return route;
  route.target = nav.target;
  let goal = route.walk[nav.target] ? nav.target : -1;
  if (goal < 0) {
    const closest = (field: Uint16Array) => {
      let cost = UNREACHABLE;
      for (let i = 0; i < route.walk.length; i++) {
        const d = field[i] ?? UNREACHABLE;
        if (route.walk[i] && d < cost) {
          goal = i;
          cost = d;
        }
      }
    };
    closest(nav.dist);
    // A close arena across a wall can lie beyond the normal pursuit field.
    if (goal < 0) {
      fillField(nav, nav.target, route.dist, UNREACHABLE - 1);
      closest(route.dist);
    }
  }
  if (goal >= 0) fillField(route, goal, route.dist, UNREACHABLE - 1);
  else route.dist.fill(UNREACHABLE);
  return route;
}

/** Finds the floor for bosses. `enterLevel` calls it, so the first boss to wake does not cost a frame. */
export function prepareBossRoutes(nav: NavGrid): BossRoutes {
  let routes = nav.bossRoute;
  if (!routes || routes.floor.area.length !== nav.walk.length) {
    routes = { floor: openFloor(nav), byArea: new Map() };
    nav.bossRoute = routes;
  }
  return routes;
}

export function bossDirection(nav: NavGrid, x: number, z: number, out: { x: number; z: number }): boolean {
  const start = cellAt(nav, x, z);
  if (start < 0 || nav.target < 0) return false;
  const routes = prepareBossRoutes(nav);
  const area = areaAt(nav, routes, start);
  if (!area) return false;
  const wide = routeThrough(nav, routes, area);
  if (wide.walk[start]) return descend(wide, wide.dist, x, z, out);
  // A push or a temporary barrier may leave the boss outside its clearance field.
  const row = Math.floor(start / nav.w);
  let cost = UNREACHABLE;
  for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
    const c = (start % nav.w) + dc;
    if (c < 0 || c >= nav.w) continue;
    const d = wide.dist[(row + dr) * nav.w + c] ?? UNREACHABLE;
    if (d >= cost) continue;
    cost = d;
    hexToWorld(c, row + dr, out);
  }
  if (cost === UNREACHABLE) return false;
  const length = Math.hypot(out.x - x, out.z - z) || 1;
  out.x = (out.x - x) / length;
  out.z = (out.z - z) / length;
  return true;
}
