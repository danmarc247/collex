/** Review jumps for the kill counter: a running chain and a crowd that falls to single blows. */
import { toughenEnemies } from '../../sim/debugLastingSkills';
import { startKillChain } from '../../sim/debugStreak';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const STARTS: Partial<Record<Review['id'], number>> = { 'streak-dark': 8, 'streak-white': 92 };
/** Two minutes to look at the counter before the first blow; the first kill sets the usual three seconds. */
const PATIENCE = 2 * 60 * 60;

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareStreakReview(sim: Sim, id: Review['id']): void {
  const kills = STARTS[id];
  if (!kills) return;
  const crowd = (radius: number): Command => ({ type: 'spawn_enemy', kind: 'standin', count: 30, radius });
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [{ type: 'clear_enemies' }, { type: 'god_mode', on: true }, crowd(4), crowd(7)],
  });
  toughenEnemies(sim, 1);
  startKillChain(sim, kills, PATIENCE);
}
