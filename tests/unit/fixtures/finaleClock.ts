import { resolveAct5FinaleBossPhase } from '../../../src/sim/enemies/act5CollapseRoster';
import type { FinaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { must } from '../../../src/sim/systems/internal';
import { Health } from '../../../src/sim/world/traits';

/** Count live combat phases. Use the same phase boundaries as the attacks. */
export class FinaleClock {
  readonly ticks: [number, number, number, number] = [0, 0, 0, 0];

  count(rt: FinaleRuntime): void {
    if (rt.finale.phase === 'ensemble') this.ticks[0]++;
    else if (rt.finale.phase === 'sovereign' && rt.finale.core === null && rt.boss) {
      const h = must(rt.boss.get(Health));
      const phase = resolveAct5FinaleBossPhase(h.hp, h.max);
      if (phase !== 3) this.ticks[phase === 0 ? 1 : phase === 1 ? 2 : 3]++;
    }
  }
}
