import { NAV } from '../../../sim/tuning';
import { cellAt, fillField, type NavGrid, UNREACHABLE } from '../../../sim/world/nav';
import { routeBetween } from '../../../sim/world/route';
import type { RouteGrid } from '../../contracts/minimapData';

type Point = { x: number; z: number };

export type { RouteGrid };

/** Setters only replace the pending destination. Both painters read the same result after the HUD update. */
export function createWaypointRoute() {
  let goal: Point | null = null;
  let grid: RouteGrid | undefined;
  let nav: NavGrid | undefined;
  let points: Point[] = [];
  let lastTick = -Infinity;
  return {
    setGoal(next: Point | null) {
      goal = next;
    },
    read(map: RouteGrid | undefined, me: Point, tick: number): readonly Point[] {
      if (!map || !goal) {
        nav = undefined;
        grid = undefined;
        if (points.length) points = [];
        return points;
      }
      const target = cellAt(map, goal.x, goal.z);
      if (!nav || grid !== map || nav.target !== target) {
        const dist = nav?.dist.length === map.walk.length ? nav.dist : new Uint16Array(map.walk.length);
        grid = map;
        nav = { ...map, dist, target };
        if (map.walk[target] === 1) fillField(nav, target, dist, NAV.maxCost * 8);
        else dist.fill(UNREACHABLE);
        lastTick = -Infinity;
      }
      // 15 simulation ticks are 250 ms, independent of display refresh rate.
      if (tick < lastTick || tick - lastTick >= 15) {
        points = nav.walk[target] === 1 ? routeBetween(nav, nav.dist, me.x, me.z) : [];
        lastTick = tick;
      }
      return points;
    },
  };
}
