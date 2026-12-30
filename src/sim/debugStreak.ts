/** Starts a chain of kills in the middle, for the review jumps of the kill counter. */
import { run, type SimInternal } from './systems/internal';
import type { Sim } from './world/sim';
import { Run } from './world/traits';

/** The next kill counts on from `kills`. The chain waits `steps` for it. */
export function startKillChain(sim: Sim, kills: number, steps: number): void {
  // Only a recent last kill lets the chain go on, so it lies ahead until the next one.
  (sim as SimInternal).lastKillTick = Number.POSITIVE_INFINITY;
  sim.world.set(Run, { ...run(sim.world), streak: kills, streakSteps: steps });
}
