/** Review jump for the drawn line: the hero beside the landmark, two enemies and the boss around them. */
import { toughenEnemies } from '../../sim/debugLastingSkills';
import { noActions } from '../../sim/world/actions';
import { walkable } from '../../sim/world/nav';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';
import { resolveLandmarkPlacement } from '../view/level/stations/landmarkAnchor';

/** Metres between the hero and the landmark: both in the picture, neither hides the other. */
const AWAY = [2.6, 3.2, 2.1] as const;

/** Where the hero of the jump stands; undefined for other reviews. The jumps to the centrepieces use it as well. */
export function spotBesideLandmark(sim: Sim, id: Review['id']) {
  if (id !== 'ink-line' && !id.startsWith('landmark-')) return;
  const landmark = resolveLandmarkPlacement(sim.level);
  if (!landmark) throw Error('Missing review landmark');
  const spots = AWAY.flatMap((far) =>
    Array.from({ length: 12 }, (_, i) => {
      // From the side of the camera on, so that the landmark does not stand in front of the hero.
      const turn = Math.PI / 4 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 6);
      return { x: landmark.x + Math.sin(turn) * far, z: landmark.z + Math.cos(turn) * far };
    }),
  );
  return spots.find((s) => walkable(sim.nav, s.x, s.z));
}

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareInkReview(sim: Sim, id: Review['id']): void {
  if (id !== 'ink-line') return;
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [
      { type: 'clear_enemies' },
      { type: 'god_mode', on: true },
      { type: 'spawn_enemy', kind: 'enforcer', count: 1, radius: 3 },
      { type: 'spawn_enemy', kind: 'heretic', count: 1, radius: 3 },
      { type: 'spawn_enemy', kind: 'understudy', count: 1, radius: 5 },
    ],
  });
  toughenEnemies(sim);
}
