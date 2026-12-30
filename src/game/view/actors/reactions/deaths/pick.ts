/** Which way a body goes down, by the blow and by the role. Pure. */
import type { SkinnedEnemy } from '../../anim-table';
import { type Blow, HEAVY } from '../blow';

/**
 * `cut`: spun about itself and dropped. `thrown`: off its feet onto its back; `pitched`: the same from behind.
 * `fold`: knees, then the rest falls in on itself. `fell`: one knee, a stop, then over like a wall.
 */
export type Fall = 'cut' | 'thrown' | 'pitched' | 'fold' | 'fell';

/** How far each role is thrown at most, in metres. */
export const THROW: Readonly<Record<Exclude<SkinnedEnemy, 'understudy'>, number>> = {
  standin: 1.15,
  runner: 1.5,
  enforcer: 0,
  heretic: 0.9,
};
/** With less room than this behind it nobody is thrown. */
const ROOM = 0.45;

/** `room`: free way along the blow in metres. `seed` 0 to 1 decides where two ways are as good. */
export function pickFall(
  role: Exclude<SkinnedEnemy, 'understudy'>,
  blow: Readonly<Blow>,
  room: number,
  seed: number,
  calm: boolean,
): Fall {
  const from = blow.left !== 0 || blow.ahead !== 0;
  if (calm || !from || blow.kind === 'shock') return 'fold';
  if (role === 'enforcer') return 'fell';
  const thrown: Fall = blow.ahead > 0 ? 'pitched' : 'thrown';
  const flies = room >= ROOM;
  if (blow.kind === 'blunt') return flies ? thrown : 'fold';
  if (blow.kind === 'blade') {
    // The caster has little to hold it up: without its will it falls in on itself.
    if (role === 'heretic') return seed < 0.6 ? 'fold' : 'cut';
    return flies && blow.weight >= HEAVY && seed < 0.3 ? thrown : 'cut';
  }
  return flies && seed < 0.4 ? thrown : 'fold';
}
