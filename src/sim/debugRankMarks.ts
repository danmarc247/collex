/** Review jumps only: an ordinary enemy, four elites and the guard of a floor, standing still beside the hero. */
import type { EnemyKind } from './level';
import { type SimInternal, spawnEnemy } from './systems';
import type { Sim } from './world/sim';
import { Enemy, Player, Position } from './world/traits';

/** Kind, elite, and place from the hero in metres: around the hero, the tall guard nearest to the camera. */
const ROW: readonly (readonly [kind: EnemyKind, elite: boolean, x: number, z: number])[] = [
  ['standin', false, -3.4, 3.2],
  ['standin', true, -4, 1],
  ['enforcer', true, -5.6, -1.4],
  ['understudy', true, 3.9, -1],
  ['runner', true, 0.4, -4],
  ['drone', true, -2.4, -3.8],
];
/** They hold their pose for half an hour. */
const STILL = -30 * 60 * 60;

export function lineUpRanks(simIn: Sim): void {
  const sim = simIn as SimInternal;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const hero = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!hero) throw Error('Missing review hero');
  ROW.forEach(([kind, elite, x, z], i) => {
    const own = { pack: 720 + i, elite, level: 5, awake: true, angle: Math.PI / 4 };
    const e = spawnEnemy(sim, kind, hero.x + x, hero.z + z, own);
    const enemy = e.get(Enemy);
    if (enemy) e.set(Enemy, { ...enemy, state: 'frozen', stateSteps: STILL });
  });
}
