import { observeWorld } from '../../../../sim/observations';
import type { PhaseShiftRingTelegraph } from '../../../../sim/systems/bossChoreography';
import type { SectorFrame } from './frame';

export const SHOCK = { runSteps: 14, fadeSteps: 10, width: 0.4, alpha: 0.9 } as const;
/** Pale like the immunity shell; dark on the white floors of Sector IV. */
const PALE = 0xeaf6ff;
const INK = 0x18222e;

const isLate = (r: PhaseShiftRingTelegraph) => r.bossArchetype !== undefined && r.sector2ZoneId === undefined;

/** Rings of Sectors I and II, which have a renderer of their own. */
export function earlyShockRings(rings: readonly PhaseShiftRingTelegraph[]) {
  return rings.length ? rings.filter((r) => !isLate(r)) : rings;
}

export function bossShock(f: SectorFrame, whiteFloor: boolean): void {
  for (const r of observeWorld(f.sim).rings) {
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
