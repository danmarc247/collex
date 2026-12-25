/** The gate operator talks with the real story text; the gate panel opens once that talk is closed. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { createHubInteractionRouter } from '../../../src/game/game/hubInteractionRouter';
import { createNarrator } from '../../../src/game/story/narrator';
import { BARK_TUNING } from '../../../src/game/story/table';
import { Clock } from '../../../src/sim/world/traits';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { makeSim, must } from '../sim/helpers';

const story = readFileSync(resolve('public/story/collex.json'), 'utf8');
const outposts = ROUTE.slice(1).map((s) => [s.name, s.depth] as const);

function atGate(depth: number) {
  const sim = makeSim({ scene: 'hub', save: saveAt(depth, { cleared: 3 }) });
  const narrator = createNarrator(story, 7, null);
  const openStationPanel = vi.fn();
  const hud = new Proxy({}, { get: () => () => undefined });
  const router = createHubInteractionRouter({
    sim,
    hud: hud as Parameters<typeof createHubInteractionRouter>[0]['hud'],
    openStationPanel,
    greetOperator: (station, knot) => void narrator.greet(sim, station, knot),
    hasActiveConversation: () => narrator.conversation() !== null,
    seenBeatIds: new Set<string>(),
  });
  /** What the game does once per frame. */
  const frame = () => {
    narrator.update(sim, []);
    router.syncConversationHandoff(narrator.conversation());
  };
  frame();
  router.openHubStation('gate', false);
  frame();
  for (let i = 0; i < 20 && must(narrator.conversation()).choices.length > 0; i++) {
    narrator.choose(must(must(narrator.conversation()).choices[0]).index);
    frame();
  }
  return { sim, narrator, router, frame, openStationPanel };
}

test.each(outposts)(
  '%s: the last words stay until the player closes them, then the panel opens',
  (_n, depth) => {
    const { narrator, frame, openStationPanel } = atGate(depth);
    expect(narrator.conversation()?.lines.length).toBeGreaterThan(0);
    expect(openStationPanel).not.toHaveBeenCalled();
    narrator.choose(0); // what closing the dialog sends
    frame();
    expect(openStationPanel.mock.calls).toEqual([['gate', false]]);
  },
);

test.each(outposts)('%s: without closing, the panel opens after a while', (_n, depth) => {
  const { sim, frame, openStationPanel } = atGate(depth);
  const clock = must(sim.world.get(Clock));
  sim.world.set(Clock, { ...clock, tick: clock.tick + BARK_TUNING.closedConversationSteps });
  frame();
  expect(openStationPanel.mock.calls).toEqual([['gate', false]]);
});
