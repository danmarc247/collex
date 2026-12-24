/**
 * Cost of the systems that look at every enemy: shots in a crowd, sleeping packs and repairers (Collex-jxca).
 * Vitest puts a getter in front of every import, so compare these numbers only with each other and with
 * earlier runs; `cappedSector.bench.ts` measures the bundled step against the budget.
 */
import { expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { enemyStep, projectileStep, setSupportRole } from '../../src/sim/systems';
import { must } from '../../src/sim/systems/internal';
import { Enemy, Health, Position, Projectile, Velocity } from '../../src/sim/world/traits';

const floor = () => createSim({ seed: 7, scene: 'foundry', depth: 0, skipPrologue: true }) as SimInternal;

/** Shots that fly on and hit nobody, so each sample does the same work. */
function shotsInFlight(count: number): { sim: SimInternal; step: () => void } {
  const sim = floor();
  const { x, z } = sim.level.start;
  const shots = Array.from({ length: count }, (_, i) =>
    sim.world.spawn(
      Projectile({ kind: 'round', fromPlayer: i % 4 !== 0, damage: 1, ttl: 1e9, radius: 0.15, crit: false }),
      Position({ x, z }),
      Velocity({ x: 0.001, z: 0 }),
    ),
  );
  must(sim.player).set(Position, { x: x + 3, z });
  return {
    sim,
    step: () => {
      for (const e of shots) e.set(Position, { x, z });
      projectileStep(sim);
    },
  };
}

test('enemies and shots, about 180 enemies', async ({ bench }) => {
  const few = shotsInFlight(20);
  const many = shotsInFlight(200);
  const asleep = floor();
  const repair = floor();
  [...repair.world.query(Enemy)].forEach((e, i) => {
    e.set(Enemy, { ...must(e.get(Enemy)), awake: true, state: 'chase' });
    const h = must(e.get(Health));
    e.set(Health, { hp: h.max / 2, max: h.max });
    if (i % 6 === 0) setSupportRole(repair, e, 'repairer');
  });
  const results = await bench.compare(
    bench('projectileStep, 20 shots', few.step),
    bench('projectileStep, 200 shots', many.step),
    bench('enemyStep, all asleep', () => enemyStep(asleep)),
    bench('enemyStep, all awake, 30 repairers', () => enemyStep(repair)),
  );
  const mean = (name: Parameters<typeof results.get>[0]) => must(results.get(name)?.latency?.mean);
  expect(few.sim.world.query(Projectile)).toHaveLength(20);
  expect(many.sim.world.query(Projectile)).toHaveLength(200);
  expect(mean('projectileStep, 200 shots')).toBeLessThan(2);
  expect(mean('enemyStep, all asleep')).toBeLessThan(4);
  for (const sim of [few.sim, many.sim, asleep, repair]) destroySim(sim);
});
