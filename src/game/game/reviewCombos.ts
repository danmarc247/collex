/** Review jumps for the first combination and for the arc of a melee finisher. */
import { ailAllEnemies } from '../../sim/debugAilments';
import { toughenEnemies } from '../../sim/debugLastingSkills';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const GROUPS: Partial<Record<Review['id'], readonly Command[]>> = {
  'first-combo': [{ type: 'spawn_enemy', kind: 'enforcer', count: 4, radius: 5 }],
  'shock-arc': [{ type: 'spawn_enemy', kind: 'standin', count: 8, radius: 2.5 }],
};

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareComboReview(sim: Sim, id: Review['id']): void {
  const group = GROUPS[id];
  if (!group) return;
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [{ type: 'clear_enemies' }, { type: 'god_mode', on: true }, ...group],
  });
  toughenEnemies(sim);
  if (id === 'shock-arc') ailAllEnemies(sim, 'shock');
}
