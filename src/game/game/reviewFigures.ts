/** Review jumps for the bodies of the minor enemies: one of each role around the player. */
import { toughenEnemies } from '../../sim/debugLastingSkills';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { Enemy, Player, Position, PrevPosition } from '../../sim/world/traits';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const ROLES = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;
const CREWS: ReadonlySet<Review['id']> = new Set([
  'sector-one-crew',
  'sector-two-crew',
  'sector-three-crew',
  'sector-four-crew',
  'sector-five-crew',
  'finale-crew',
]);
/** The operatives of the last arena. No runner and no drone ever stands there. */
const FINALE_ROLES = ['standin', 'enforcer', 'heretic'] as const;
/** The three of Sector I with baked maps. */
const SOLDIERS = ['runner', 'enforcer', 'heretic'] as const;
/** Where they stand from the hero, in metres: beside each other on the side away from the camera. */
const LINE_UP: Readonly<Record<string, readonly [number, number]>> = {
  heretic: [-4.6, 0.6],
  enforcer: [-3.6, -3.6],
  runner: [0.6, -4.6],
};

function lineUp(sim: Sim): void {
  const hero = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!hero) throw Error('Missing hero');
  for (const e of sim.world.query(Enemy, Position)) {
    const spot = LINE_UP[e.get(Enemy)?.kind ?? ''];
    if (!spot) continue;
    const at = { x: hero.x + spot[0], z: hero.z + spot[1] };
    e.set(Position, at);
    e.set(PrevPosition, at);
  }
}

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareFigureReview(sim: Sim, id: Review['id']): void {
  const alone = id === 'ivory-trooper';
  const soldiers = id === 'noir-soldiers';
  if (!alone && !soldiers && !CREWS.has(id)) return;
  const roles = soldiers ? SOLDIERS : id === 'finale-crew' ? FINALE_ROLES : ROLES;
  const crew: Command[] = alone
    ? [{ type: 'spawn_enemy', kind: 'standin', count: 2, radius: 5 }]
    : roles.map((kind): Command => ({ type: 'spawn_enemy', kind, count: 1, radius: 4 }));
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [{ type: 'clear_enemies' }, { type: 'god_mode', on: true }, ...crew],
  });
  toughenEnemies(sim);
  if (soldiers) lineUp(sim);
}
