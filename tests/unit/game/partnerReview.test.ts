/** Each of the three jumps leads to the call it promises, without a further step by the player. */
import { afterEach, expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { readPartnerCall } from '../../../src/sim/systems/relayPartners';
import { isScaledReplay } from '../../../src/sim/systems/replayContracts';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';

let sim: Sim | undefined;
afterEach(() => {
  if (sim) destroySim(sim);
});

test.each([
  ['partner-kroll', 'flank'],
  ['partner-solis', 'cast'],
  ['partner-pell', 'last'],
])('%s shows the %s call within ten seconds', (id, kind) => {
  const review = reviews.find((r) => r.id === id);
  if (!review) throw new Error(id);
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 61,
    scene: 'stacks',
    testMode: false,
    useSaves: true,
  };
  ({ sim } = createStartState(opts as unknown as GameOptions, prepareReview));
  expect(isScaledReplay(sim)).toBe(true);
  for (let i = 0; i < 600 && !readPartnerCall(sim); i++) step(sim, noActions());
  expect(readPartnerCall(sim)?.kind).toBe(kind);
});
