/** The death of the player, by a hit or by an ailment. */
import { Player, Position, Run, Velocity } from '../world/traits';
import { clearPlayerArmorShred } from './combat/combatModifiers';
import { emit, must, run, type SimInternal } from './internal';

let book: ((sim: SimInternal) => void) | null = null;

/** `deathPenalty.ts` needs the Sector states, which import the combat code that kills the player. */
export function registerDeathBooking(fn: (sim: SimInternal) => void): void {
  book = fn;
}

export function playerDies(sim: SimInternal): void {
  const pe = sim.player;
  if (!pe) return;
  const P = must(pe.get(Player));
  P.state = 'dead';
  P.stateSteps = 0;
  P.attackSteps = 0;
  pe.set(Player, P);
  pe.set(Velocity, { x: 0, z: 0 });
  sim.p.stimSteps = 0;
  clearPlayerArmorShred(sim);
  const r = run(sim.world);
  r.flow = 'dead';
  r.streak = 0;
  r.streakSteps = 0;
  sim.world.set(Run, r);
  book?.(sim);
  const pos = must(pe.get(Position));
  emit(sim, { type: 'playerDeath', x: pos.x, z: pos.z });
}
