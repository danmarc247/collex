/** Spec surface-wear: the review jumps for the traces of a fight. */
import { afterEach, expect, test } from 'vitest';
import { type Review, reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { WEAPON_CLASSES } from '../../../src/shared/worldVocab';
import { destroySim, type SimInternal } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';
import { Inventory } from '../../../src/sim/world/traits';

let sim: SimInternal | null = null;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = null;
});

test.each([
  ['fight-traces', 'corroded_noir'],
  ['fight-traces-white', 'white_void'],
])('%s: a crowd to fight in %s, and one weapon of each class to compare', (id, look) => {
  const review = reviews.find((r) => r.id === id) as Review;
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 61,
    scene: 'stacks',
    testMode: false,
    useSaves: false,
  };
  sim = createStartState(opts as unknown as GameOptions, prepareReview).sim as SimInternal;
  expect(sim.level.tilesetId).toBe(look);
  expect(sim.god).toBe(true);
  expect(observeWorld(sim).enemies.length).toBeGreaterThanOrEqual(25);
  const inv = sim.world.get(Inventory);
  const classes = [inv?.equipped.weapon, ...(inv?.items ?? [])].map((item) => item?.weaponClass);
  for (const weapon of WEAPON_CLASSES) expect(classes).toContain(weapon);
});
