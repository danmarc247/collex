/** Debug → REVIEW: a replay with a rogue inspector of each technique, just inside the reach of the warning. */
import { HEX_W, hexToWorld } from './core';
import { createFloorCells } from './level';
import { INSPECTOR, INSPECTOR_TECHNIQUES, orderInspector, readInspector, type SimInternal } from './systems';
import type { Sim } from './world/sim';
import { Enemy, Position } from './world/traits';

/** Metres to walk from the hero to the rival: the card says at once which way to go, and nobody is awake. */
const BEFORE = { from: INSPECTOR.warnWalk - 4, to: INSPECTOR.warnWalk - 1 } as const;

const techniqueOf = (reviewId: string) => INSPECTOR_TECHNIQUES.find((id) => reviewId === `inspector-${id}`);

/** Before travelling: the campaign counts as cleared, and the first floor holds the rival of the jump. */
export function askReviewInspector(sim: Sim, reviewId: string): void {
  const technique = techniqueOf(reviewId);
  if (!technique) return;
  (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated = true;
  orderInspector(sim, { technique, floor: 1 });
}

/** In place: the open floor before the rival that is farthest from everybody else, so that nobody wakes. */
export function spotBeforeInspector(simIn: Sim, reviewId: string): { x: number; z: number } | null {
  if (!techniqueOf(reviewId)) return null;
  const sim = simIn as SimInternal;
  const rival = readInspector(sim);
  if (!rival) throw Error(`Missing rival for ${reviewId}`);
  const { level } = sim;
  const others = [...sim.world.query(Enemy, Position)].flatMap((e) => e.get(Position) ?? []);
  const grid = createFloorCells(level);
  let best: { x: number; z: number } | null = null;
  let quiet = 0;
  for (const [cell, steps] of grid.walk([grid.cellOf(rival)], Math.floor(BEFORE.to / HEX_W))) {
    if (steps * HEX_W < BEFORE.from || !grid.free(cell)) continue;
    const at = hexToWorld(cell % level.w, Math.floor(cell / level.w));
    const next = Math.min(...others.map((o) => Math.hypot(o.x - at.x, o.z - at.z)));
    if (next <= quiet) continue;
    best = at;
    quiet = next;
  }
  if (!best) throw Error(`Missing review place for ${reviewId}`);
  return best;
}
