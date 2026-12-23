/** The last fight, played by the scripted fighter. */
import type { SimInternal } from '../../../src/sim/create';
import { createSim, destroySim } from '../../../src/sim/create';
import { resolveAct5FinaleBossPhase } from '../../../src/sim/enemies/act5CollapseRoster';
import { enterFinale, type FinaleRuntime, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { Health } from '../../../src/sim/traits';
import { must, runState } from './helpers';
import { equipFighter, type Fighter, fightStep, nearestFoe } from './scriptedFighter';

export interface FinaleTimes {
  /** Seconds until the twelve operatives are down. */
  readonly operatives: number;
  /** Seconds of the three phases of the Pale Sovereign: before the rings, before the fold, after it. */
  readonly phases: readonly [number, number, number];
}

/** Count live combat phases. The floor-rings dialogue cue follows the actual breach. */
export class FinaleClock {
  readonly ticks: [number, number, number, number] = [0, 0, 0, 0];

  count(rt: FinaleRuntime): void {
    if (rt.finale.phase === 'ensemble') this.ticks[0]++;
    else if (rt.boss) {
      const h = must(rt.boss.get(Health));
      const phase = resolveAct5FinaleBossPhase(h.hp, h.max);
      if (phase !== 3) this.ticks[phase === 0 ? 1 : phase === 1 ? 2 : 3]++;
    }
  }
}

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
