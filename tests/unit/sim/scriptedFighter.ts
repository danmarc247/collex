/** A scripted player with gear of its level: walks up to a target, attacks all the time and uses every skill. */
import type { Entity } from 'koota';
import type { SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import type { Tier, WeaponClass } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { refreshStats } from '../../../src/sim/systems/flow';
import { Enemy, Health, Position, Run } from '../../../src/sim/traits';
import { actions, inv, invulnerable, must, player, runState } from './helpers';

export interface Fighter {
  readonly level: number;
  readonly tier: Tier;
  readonly weapon: WeaponClass;
  readonly skills: boolean;
}

export function equipFighter(sim: SimInternal, f: Fighter): void {
  sim.world.set(Run, { ...runState(sim), level: f.level });
  const bag = inv(sim);
  for (const kind of ['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
    bag.equipped[kind] = generateItem(sim.rng.loot, bag, {
      tier: f.tier,
      level: f.level,
      kind,
      ...(kind === 'weapon' ? { weaponClass: f.weapon } : {}),
    });
  }
  refreshStats(sim);
}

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
