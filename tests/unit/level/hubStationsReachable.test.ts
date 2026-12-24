import { expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import { IsPlayer, Position, Run } from '../../../src/sim/world/traits';

test.each([0, 1, 2, 3, 4])('outpost %i: a click on any station walks the player up to it', (depth) => {
  const sim = createSim({ seed: 7, scene: 'hub', depth, skipPrologue: true });
  expect(sim.level.stations.length).toBeGreaterThan(0);
  for (const station of sim.level.stations) {
    const reached = () => {
      const p = sim.world.queryFirst(IsPlayer, Position)?.get(Position);
      return p !== undefined && Math.hypot(p.x - station.x, p.z - station.z) < 1.6;
    };
    for (let n = 0; n < 900 && !reached(); n++)
      step(sim, { ...noActions(), moveTo: { x: station.x, z: station.z } });
    expect(reached(), station.kind).toBe(true);
    expect(sim.world.get(Run)?.nearStation).toBe(station.kind);
  }
  destroySim(sim);
});
