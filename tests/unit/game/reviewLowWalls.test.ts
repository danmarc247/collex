/** The jumps to low walls start where a full wall would cover the player, in a fight. */
import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { lowWallReviews } from '../../../src/game/contracts/reviewsLowWalls';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { isColumnCovered } from '../../../src/game/view/wallVisibility/sight';
import { destroySim } from '../../../src/sim/create';
import { Enemy, Player, Position } from '../../../src/sim/world/traits';

test.each(lowWallReviews.map((r) => r.id))('%s', (id) => {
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
  const at = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!at) throw Error('No player');
  const eye = { x: at.x + 7.04, y: 12.77, z: at.z + 7.04 };
  expect(isColumnCovered(sim.level, 3.2, eye, at.x, at.z)).toBe(true);
  expect([...sim.world.query(Enemy)].length).toBeGreaterThanOrEqual(4);
  destroySim(sim);
});
