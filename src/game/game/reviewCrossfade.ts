import { LevelBuilder } from '../../sim/level';
import { Surface } from '../../sim/level/schema';
import { enterLevel, type SimInternal } from '../../sim/systems';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import { Enemy, Facing, Player, Position, PrevPosition } from '../../sim/world/traits';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const START = { x: 4.5, z: 8.5 };
const EXIT = { x: 65.5, z: 8.5 };

/** Replaces the scene with a straight, walkable route through one prop, one enemy and one landmark. */
export function prepareCrossfadeReview(sim: Sim, review: Review): boolean {
  if (review.id !== 'detail-crossfade') return false;

  const builder = new LevelBuilder(72, 16);
  builder.fillRect({ x: 1, y: 1, w: 70, h: 14 }, Surface.ASPHALT);
  builder.enclose();
  builder.rooms.push(
    { id: 0, x: 1, y: 1, w: 12, h: 14, kind: 'start', zone: 'street', anchor: true },
    { id: 1, x: 13, y: 1, w: 46, h: 14, kind: 'corridor', zone: 'street', anchor: true },
    { id: 2, x: 59, y: 1, w: 12, h: 14, kind: 'exit', zone: 'street', anchor: true },
  );
  builder.links.push([0, 1], [1, 2]);
  if (!builder.addProp('crate', 34, 8, 0)) throw new Error('Could not place the crossfade review crate');

  const level = builder.toLevel('tenement', review.seed, review.level, START, EXIT);
  level.tilesetId = 'corroded_noir';
  enterLevel(sim as SimInternal, level, 'tenement', review.level);

  const hero = sim.world.queryFirst(Player, Position, PrevPosition, Facing);
  if (!hero) throw new Error('Missing player for the crossfade review');
  hero.set(Position, { x: level.start.x, z: level.start.z });
  hero.set(PrevPosition, { x: level.start.x, z: level.start.z });
  hero.set(Facing, { angle: Math.PI / 2, prev: Math.PI / 2 });

  const commands: Command[] = [
    { type: 'clear_enemies' },
    { type: 'god_mode', on: true },
    { type: 'full_heal' },
    { type: 'spawn_enemy', kind: 'standin', count: 1, radius: 4 },
  ];
  if (review.level > 1) commands.push({ type: 'level_up', levels: review.level - 1 });
  localSession(sim).stepFrame({ ...noActions(), commands });
  const enemy = sim.world.queryFirst(Enemy, Position, PrevPosition, Facing);
  if (!enemy) throw new Error('Could not create the crossfade review enemy');
  const enemyPosition = { x: level.start.x + 24, z: level.start.z };
  enemy.set(Position, enemyPosition);
  enemy.set(PrevPosition, enemyPosition);
  enemy.set(Facing, { angle: -Math.PI / 2, prev: -Math.PI / 2 });
  return true;
}
