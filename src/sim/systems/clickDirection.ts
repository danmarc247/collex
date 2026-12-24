import { NAV, PLAYER } from '../tuning';
import type { Actions } from '../world/actions';
import { cellAt, descend, fillField, lineOfSight, UNREACHABLE } from '../world/nav';
import { clearLane, steerAlongRoute } from '../world/route';
import type { SimInternal } from './internal';

const dir = { x: 0, z: 0 };

/** Click-to-move: direction toward actions.moveTo, or null on arrival / no path. */
export function clickDirection(
  sim: SimInternal,
  actions: Actions,
  x: number,
  z: number,
): { x: number; z: number } | null {
  const goal = actions.moveTo;
  if (!goal) return null;
  const dx = goal.x - x;
  const dz = goal.z - z;
  const d = Math.hypot(dx, dz);
  if (d <= PLAYER.arriveRadius) {
    actions.moveTo = null;
    return null;
  }
  const gc = cellAt(sim.nav, goal.x, goal.z);
  if (gc < 0 || sim.nav.walk[gc] !== 1) {
    // Steer smoothly toward off-floor/wall cursors so holding mouse-to-move glides along walls.
    return { x: dx / d, z: dz / d };
  }
  const p = sim.p;
  if (p.moveField.length !== sim.nav.walk.length) p.moveField = new Uint16Array(sim.nav.walk.length);
  if (p.moveGoal !== gc) {
    p.moveGoal = gc;
    fillField(sim.nav, gc, p.moveField, NAV.maxCost * 8);
  }
  const here = cellAt(sim.nav, x, z);
  if (
    here === gc ||
    (d < 3 &&
      (goal.smooth
        ? clearLane(sim.nav, x, z, goal.x, goal.z, PLAYER.radius)
        : lineOfSight(sim.nav, sim.level, x, z, goal.x, goal.z)))
  ) {
    return { x: dx / d, z: dz / d };
  }
  if (here >= 0 && p.moveField[here] === UNREACHABLE) {
    actions.moveTo = null;
    return null;
  }
  if (
    goal.smooth
      ? steerAlongRoute(sim.nav, p.moveField, x, z, PLAYER.radius, dir)
      : descend(sim.nav, p.moveField, x, z, dir)
  )
    return { x: dir.x, z: dir.z };
  return { x: dx / d, z: dz / d };
}
