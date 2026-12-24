import { expect, test } from 'vitest';
import { projectileStep } from '../../../src/sim/systems/projectiles';
import { Enemy, Health, Position, Projectile, Velocity } from '../../../src/sim/world/traits';
import { refSim, spawn } from './helpers';

/** A killed elite splashes its neighbours, so one hit can remove enemies the running loop has yet to visit. */
function fragilePack(sim: ReturnType<typeof refSim>) {
  for (let i = 0; i < 4; i++) {
    const e = spawn(sim, 'standin', 10 + i * 0.3, 10, { elite: i === 0 });
    e.set(Health, { hp: 1, max: 1 });
  }
}

test('a piercing round goes on when its kill splashes the enemies behind to death', () => {
  const sim = refSim();
  fragilePack(sim);
  const round = sim.world.spawn(
    Projectile({ kind: 'slug', fromPlayer: true, damage: 60, ttl: 30, radius: 0.2, crit: false }),
    Position({ x: 9.6, z: 10 }),
    Velocity({ x: 40, z: 0 }),
  );
  sim.projExtra.set(round, {
    pierce: 5,
    hits: [],
    knockback: 0,
    stagger: 0,
    sx: 9.6,
    sz: 10,
    tx: 20,
    tz: 10,
    total: 30,
    source: 0,
  });
  expect(() => projectileStep(sim)).not.toThrow();
  expect(sim.world.query(Enemy)).toHaveLength(0);
});
