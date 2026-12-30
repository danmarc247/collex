import { expect, test } from 'vitest';
import { serviceReviews } from '../../../src/game/contracts/reviewsService';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { getWorldFloorHazardsState } from '../../../src/sim/systems';
import { must } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { Player, Position } from '../../../src/sim/world/traits';

const KIND = {
  'service-trap-vent': 'pressureVents',
  'service-trap-wire': 'arcPylons',
  'service-trap-canister': 'slagCanisters',
  'service-trap-pipe': 'coolantConduits',
} as const;

test.each(serviceReviews.filter((r) => r.id in KIND))('$id stands beside its trap', (review) => {
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 7,
    scene: 'hub',
    testMode: false,
    useSaves: false,
  };
  const sim = createStartState(opts as unknown as GameOptions, prepareReview).sim as SimInternal;
  step(sim, noActions());
  const hero = must(sim.world.queryFirst(Player, Position)?.get(Position));
  const state = must(getWorldFloorHazardsState(sim));
  const all = state[KIND[review.id as keyof typeof KIND]].map((t) =>
    'ax' in t ? { x: t.ax, z: t.az } : { x: t.x, z: t.z },
  );
  expect(Math.min(...all.map((t) => Math.hypot(t.x - hero.x, t.z - hero.z)))).toBeLessThan(2.5);
  destroySim(sim);
});
