import { hexToWorld } from '../../sim/core';
import { cellAt, downhillCell, type NavGrid, UNREACHABLE } from '../../sim/world/nav';

type Spot = { x: number; z: number };
const STEPS = 12;

/** Reuse the simulation's pursuit field. The HUD never builds a field or writes to navigation. */
export function createCleanupRoute() {
  let grid: NavGrid | undefined;
  let revision: number | undefined;
  let target = -1,
    enemy = -1;
  const cells: number[] = [];
  const points: Spot[] = [];
  return (nav: NavGrid, survivors: readonly Spot[]): readonly Spot[] => {
    const field = nav.pursuit;
    let closest = -1,
      cost = UNREACHABLE;
    if (field && nav.target >= 0 && field.target === nav.target) {
      for (const s of survivors) {
        const c = cellAt(nav, s.x, s.z);
        const d = field.dist[c] ?? UNREACHABLE;
        if (d < cost) {
          closest = c;
          cost = d;
        }
      }
    }
    if (grid === nav && revision === nav.walkRevision && target === nav.target && enemy === closest)
      return points;
    grid = nav;
    revision = nav.walkRevision;
    target = nav.target;
    enemy = closest;
    points.length = 0;
    if (!field || closest < 0 || closest === target) return points;
    // Descend from the enemy and retain just the last steps near the player.
    let count = 0;
    for (let c = closest; c !== target; c = downhillCell(nav, field.dist, c)) {
      if (c < 0) return points;
      cells[count++ % STEPS] = c;
    }
    points.push(hexToWorld(target % nav.w, Math.floor(target / nav.w)));
    for (let i = 1; i <= Math.min(count, STEPS); i++) {
      const c = cells[(count - i) % STEPS] as number;
      points.push(hexToWorld(c % nav.w, Math.floor(c / nav.w)));
    }
    return points;
  };
}
