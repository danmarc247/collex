/** Only the player's own steps wake a wandering pack. Spec: seeded-wander-steering. */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { PACK_WANDER, wanderPointOf } from '../../../src/sim/systems/enemies/wandering';
import { ENEMY } from '../../../src/sim/tuning';
import { lineOfSight, walkable } from '../../../src/sim/world/nav';
import { Enemy, Position } from '../../../src/sim/world/traits';
import { actions, makeSim, must, placePlayer, run } from './helpers';

const at = (e: Entity) => must(e.get(Position));
const gap = (e: Entity, p: { x: number; z: number }) => Math.hypot(at(e).x - p.x, at(e).z - p.z);

/** A spot in plain sight of the pack, `d` metres from its closest member. */
function lookout(sim: SimInternal, pack: readonly Entity[], d: number) {
  for (const e of pack)
    for (let k = 0; k < 48; k++) {
      const a = (k * Math.PI) / 24;
      const spot = { x: at(e).x + d * Math.cos(a), z: at(e).z + d * Math.sin(a) };
      if (!walkable(sim.nav, spot.x, spot.z)) continue;
      if (!lineOfSight(sim.nav, sim.level, at(e).x, at(e).z, spot.x, spot.z)) continue;
      if (pack.every((o) => gap(o, spot) >= d - 1e-6)) return spot;
    }
  return null;
}

test.each([0, 1, 2, 3])('Never wakes a pack: the player stands 9.2 m from pack %i for 1800 steps', (nth) => {
  const sim = makeSim({ scene: 'tenement', seed: 7 });
  run(sim, actions(), 1);
  const packs = new Map<number, Entity[]>();
  for (const e of sim.world.query(Enemy, Position)) {
    if (!wanderPointOf(sim, e)) continue;
    const { pack } = must(e.get(Enemy));
    packs.set(pack, [...(packs.get(pack) ?? []), e]);
  }
  const chosen = [...packs.values()].filter((p) => p.length > 1 && lookout(sim, p, 9.2))[nth * 3];
  const pack = must(chosen);
  for (const e of [...sim.world.query(Enemy)]) if (!pack.includes(e)) e.destroy();
  // They stroll while nobody is near.
  run(sim, actions(), 600);
  // The player appears in the middle of a stroll.
  const strolling = () => pack.some((e) => must(wanderPointOf(sim, e)).walking);
  for (let i = 0; i < 600 && !strolling(); i++) run(sim, actions(), 1);
  expect(strolling()).toBe(true);
  const spot = must(lookout(sim, pack, 9.2));
  placePlayer(sim, spot.x, spot.z);
  const places = (list: readonly Entity[]) => list.map((e) => ({ x: at(e).x, z: at(e).z }));
  const near = pack.filter((e) => gap(e, spot) < ENEMY.wakeRange + PACK_WANDER.quiet);
  expect(near.length).toBeGreaterThan(0);
  let closest = Number.POSITIVE_INFINITY;
  const watch = (steps: number) =>
    run(sim, actions(), steps, () => {
      for (const e of pack) closest = Math.min(closest, gap(e, spot));
    });
  const before = places(near);
  // Whoever was strolling brakes within a second, and then does not move at all.
  watch(60);
  const stopped = places(near);
  for (const [i, e] of near.entries()) expect(gap(e, must(before[i]))).toBeLessThan(0.1);
  watch(1740);
  expect(places(near)).toEqual(stopped);
  expect(pack.map((e) => must(e.get(Enemy)).awake)).toEqual(pack.map(() => false));
  expect(closest).toBeGreaterThan(ENEMY.wakeRange);
});
