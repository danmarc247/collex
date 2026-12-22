import type { SimInternal } from './internal';

/** What the newest hit event of this step says about the target. */
export function lastHitCritAndKilled(sim: SimInternal, target: number): { crit: boolean; killed: boolean } {
  for (let i = sim.events.length - 1; i >= 0; i--) {
    const ev = sim.events[i];
    if (ev && ev.type === 'hit' && ev.target === target) {
      return { crit: ev.crit, killed: ev.killed };
    }
  }
  return { crit: false, killed: false };
}
