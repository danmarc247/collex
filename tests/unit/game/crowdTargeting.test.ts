import { expect, test } from 'vitest';
import { enemyNear } from '../../../src/game/game/targets';
import { createSim, destroySim } from '../../../src/sim/create';
import { observeTargets } from '../../../src/sim/observations';
import { Enemy, Position } from '../../../src/sim/world/traits';

test('a dense crowd keeps the same target across 1000 cursor positions and skips distant records', () => {
  const sim = createSim({ scene: 'hub', seed: 7 });
  for (let i = 0; i < 250; i++) sim.world.spawn(Enemy, Position({ x: i % 25, z: Math.floor(i / 25) }));
  const old = (x: number, z: number) => {
    let min = 1.45 ** 2,
      best = 0;
    for (const q of observeTargets(sim, 'enemy')) {
      const d = (q.x - x) ** 2 + (q.z - z) ** 2;
      if (d < min) {
        min = d;
        best = q.id;
      }
    }
    return best;
  };
  const next = (x: number, z: number) => enemyNear(sim, x, z, 1.45)?.id ?? 0;
  let count = 0;
  for (let i = 0; i < 1000; i++) {
    const x = i * 0.037 - 5,
      z = i % 12;
    expect(next(x, z)).toBe(old(x, z));
    count += [...observeTargets(sim, 'enemy', x, z, 1.45)].length;
  }
  expect(count).toBeLessThan(4000);
  destroySim(sim);
});
