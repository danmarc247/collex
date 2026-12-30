/** Puts an ailment on every enemy for a long look, for the review jumps. */
import { getEnemyAilmentState } from './systems';
import type { Sim } from './world/sim';
import { Enemy } from './world/traits';

const HALF_AN_HOUR = 30 * 60 * 60;

type EnemyAilmentId = keyof ReturnType<typeof getEnemyAilmentState>['slots'];

export function ailAllEnemies(sim: Sim, id: EnemyAilmentId): void {
  for (const enemy of [...sim.world.query(Enemy)])
    Object.assign(getEnemyAilmentState(sim, enemy).slots[id], {
      active: true,
      stacks: 1,
      remainingSteps: HALF_AN_HOUR,
    });
}
