/** Review jumps for the bodies of the bosses: the boss of the Zone with two minor enemies of its Sector. */
import { stageBoss } from '../../sim/debugBossStage';
import { toughenEnemies } from '../../sim/debugLastingSkills';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { CAMERA } from '../camera';
import type { Review } from '../contracts/reviews';
import { bossReviews } from '../contracts/reviewsBosses';
import { localSession } from '../contracts/simTransport';

const BOSSES: ReadonlySet<string> = new Set(bossReviews.map((review) => review.id));
const SCENE: readonly Command[] = [
  { type: 'clear_enemies' },
  { type: 'god_mode', on: true },
  { type: 'spawn_enemy', kind: 'understudy', count: 1, radius: 5 },
  { type: 'spawn_enemy', kind: 'enforcer', count: 1, radius: 4 },
  { type: 'spawn_enemy', kind: 'heretic', count: 1, radius: 4 },
];

/** Metres between player and boss. */
const APART = 4.2;
/** Where the boss may stand, best first: turns from the left edge of the picture, towards its upper edge. */
const TURNS = [0, 0.35, -0.35, Math.PI, Math.PI - 0.35, Math.PI + 0.35, 0.8, Math.PI - 0.8] as const;

/** Beside the player in the picture, so that neither scenery nor the bars at the top of the screen cover it. */
function placeBoss(sim: Sim): void {
  const viewer = { x: Math.sin(CAMERA.azimuth), z: Math.cos(CAMERA.azimuth) };
  const places = TURNS.map((turn) => {
    const [left, up] = [Math.cos(turn) * APART, Math.sin(turn) * APART];
    return { x: -viewer.z * left - viewer.x * up, z: viewer.x * left - viewer.z * up };
  });
  stageBoss(sim, places, viewer);
}

/** Runs after the common part of the jump. Does nothing for other reviews. */
export function prepareBossReview(sim: Sim, id: Review['id']): void {
  if (!BOSSES.has(id)) return;
  localSession(sim).stepFrame({ ...noActions(), commands: [...SCENE] });
  placeBoss(sim);
  toughenEnemies(sim);
}
