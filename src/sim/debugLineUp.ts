// Review jumps only: puts the soldiers of a line-up at fixed places around the hero.
import type { Sim } from './world/sim';
import { Enemy, Player, Position, PrevPosition } from './world/traits';

/** Where they stand from the hero, in metres: beside each other on the side away from the camera. */
type Places = Readonly<Record<string, readonly [number, number]>>;
const LINE_UP: Places = {
  heretic: [-4.6, 0.6],
  enforcer: [-3.6, -3.6],
  runner: [0.6, -4.6],
};

export function lineUp(sim: Sim, places: Places = LINE_UP): void {
  const hero = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!hero) throw Error('Missing hero');
  for (const e of sim.world.query(Enemy, Position)) {
    const spot = places[e.get(Enemy)?.kind ?? ''];
    if (!spot) continue;
    const at = { x: hero.x + spot[0], z: hero.z + spot[1] };
    e.set(Position, at);
    e.set(PrevPosition, at);
  }
}
