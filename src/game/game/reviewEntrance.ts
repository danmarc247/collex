/** Review jumps for the entrances of the bosses: the boss waits just out of sight, up the screen. */
import { stageBossApart } from '../../sim/debugBossStage';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';
import { SIGHT } from './bossEntrance/startRule';

const ALONE: readonly Command[] = [
  { type: 'clear_enemies' },
  { type: 'god_mode', on: true },
  { type: 'spawn_enemy', kind: 'understudy', count: 1, radius: 6 },
];

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareEntranceReview(sim: Sim, id: Review['id']): void {
  if (!id.startsWith('entrance-')) return;
  localSession(sim).stepFrame({ ...noActions(), commands: [...ALONE] });
  const up = Math.atan2(-Math.sin(CAMERA.azimuth), -Math.cos(CAMERA.azimuth));
  // The Zone of the Amber Manifold ends with a boss that has a body and a name of its own.
  stageBossApart(sim, up, SIGHT + 3, id === 'entrance-cobalt' ? 'cobalt_leviathan' : undefined);
}
