import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { attackRange, enemyNear, gearNear, stationNear } from '../../../src/game/game/targets';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Sim } from '../../../src/sim/sim';
import { Drop, Enemy, Player, Position } from '../../../src/sim/traits';
import { WEAPONS } from '../../../src/sim/tuning';

/** Far away from everything the level itself holds. */
const FAR = 5000;

describe('targets under the cursor', () => {
  let sim: Sim;
  beforeEach(() => {
    sim = createSim({ seed: 7, scene: 'hub' });
  });
  afterEach(() => destroySim(sim));

  test('the nearest enemy inside the radius wins; the edge is outside', () => {
    sim.world.spawn(Enemy, Position({ x: FAR + 1, z: 0 }));
    sim.world.spawn(Enemy, Position({ x: FAR - 0.5, z: 0 }));
    expect(enemyNear(sim.world, FAR, 0, 1.45)).toMatchObject({ x: FAR - 0.5, z: 0 });
    expect(enemyNear(sim.world, FAR + 2, 0, 1)).toBeNull();
  });

  test('stations: nearest inside the radius, null without one', () => {
    const stations = [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
    ];
    expect(stationNear(stations, 0.9, 0, 1.7)).toEqual({ x: 1, z: 0 });
    expect(stationNear(stations, 9, 9, 1.7)).toBeNull();
    expect(stationNear([], 0, 0, 1.7)).toBeNull();
  });

  test('only gear can be clicked, not scrip', () => {
    sim.world.spawn(Drop({ what: 'scrip' }), Position({ x: FAR, z: 0 }));
    expect(gearNear(sim.world, FAR, 0, 1.6)).toBeNull();
    const gear = sim.world.spawn(Drop({ what: 'item' }), Position({ x: FAR + 1, z: 0 }));
    expect(gearNear(sim.world, FAR, 0, 1.6)).toEqual({ entityId: gear as number, x: FAR + 1, z: 0 });
  });

  test('a melee weapon reaches half a metre past its first swing', () => {
    const hero = sim.world.queryFirst(Player);
    const p = hero?.get(Player);
    if (!hero || !p) throw new Error('no player');
    hero.set(Player, { ...p, weaponClass: 'baton' });
    expect(attackRange(sim.world)).toBeCloseTo(WEAPONS.baton.range[0] + 0.55);
  });
});
