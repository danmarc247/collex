/** Kept apart from `quarks.ts`, so that callers do not load the particle library with the first download. */
import type { QuarksFx } from './quarks';

/** The burst of a hit: small and cyan, larger and red for a critical one. */
export function hitBurst(
  particles: Pick<QuarksFx, 'burst'> | null,
  at: { x: number; z: number; crit: boolean },
): void {
  particles?.burst(at.x, 1.0, at.z, at.crit ? 0xff2442 : 0x18e0d0, at.crit ? 22 : 10);
}
