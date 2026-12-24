import { PLAYER } from '../tuning';
import type { Actions } from '../world/actions';
import { Enemy, Position } from '../world/traits';
import type { SimInternal } from './internal';

/** Only the explicit map order is interruptible. Ordinary click orders retain their own rules. */
export function cancelTravel(input: Actions): void {
  if (!input.waypointTravel) return;
  input.moveTo = null;
  delete input.waypointTravel;
}

export function checkTravel(sim: SimInternal, input: Actions): void {
  if (!input.waypointTravel) return;
  const pos = sim.player?.get(Position);
  const goal = input.moveTo;
  if (
    !goal ||
    !pos ||
    sim.traveled ||
    input.openStation ||
    input.moveX ||
    input.moveZ ||
    input.dodge ||
    input.attack ||
    input.interact ||
    input.skill1 ||
    input.skill2 ||
    input.skill3 ||
    input.skill4 ||
    Math.hypot(pos.x - goal.x, pos.z - goal.z) <= PLAYER.arriveRadius ||
    sim.events.some((e) => e.type === 'hit' && e.player)
  ) {
    cancelTravel(input);
    return;
  }
  for (const enemy of sim.world.query(Enemy, Position)) {
    if (!enemy.get(Enemy)?.awake) continue;
    const target = enemy.get(Position);
    if (target && (target.x - pos.x) ** 2 + (target.z - pos.z) ** 2 <= 100) {
      cancelTravel(input);
      return;
    }
  }
}
