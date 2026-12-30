/** Review jumps for the bodies of the minor enemies: one of each role around the player. */
import { toughenEnemies } from '../../sim/debugLastingSkills';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const ROLES = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;
const CREWS: ReadonlySet<Review['id']> = new Set(['sector-one-crew']);

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareFigureReview(sim: Sim, id: Review['id']): void {
  if (!CREWS.has(id)) return;
  const crew = ROLES.map((kind): Command => ({ type: 'spawn_enemy', kind, count: 1, radius: 4 }));
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [{ type: 'clear_enemies' }, { type: 'god_mode', on: true }, ...crew],
  });
  toughenEnemies(sim);
}
