/** Review jump for breaking furniture: a lit hall with every kind that can break, in rows before the hero. */
import { LevelBuilder } from '../../sim/level';
import { type LevelLight, type PropKind, Surface } from '../../sim/level/schema';
import { enterLevel, type SimInternal } from '../../sim/systems';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const HALL = { w: 30, h: 26 } as const;
const START = { x: 15.5, z: 17.5 } as const;
/** Column, row. The first row is in reach after two steps, the second is for the gun, the group for the blast. */
const ROWS: readonly (readonly [PropKind, number, number])[] = [
  ['terminal', 11, 14],
  ['locker', 13, 14],
  ['crate', 15, 14],
  ['floodlight_stand', 17, 14],
  ['cart', 19, 14],
  ['table', 9, 10],
  ['office_chair', 11, 10],
  ['telescreen', 13, 10],
  ['crate', 15, 10],
  ['camera_post', 17, 10],
  ['cable_spool', 19, 10],
  ['plywood_flat', 21, 10],
  ['crate', 14, 6],
  ['barrel_red', 15, 6],
  ['locker', 16, 6],
  ['chair', 14, 7],
  ['terminal', 16, 7],
];
const LAMPS: readonly (readonly [number, number])[] = [
  [10, 12],
  [20, 12],
  [15, 8],
  [15, 16],
];

export function prepareBreakupReview(sim: Sim, review: Review): boolean {
  if (review.id !== 'furniture-breakup') return false;
  const b = new LevelBuilder(HALL.w, HALL.h);
  const room = { x: 1, y: 1, w: HALL.w - 2, h: HALL.h - 2 };
  b.fillRect(room, Surface.ASPHALT);
  b.enclose();
  b.rooms.push({ ...room, id: 0, kind: 'start', zone: 'street', anchor: true });
  for (const [kind, x, y] of ROWS)
    if (!b.addProp(kind, x, y, 0, { force: true })) throw Error(`No place for ${kind}`);
  b.lights.push(
    ...LAMPS.map(
      ([x, z]): LevelLight => ({
        kind: 'flood',
        x: x + 0.5,
        y: 3.6,
        z: z + 0.5,
        color: 0xe6e8ec,
        intensity: 12,
        radius: 10,
        flicker: 'steady',
        rot: 0,
      }),
    ),
  );
  const level = b.toLevel('tenement', review.seed, review.level, START, { x: 27.5, z: 23.5 });
  level.tilesetId = 'corroded_noir';
  enterLevel(sim as SimInternal, level, 'tenement', review.level);
  const commands: Command[] = [
    { type: 'clear_enemies' },
    { type: 'god_mode', on: true },
    { type: 'full_heal' },
    { type: 'spawn_item', tier: 2, weaponClass: 'rifle' },
  ];
  if (review.level > 1) commands.push({ type: 'level_up', levels: review.level - 1 });
  localSession(sim).stepFrame({ ...noActions(), commands });
  return true;
}
