/** A separate path for arena enemies that cannot fit through a one-cell passage.
 * Reserve all six neighbours for a boss's body. If the player hugs a wall,
 * approach the nearest reachable cell instead of steering into the wall.
 */
import { freeSteps } from './bodyRoom';
import { HEX_DIRS, hexToWorld } from './hex';
import { cellAt, descend, fillField, UNREACHABLE } from './nav';
import type { NavGrid } from './sim';
import { NAV } from './tuning';

function wideGrid(nav: NavGrid): NavGrid {
  const walk = nav.walk.map((open, i) =>
    open && freeSteps(nav, i % nav.w, Math.floor(i / nav.w)) === 63 ? 1 : 0,
  );
  return { ...nav, walk, dist: new Uint16Array(walk.length).fill(UNREACHABLE), target: -1 };
}

export function bossDirection(nav: NavGrid, x: number, z: number, out: { x: number; z: number }): boolean {
  const start = cellAt(nav, x, z);
  if (start < 0 || nav.target < 0) return false;
  let wide = nav.bossRoute;
  if (!wide || wide.walk.length !== nav.walk.length) {
    wide = wideGrid(nav);
    nav.bossRoute = wide;
  }
  if (wide.target !== nav.target) {
    wide.target = nav.target;
    let goal = nav.target;
    if (!wide.walk[goal]) {
      let cost = UNREACHABLE;
      for (let i = 0; i < wide.walk.length; i++) {
        const d = nav.dist[i] ?? UNREACHABLE;
        if (wide.walk[i] && d < cost) {
          goal = i;
          cost = d;
        }
      }
    }
    if (wide.walk[goal]) fillField(wide, goal, wide.dist, NAV.maxCost);
    else wide.dist.fill(UNREACHABLE);
  }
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
