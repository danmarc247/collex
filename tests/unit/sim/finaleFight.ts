/** The last fight, played by the scripted fighter. */
import type { SimInternal } from '../../../src/sim/create';
import { createSim, destroySim } from '../../../src/sim/create';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { FinaleClock } from '../fixtures/finaleClock';
import { must, runState } from './helpers';
import { equipFighter, type Fighter, fightStep, nearestFoe } from './scriptedFighter';

export interface FinaleTimes {
  /** Seconds until the twelve operatives are down. */
  readonly operatives: number;
  /** Seconds of the three phases of the Pale Sovereign: before the rings, before the fold, after it. */
  readonly phases: readonly [number, number, number];
}

export { FinaleClock } from '../fixtures/finaleClock';

const LIMIT = 60 * 900;

export function finaleTimes(seed: number, f: Fighter): FinaleTimes {
  const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
  equipFighter(sim, f);
  runState(sim);
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: false });
  const rt = must(finaleRuntime(sim));
  const clock = new FinaleClock();
  for (let n = 0; n < LIMIT; n++) {
    const target = nearestFoe(sim, rt.boss ?? undefined);
    if (!target || (rt.finale.phase !== 'ensemble' && rt.finale.phase !== 'sovereign')) {
      if (rt.finale.phase === 'ending') break;
    }
    if (rt.finale.core !== null) break;
    clock.count(rt);
    fightStep(sim, target ?? must(rt.boss), f, n);
  }
  destroySim(sim);
  const [ensemble, first, rings, fold] = clock.ticks;
  return { operatives: ensemble / 60, phases: [first / 60, rings / 60, fold / 60] };
}
