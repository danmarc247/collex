/**
 * The shockwave of a phase change, for the bosses of Sectors III to V. The push happens in its first
 * step. A ring that stays as long as the boss is immune looks like a danger that is long over, so one
 * wave runs from the boss to the edge of the push and is gone; the shell shows the immunity.
 */
import type { World } from 'koota';
import {
  getActivePhaseShiftRings,
  type PhaseShiftRingTelegraph,
} from '../../../../sim/systems/bossChoreography';
import type { SectorFrame } from './frame';

export const SHOCK = { runSteps: 14, fadeSteps: 10, width: 0.4, alpha: 0.9 } as const;
/** Pale like the immunity shell; dark on the white floors of Sector IV. */
const PALE = 0xeaf6ff;
const INK = 0x18222e;

const isLate = (r: PhaseShiftRingTelegraph) => r.bossArchetype !== undefined && r.sector2ZoneId === undefined;

/** Rings of Sectors I and II, which have a renderer of their own. */
export function earlyShockRings(world: World) {
  const rings = getActivePhaseShiftRings(world);
  return rings.length ? rings.filter((r) => !isLate(r)) : rings;
}

export function bossShock(f: SectorFrame, whiteFloor: boolean): void {
  for (const r of getActivePhaseShiftRings(f.sim.world)) {
    if (!isLate(r)) continue;
    const age = r.totalTicks - r.remainingTicks + f.alpha;
    const run = f.calm ? 1 : Math.min(1, age / SHOCK.runSteps);
    const left = 1 - Math.max(0, age - SHOCK.runSteps) / SHOCK.fadeSteps;
    f.marks.ring(
      r.originX,
      r.originZ,
      r.radiusMeters * (1 - (1 - run) ** 2),
      whiteFloor ? INK : PALE,
      SHOCK.alpha * Math.max(0, left),
      SHOCK.width,
    );
  }
}
