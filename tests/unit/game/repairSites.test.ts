/** What the player reads at a repair site, and the five review jumps that lead to them. */
import { afterEach, describe, expect, it } from 'vitest';
import { repairReviews } from '../../../src/game/contracts/reviewsRepairs';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createSimSteps } from '../../../src/game/game/simSteps';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { repairPrompt } from '../../../src/game/hudSync/repairPrompt';
import { destroySim } from '../../../src/sim/create';
import { type ExtendedSaveData, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { REPAIR_SITES, readRepair } from '../../../src/sim/systems/outpostRepairs';
import { noActions } from '../../../src/sim/world/actions';
import { saveAt } from '../fixtures/campaignRoute';
import { closeSims, open, press, siteAt, spotAt, stand, veteranSave } from '../sim/outpostRepairs/kit';

afterEach(closeSims);

describe('the prompt at a site', () => {
  it('offers the repair with one in hand and falls silent afterwards', () => {
    const sim = open({ ...veteranSave(0), outpostRepairs: { unspent: 1, done: [] } });
    expect(repairPrompt(readRepair(sim)), 'far away').toBeNull();
    stand(sim, spotAt(sim, siteAt(0)));
    expect(repairPrompt(readRepair(sim))).toEqual({ text: 'F  Repair the relay post' });
    press(sim);
    expect(repairPrompt(readRepair(sim))).toBeNull();
  });

  it('says how to earn a repair once replays exist, and nothing before', () => {
    const cleared = open(veteranSave(1));
    stand(cleared, spotAt(cleared, siteAt(1)));
    expect(repairPrompt(readRepair(cleared))).toEqual({
      text: 'The coolant pipe is broken. Finish a replay to earn a repair.',
    });
    const early = open(saveAt(1, { cleared: 1, level: 9 }));
    stand(early, spotAt(early, siteAt(1)));
    expect(repairPrompt(readRepair(early))).toBeNull();
  });
});

describe('the save', () => {
  it('is written in the step of the repair, once, so closing the game cannot undo it', () => {
    const sim = open({ ...veteranSave(2), outpostRepairs: { unspent: 1, done: [] } });
    stand(sim, spotAt(sim, siteAt(2)));
    const written: unknown[] = [];
    const steps = createSimSteps({
      sim,
      queue: [],
      terminal: { tryActivate: () => false },
      hubAccess: { openNearStation: () => false, levelChanged: () => {} },
      levels: { travelling: false, travel: async () => {} },
      modules: { narrator: null },
      persist: () => written.push((toSave(sim) as ExtendedSaveData).outpostRepairs),
    });
    steps.run({ ...noActions(), interact: true });
    for (let i = 0; i < 30; i++) steps.run({ ...noActions(), interact: i % 2 === 1 });
    expect(written).toEqual([{ unspent: 0, done: ['hub_gallery'] }]);
  });
});

describe('the review jumps', () => {
  it.each(repairReviews.map((review, depth) => ({ review, depth, id: review.id })))(
    '$id stands at the broken site with one repair in hand',
    ({ review, depth }) => {
      const opts = {
        review,
        settings: DEFAULT_SETTINGS,
        seed: 61,
        scene: 'stacks',
        testMode: false,
        useSaves: true,
      };
      const { sim } = createStartState(opts as unknown as GameOptions, prepareReview);
      try {
        step(sim, noActions());
        const site = REPAIR_SITES[depth];
        expect(readRepair(sim)).toMatchObject({ site: site?.id, near: true, repaired: false, ready: true });
        press(sim as SimInternal);
        expect(readRepair(sim)?.repaired).toBe(true);
      } finally {
        destroySim(sim);
      }
    },
  );
});
