/**
 * Stations with a service tell the chapters of their operator before the service opens. Chapter 14 is
 * needed for chapter 15, and that one for the last gate: without these talks the campaign has no end.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { InkList, Story } from 'inkjs';
import { expect, test, vi } from 'vitest';
import { finaleStory } from '../../../src/game/contracts/outpostGate';
import { createHubInteractionRouter } from '../../../src/game/game/hubInteractionRouter';
import { createNarrator } from '../../../src/game/story/narrator';
import type { StationKind } from '../../../src/sim/level';
import { finaleMissing } from '../../../src/sim/systems/campaignGate';
import { saveAt } from '../fixtures/campaignRoute';
import { storyBeforeLastGate } from '../fixtures/storyBeforeLastGate';
import { makeSim } from '../sim/helpers';

const json = readFileSync(resolve('public/story/collex.json'), 'utf8');

function outpost(depth: number, untold: readonly number[]) {
  const save = saveAt(depth, { cleared: 3, level: 30 });
  save.run.deaths = 2;
  const sim = makeSim({ scene: 'hub', save });
  let saved = storyBeforeLastGate(90, untold);
  const narrator = createNarrator(json, 7, saved);
  const opened = vi.fn();
  const barks: string[] = [];
  const hud = new Proxy({}, { get: (_, name) => () => void opened(String(name)) });
  const router = createHubInteractionRouter({
    sim,
    hud: hud as never,
    openStationPanel: opened,
    greetOperator: (station, knot) => {
      for (const l of narrator.greet(sim, station, knot)) barks.push(l.line);
    },
    hasActiveConversation: () => narrator.conversation() !== null,
    resumeTalk: (station) => narrator.resume(station),
    seenBeatIds: new Set<string>(),
  });
  const frame = () => {
    narrator.update(sim, []);
    router.syncConversationHandoff(narrator.conversation());
  };
  const told = (n: number): boolean => {
    saved = narrator.save() ?? saved;
    const story = new Story(json);
    story.state.LoadJson((JSON.parse(saved) as { ink: string }).ink);
    const seen = new InkList(story.variablesState.$('seen') as unknown as InkList);
    return seen.toString().includes(`ch${String(n).padStart(2, '0')}`);
  };
  /** Opens the station and answers with the first choice until nobody asks anything more. */
  const visit = (station: StationKind) => {
    opened.mockClear();
    router.openHubStation(station, false);
    frame();
    const underTalk = narrator.conversation() !== null && opened.mock.calls.length > 0;
    for (let i = 0; i < 60 && narrator.conversation(); i++) {
      narrator.choose(narrator.conversation()?.choices[0]?.index ?? 0);
      frame();
    }
    return { underTalk, opened: opened.mock.calls.length };
  };
  frame();
  return { sim, narrator, visit, told, barks };
}

test.each([
  [2, 'merchant', 0],
  [2, 'merchant', 3],
  [7, 'gaffer', 1],
  [7, 'gaffer', 3],
  [6, 'supervisor', 1],
  [6, 'supervisor', 4],
  [14, 'supervisor', 3],
  [14, 'supervisor', 4],
] as const)(
  'chapter %i starts at the %s of Outpost %i, and the service opens after it',
  (n, station, depth) => {
    const hub = outpost(depth, [n]);
    for (let i = 0; i < 12 && !hub.told(n); i++) {
      const seen = hub.visit(station);
      expect(seen.underTalk).toBe(false);
      expect(seen.opened).toBeGreaterThan(0);
    }
    expect(hub.told(n)).toBe(true);
  },
);

test('a character who has heard nothing from Philippa can still open the last gate', () => {
  const hub = outpost(4, [2, 6, 7, 14]);
  expect(finaleMissing(hub.sim, finaleStory(hub.narrator))).toEqual(['chapter15']);
  for (let i = 0; i < 12 && !hub.told(14); i++) hub.visit('supervisor');
  for (let i = 0; i < 4 && !hub.told(15); i++) hub.visit('gate');
  expect(finaleMissing(hub.sim, finaleStory(hub.narrator))).toEqual([]);
});

test('with nothing new to tell the service opens at once, with a word of greeting', () => {
  const hub = outpost(4, []);
  for (let i = 0; i < 12; i++) hub.visit('merchant');
  hub.barks.length = 0;
  expect(hub.visit('merchant')).toEqual({ underTalk: false, opened: 1 });
  expect(hub.barks.length).toBeGreaterThan(0);
});
