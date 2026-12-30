/** The jumps to the motion of the figures: K-04 alone, and K-04 among six standins. */
import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { Enemy } from '../../../src/sim/world/traits';

test.each([
  ['motion-hero', 0],
  ['motion-fight', 6],
] as const)('%s has %i attackers', (id, count) => {
  const review = reviews.find((r) => r.id === id);
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 7,
    scene: 'hub',
    testMode: false,
    useSaves: false,
  };
  const { sim } = createStartState(opts as unknown as GameOptions, prepareReview);
  expect([...sim.world.query(Enemy)].length).toBe(count);
  destroySim(sim);
});
