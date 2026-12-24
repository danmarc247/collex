/** A scripted player with gear of its level: walks up to a target, attacks all the time and uses every skill. */
import type { Entity } from 'koota';
import type { SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';
import type { Fighter } from '../fixtures/fighter';
import { actions, invulnerable, must, player } from './helpers';

export { equipFighter, type Fighter } from '../fixtures/fighter';

const alive = (sim: SimInternal, e: Entity): boolean =>
  sim.world.has(e) && e.has(Enemy) && (e.get(Health)?.hp ?? 0) > 0;

/** The nearest living enemy; `last` counts as 3 m further away, so its helpers fall first. */
export function nearestFoe(sim: SimInternal, last?: Entity): Entity | null {
  const p = must(player(sim).get(Position));
  let best = Number.POSITIVE_INFINITY;
  let target: Entity | null = null;
  for (const e of sim.world.query(Enemy, Health, Position)) {
    if (!alive(sim, e)) continue;
    const q = must(e.get(Position));
    const d = Math.hypot(q.x - p.x, q.z - p.z) + (e === last ? 3 : 0);
    if (d < best) {
      best = d;
      target = e;
    }
  }
  return target;
}

/** One step of the fight. The player cannot die. */
export function fightStep(sim: SimInternal, target: Entity, f: Fighter, n: number): void {
  const b = must(target.get(Position));
  const p = must(player(sim).get(Position));
  const d = Math.hypot(b.x - p.x, b.z - p.z);
  const walk = d > 2.2;
  const press = (slot: number) => f.skills && n % 20 === slot * 5;
  invulnerable(sim, 10);
  step(
    sim,
    actions({
      aimX: b.x,
      aimZ: b.z,
      moveX: walk ? (b.x - p.x) / d : 0,
      moveZ: walk ? (b.z - p.z) / d : 0,
      attack: true,
      skill1: press(0),
      skill2: press(1),
      skill3: press(2),
      skill4: press(3),
    }),
  );
}

export { alive };
