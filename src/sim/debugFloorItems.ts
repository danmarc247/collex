/** Review help: lays items and money in a ring around the player. */
import type { DropRoll, Item } from './items';
import type { Sim } from './world/sim';
import { Drop, Player, Position, PrevPosition } from './world/traits';

const RING = 2.3;
/** Money and supplies fly to the player from closer than this. */
const OUT_OF_PULL = 3.8;

export function layDrops(sim: Sim, drops: readonly DropRoll[], ring = OUT_OF_PULL): void {
  const hero = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!hero) throw Error('Missing hero');
  drops.forEach((drop, n) => {
    const angle = ((n + 0.5) / drops.length) * Math.PI * 2;
    const at = { x: hero.x + ring * Math.cos(angle), z: hero.z + ring * Math.sin(angle) };
    sim.world.spawn(Drop({ ...drop, age: 0 }), Position(at), PrevPosition(at));
  });
}

export const layItems = (sim: Sim, items: readonly Item[]): void =>
  layDrops(
    sim,
    items.map((item) => ({ what: 'item', amount: 1, tier: item.tier, item })),
    RING,
  );
