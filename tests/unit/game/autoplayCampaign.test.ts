import { expect, test } from 'vitest';
import { nextStop } from '../../../src/game/game/autoplayCampaign';
import { createAutoplayBotState } from '../../../src/sim/autoplayBot';
import { lookAround } from '../../../src/sim/autoplayBot/lookAround';
import { extract } from '../../../src/sim/autoplayBot/modes/extract';
import { noActions } from '../../../src/sim/world/actions';
import { saveAt } from '../fixtures/campaignRoute';
import { makeSim } from '../sim/helpers';

test('autoplay respects unsigned transit and visits a real zone before moving on', () => {
  const fresh = makeSim({ scene: 'hub', seed: 7, save: saveAt(0, { cleared: 0, level: 2 }) });
  expect(nextStop(fresh, { readyStation: () => 'merchant' }, 0)).toEqual({
    type: 'deploy_sector1_zone',
    zoneId: 'corroded_noir',
  });
  const first = makeSim({ scene: 'hub', seed: 7, save: saveAt(0, { cleared: 3, level: 7 }) });
  expect(nextStop(first, null, 0)).toBe('supervisor');
});
test('autoplay cannot enter the finale before the story and level are ready', () => {
  const sim = makeSim({ scene: 'hub', seed: 7, depth: 4, save: saveAt(4, { cleared: 3, level: 30 }) });
  expect(nextStop(sim, null, 0)).toBe('gate');
  const story = {
    finaleFacts: () => ({
      chapter15Told: true,
      knowledge: 90,
      chapter16Told: false,
      sovereignRisen: false,
      endingReached: false,
    }),
  };
  expect(nextStop(sim, story, 0)).toMatchObject({ type: 'deploy_finale', knowledge: 90 });
});

test('autoplay approaches the gate and gives its prompt time to appear before interacting', () => {
  const sim = makeSim({ scene: 'reference', seed: 7 }),
    bot = createAutoplayBotState();
  const a = noActions(),
    view = lookAround(sim, bot, a);
  if (!view) throw new Error('No player');
  view.run.exitOpen = true;
  view.run.nearStation = 'exit';
  view.px = sim.level.exit.x - 3;
  view.pz = sim.level.exit.z;
  expect(extract(view)).toBe(true);
  expect(a.moveX).toBe(1);
  expect(a.interact).toBe(false);
  view.px = sim.level.exit.x - 1;
  for (let i = 0; i < 24; i++) {
    view.actions = noActions();
    extract(view);
    expect(view.actions.interact).toBe(false);
  }
  extract(view);
  expect(view.actions.interact).toBe(true);
});
