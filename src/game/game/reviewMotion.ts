/** Review jumps for the way figures move: K-04 alone, and K-04 among the most common enemy. */
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

export function prepareMotionReview(sim: Sim, id: Review['id']): void {
  if (!id.startsWith('motion-')) return;
  const crew: Command[] =
    id === 'motion-fight' ? [{ type: 'spawn_enemy', kind: 'standin', count: 6, radius: 5 }] : [];
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [{ type: 'clear_enemies' }, { type: 'god_mode', on: true }, ...crew],
  });
}
