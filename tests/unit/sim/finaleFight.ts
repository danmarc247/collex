/** The last fight, played by the scripted fighter. */
import type { SimInternal } from '../../../src/sim/create';
import { createSim, destroySim } from '../../../src/sim/create';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { FINALE } from '../../../src/sim/systems/finaleTuning';
import { Health } from '../../../src/sim/traits';
import { must, runState } from './helpers';
import { equipFighter, type Fighter, fightStep, nearestFoe } from './scriptedFighter';

export interface FinaleTimes {
  /** Seconds until the twelve operatives are down. */
  readonly operatives: number;
  /** Seconds of the three phases of the Pale Sovereign: before the rings, before the fold, after it. */
  readonly phases: readonly [number, number, number];
}

const LIMIT = 60 * 900;

export function finaleTimes(seed: number, f: Fighter): FinaleTimes {
  const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
  equipFighter(sim, f);
  runState(sim);
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: false });
  const rt = must(finaleRuntime(sim));
  let ensemble = 0;
  const phases: [number, number, number] = [0, 0, 0];
  for (let n = 0; n < LIMIT; n++) {
    const target = nearestFoe(sim, rt.boss ?? undefined);
    if (!target || (rt.finale.phase !== 'ensemble' && rt.finale.phase !== 'sovereign')) {
      if (rt.finale.phase === 'ending') break;
    }
    if (rt.finale.core !== null) break;
    if (rt.finale.phase === 'ensemble') ensemble++;
    else if (rt.boss) {
      const h = rt.boss.get(Health);
      const share = h ? h.hp / h.max : 0;
      phases[share > FINALE.ringsBelow ? 0 : share > FINALE.foldAt ? 1 : 2]++;
    }
    fightStep(sim, target ?? must(rt.boss), f, n);
  }
  destroySim(sim);
  return { operatives: ensemble / 60, phases: [phases[0] / 60, phases[1] / 60, phases[2] / 60] };
}
