import { expect, test } from 'vitest';
import { airReviews } from '../../../src/game/contracts/reviewsAir';
import { spotBeforeFault } from '../../../src/game/game/reviewAir';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createSim } from '../../../src/sim/create';
import { Enemy } from '../../../src/sim/world/traits';

test('the reviews of steam, sparks and discharges find open floor beside a fault', () => {
  for (const seed of [7, 8, 9])
    for (const scene of ['foundry', 'tenement', 'stacks'] as const)
      expect(spotBeforeFault(createSim({ seed, scene }), 'air-arcs'), `${scene} ${seed}`).toBeDefined();
});

test('nobody attacks while you judge the air or the broken picture', () => {
  for (const review of airReviews) {
    const sim = createSim({ seed: review.seed, scene: review.scene });
    prepareReview(sim, review);
    expect(sim.world.query(Enemy).length, review.id).toBe(0);
  }
});
