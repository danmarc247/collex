import { HEX_DIRS, hexToWorld, worldToHex } from '../core';
import { NAV, PLAYER } from '../tuning';
import type { Actions } from '../world/actions';
import { cellAt, descend, fillField, UNREACHABLE } from '../world/nav';
import { clearLane, steerAlongRoute } from '../world/route';
import type { SimInternal } from './internal';

const dir = { x: 0, z: 0 };
const tmpHex = { col: 0, row: 0 };
const tmpWorld = { x: 0, z: 0 };
const CLICK_STALL_LIMIT = 10;

interface ClickState {
  walkRevision: number;
  stallSteps: number;
  stallRevision: number;
  anchorX: number;
  anchorZ: number;
  lastGoalX: number;
  lastGoalZ: number;
}

const clickStates = new WeakMap<SimInternal, ClickState>();

function clickStateOf(sim: SimInternal): ClickState {
  let st = clickStates.get(sim);
  if (!st) {
    st = {
      walkRevision: -1,
      stallSteps: 0,
      stallRevision: -1,
      anchorX: 0,
      anchorZ: 0,
      lastGoalX: Number.NaN,
      lastGoalZ: Number.NaN,
    };
    clickStates.set(sim, st);
  }
  return st;
}

/** Finds the closest walkable Ring-1 neighbor cell to a blocked world point, or -1 if none. */
function nearestWalkableNeighbor(sim: SimInternal, gx: number, gz: number): number {
  const { col, row } = worldToHex(gx, gz, tmpHex);
  const { w, h, walk } = sim.nav;
  const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
  let best = -1;
  let bestD2 = Number.POSITIVE_INFINITY;
  for (let d = 0; d < 6; d++) {
    const pair = dirs[d] as readonly [number, number];
    const nc = col + pair[0];
    const nr = row + pair[1];
    if (nc < 0 || nr < 0 || nc >= w || nr >= h) continue;
    const cell = nr * w + nc;
    if (walk[cell] !== 1) continue;
    const pt = hexToWorld(nc, nr, tmpWorld);
    const dx = pt.x - gx;
    const dz = pt.z - gz;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = cell;
    }
  }
  return best;
}

/** Click-to-move: direction toward actions.moveTo, or null on arrival / no path. */
export function clickDirection(
  sim: SimInternal,
  actions: Actions,
  x: number,
  z: number,
): { x: number; z: number } | null {
  const goal = actions.moveTo;
  const state = clickStateOf(sim);
  if (!goal) {
    state.stallSteps = 0;
    return null;
  }
  // A held pointer drifts with the follow camera, even at a stationary wall.
  const tolerance = goal.smooth ? 0.12 : 0;
  if (
    !state.stallSteps ||
    Math.abs(goal.x - state.lastGoalX) > tolerance ||
    Math.abs(goal.z - state.lastGoalZ) > tolerance ||
    state.stallRevision !== (sim.nav.walkRevision ?? 0) ||
    Math.hypot(x - state.anchorX, z - state.anchorZ) > 0.045
  ) {
    state.stallRevision = sim.nav.walkRevision ?? 0;
    state.anchorX = x;
    state.anchorZ = z;
    state.lastGoalX = goal.x;
    state.lastGoalZ = goal.z;
    state.stallSteps = 0;
  }
  if (state.stallSteps >= CLICK_STALL_LIMIT) {
    actions.moveTo = null;
    return null;
  }
  const dx = goal.x - x;
  const dz = goal.z - z;
  const d = Math.hypot(dx, dz);
  if (d <= PLAYER.arriveRadius) {
    actions.moveTo = null;
    state.stallSteps = 0;
    return null;
  }
  let targetCell = cellAt(sim.nav, goal.x, goal.z);
  let tx = goal.x;
  let tz = goal.z;
  if (targetCell < 0 || sim.nav.walk[targetCell] !== 1) {
    // A nearby wall can snap back to the tile under our feet. Keep pushing toward
    // the pointer and let collision slide along the face instead of reversing.
    if (goal.smooth && d < 1.6) return { x: dx / d, z: dz / d };
    const snapped = nearestWalkableNeighbor(sim, goal.x, goal.z);
    if (snapped < 0) {
      if (!goal.smooth) {
        actions.moveTo = null;
        state.stallSteps = 0;
        return null;
      }
      // Holding mouse-to-move toward an off-floor/wall cursor glides along walls.
      return { x: dx / d, z: dz / d };
    }
    targetCell = snapped;
    const pt = hexToWorld(snapped % sim.nav.w, Math.floor(snapped / sim.nav.w), tmpWorld);
    tx = pt.x;
    tz = pt.z;
  }
  const tdx = tx - x;
  const tdz = tz - z;
  const td = Math.hypot(tdx, tdz);
  if (td <= PLAYER.arriveRadius) {
    actions.moveTo = null;
    state.stallSteps = 0;
    return null;
  }
  const p = sim.p;
  if (p.moveField.length !== sim.nav.walk.length) p.moveField = new Uint16Array(sim.nav.walk.length);
  const rev = sim.nav.walkRevision ?? 0;
  if (p.moveGoal !== targetCell || state.walkRevision !== rev) {
    p.moveGoal = targetCell;
    state.walkRevision = rev;
    fillField(sim.nav, targetCell, p.moveField, NAV.maxCost * 8, true);
  }
  const here = cellAt(sim.nav, x, z);
  if (here === targetCell || (td < 3 && clearLane(sim.nav, x, z, tx, tz, PLAYER.radius))) {
    return { x: tdx / td, z: tdz / td };
  }
  if (here >= 0 && p.moveField[here] === UNREACHABLE) {
    actions.moveTo = null;
    state.stallSteps = 0;
    return null;
  }
  if (
    goal.smooth
      ? steerAlongRoute(sim.nav, p.moveField, x, z, PLAYER.radius, dir)
      : descend(sim.nav, p.moveField, x, z, dir)
  ) {
    return { x: dir.x, z: dir.z };
  }
  return { x: tdx / td, z: tdz / td };
}

const moveIntent = { x: 0, z: 0, len: 0 };

/** Resolves normalized WASD or click-to-move intent, clearing moveTo on directional input. */
export function resolveMoveIntent(
  sim: SimInternal,
  actions: Actions,
  x: number,
  z: number,
): { readonly x: number; readonly z: number; readonly len: number } {
  let ix = actions.moveX;
  let iz = actions.moveZ;
  let il = Math.hypot(ix, iz);
  if (il > 0.01) {
    actions.moveTo = null;
    sim.p.moveGoal = -1;
    clickStateOf(sim).stallSteps = 0;
    if (il > 1) {
      ix /= il;
      iz /= il;
      il = 1;
    }
  } else {
    ix = 0;
    iz = 0;
    il = 0;
    const c = clickDirection(sim, actions, x, z);
    if (c) {
      ix = c.x;
      iz = c.z;
      il = 1;
    }
  }
  moveIntent.x = ix;
  moveIntent.z = iz;
  moveIntent.len = il;
  return moveIntent;
}

/** Count only obstructed steps. Adjacent hex faces can trade tiny slides back
 * and forth forever, so clickDirection checks net travel from the first contact. */
export function noteClickMoveProgress(
  sim: SimInternal,
  actions: Actions,
  moved: number,
  attempted: number,
): boolean {
  if (!actions.moveTo) return false;
  const state = clickStateOf(sim);
  if (moved >= 1e-3 && moved >= attempted - 1e-6) {
    state.stallSteps = 0;
    return false;
  }
  if (++state.stallSteps < CLICK_STALL_LIMIT) return false;
  actions.moveTo = null;
  sim.p.moveGoal = -1;
  return true;
}
