import { Surface } from '../level';
import { PLAYER } from '../tuning';
import { cellAt } from '../world/nav';
import { emit, type SimInternal } from './internal';
import { paintAt } from './paint';

/** What a foot at a place comes down on. Reads only. */
export function floorAt(sim: SimInternal, x: number, z: number): { surface: number; wet: boolean } {
  const c = cellAt(sim.nav, x, z);
  const surface = c >= 0 ? (sim.level.surface[c] ?? 0) : 0;
  return {
    surface,
    wet: surface === Surface.ASPHALT || surface === Surface.FLOODED || paintAt(sim, x, z) !== 0,
  };
}

/** Stopping resets stride distance but preserves which foot lands next. */
export function footfalls(sim: SimInternal, moved: number, dodging: boolean, x: number, z: number): void {
  if (moved <= 1e-4) {
    sim.p.stride = 0;
    return;
  }
  if (dodging) return;
  sim.p.stride += moved;
  if (sim.p.stride < PLAYER.stride) return;
  sim.p.stride -= PLAYER.stride;
  emit(sim, { type: 'step', x, z, ...floorAt(sim, x, z), foot: sim.p.nextFoot });
  sim.p.nextFoot = sim.p.nextFoot === 'l' ? 'r' : 'l';
}
