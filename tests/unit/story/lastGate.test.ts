/** The way through the last gate with the real story: both talks of the gate, then the finale is open. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { finaleStory } from '../../../src/game/contracts/outpostGate';
import { createHubInteractionRouter } from '../../../src/game/hud/hubInteractionRouter';
import { createNarrator } from '../../../src/game/story/narrator';
import { deployFinale, finaleMissing } from '../../../src/sim/systems/campaignGate';
import { finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { saveAt } from '../fixtures/campaignRoute';
import { storyBeforeLastGate } from '../fixtures/storyBeforeLastGate';
import { makeSim, must } from '../sim/helpers';

const json = readFileSync(resolve('public/story/collex.json'), 'utf8');

test('Outpost V: the gate tells its talk and chapter 15, then the finale opens for the first time', () => {
  const sim = makeSim({ scene: 'hub', save: saveAt(4, { cleared: 3, level: 30 }) });
  const narrator = createNarrator(json, 7, storyBeforeLastGate());
  const openStationPanel = vi.fn();
  const router = createHubInteractionRouter({
    sim,
    hud: new Proxy({}, { get: () => () => undefined }) as never,
    openStationPanel,
    greetOperator: (station, knot) => void narrator.greet(sim, station, knot),
    hasActiveConversation: () => narrator.conversation() !== null,
    seenBeatIds: new Set<string>(),
  });
  const frame = () => {
    narrator.update(sim, []);
    router.syncConversationHandoff(narrator.conversation());
  };
  frame();
  expect(finaleMissing(sim, finaleStory(narrator))).toEqual(['chapter15']);

  let visits = 0;
  while (finaleMissing(sim, finaleStory(narrator)).length > 0 && visits < 5) {
    visits++;
    router.openHubStation('gate', false);
    frame();
    for (let i = 0; i < 40 && narrator.conversation(); i++) {
      const talk = must(narrator.conversation());
      narrator.choose(talk.choices[0]?.index ?? 0);
      frame();
    }
  }
  expect(narrator.finaleFacts().chapter15Told).toBe(true);
  expect(visits).toBeLessThanOrEqual(2);
  expect(openStationPanel).toHaveBeenLastCalledWith('gate', false);
  expect(deployFinale(sim, finaleStory(narrator))).toBe(true);
  expect(must(finaleRuntime(sim)).finale.phase).toBe('approach');
});
