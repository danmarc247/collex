/** The way through the last gate with the real story: both talks of the gate, then the finale is open. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { finaleStory } from '../../../src/game/contracts/outpostGate';
import { createHubInteractionRouter } from '../../../src/game/game/hubInteractionRouter';
import { createNarrator } from '../../../src/game/story/narrator';
import { deployFinale, finaleMissing } from '../../../src/sim/systems/campaignGate';
import { finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { saveAt } from '../fixtures/campaignRoute';
import { storyBeforeLastGate } from '../fixtures/storyBeforeLastGate';
import { makeSim, must } from '../sim/helpers';

const json = readFileSync(resolve('public/story/collex.json'), 'utf8');

function atLastGate() {
  const sim = makeSim({ scene: 'hub', save: saveAt(4, { cleared: 3, level: 30 }) });
  const narrator = createNarrator(json, 7, storyBeforeLastGate());
  const openStationPanel = vi.fn();
  const router = createHubInteractionRouter({
    sim,
    hud: new Proxy({}, { get: () => () => undefined }) as never,
    openStationPanel,
    greetOperator: (station, knot) => void narrator.greet(sim, station, knot),
    hasActiveConversation: () => narrator.conversation() !== null,
    resumeTalk: (station) => narrator.resume(station),
    seenBeatIds: new Set<string>(),
  });
  const frame = () => {
    narrator.update(sim, []);
    router.syncConversationHandoff(narrator.conversation());
  };
  /** Answers with the first choice until the talk is over, then closes it. */
  const talkToTheEnd = () => {
    for (let i = 0; i < 40 && narrator.conversation(); i++) {
      narrator.choose(narrator.conversation()?.choices[0]?.index ?? 0);
      frame();
    }
  };
  frame();
  return { sim, narrator, router, openStationPanel, frame, talkToTheEnd };
}

test('Outpost V: the gate tells its talk and chapter 15, then the finale opens for the first time', () => {
  const { sim, narrator, router, openStationPanel, frame, talkToTheEnd } = atLastGate();
  expect(finaleMissing(sim, finaleStory(narrator))).toEqual(['chapter15']);

  for (let visit = 1; visit <= 2; visit++) {
    router.openHubStation('gate', false);
    frame();
    expect(narrator.conversation()).not.toBeNull();
    // The panel waits for the end of the talk; opened under it, it would be gone afterwards.
    expect(openStationPanel).toHaveBeenCalledTimes(visit - 1);
    talkToTheEnd();
    expect(openStationPanel).toHaveBeenCalledTimes(visit);
  }
  expect(narrator.finaleFacts().chapter15Told).toBe(true);
  expect(openStationPanel).toHaveBeenLastCalledWith('gate', false);
  expect(deployFinale(sim, finaleStory(narrator))).toBe(true);
  expect(must(finaleRuntime(sim)).finale.phase).toBe('approach');
});

test('Outpost V: chapter 15, closed halfway, comes back at the gate and nowhere else', () => {
  const { sim, narrator, router, openStationPanel, frame, talkToTheEnd } = atLastGate();
  for (let visit = 0; visit < 2; visit++) {
    router.openHubStation('gate', false);
    frame();
    if (visit === 0) talkToTheEnd();
  }
  const asked = must(narrator.conversation());
  expect(asked.choices.length).toBeGreaterThan(1);
  expect(asked.asked).toBeUndefined();
  expect(finaleMissing(sim, finaleStory(narrator))).toEqual(['chapter15']);

  expect(narrator.resume('merchant')).toBe(false);
  openStationPanel.mockClear();
  router.openHubStation('gate', false);
  frame();
  expect(must(narrator.conversation())).toEqual({ ...asked, asked: 1 });
  expect(openStationPanel).not.toHaveBeenCalled();

  talkToTheEnd();
  expect(openStationPanel.mock.calls).toEqual([['gate', false]]);
  expect(finaleMissing(sim, finaleStory(narrator))).toEqual([]);
  expect(narrator.resume('gate')).toBe(false);
});
