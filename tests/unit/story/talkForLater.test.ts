/** Closing a talk early means "later": its service opens at once, with the real story text (Collex-67ee). */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { createHubInteractionRouter } from '../../../src/game/game/hubInteractionRouter';
import { createNarrator } from '../../../src/game/story/narrator';
import type { StationKind } from '../../../src/sim/level';
import { saveAt } from '../fixtures/campaignRoute';
import { makeSim, must } from '../sim/helpers';

const story = readFileSync(resolve('public/story/collex.json'), 'utf8');

/** An outpost with a talk at `station`; `opened` lists every service and panel that opened. */
function visit(depth: number, cleared: number, station: StationKind) {
  const sim = makeSim({ scene: 'hub', save: saveAt(depth, { cleared }) });
  const narrator = createNarrator(story, 7, null);
  const opened = vi.fn();
  const other = { open: false };
  const services = {
    capturesInput: () => other.open,
    toggleBounties: (open?: boolean) => open !== false && opened('bounties'),
    toggleCalibrationBench: (open?: boolean) => open !== false && opened('bench'),
    toggleStash: (open?: boolean) => open !== false && opened('stash'),
  };
  const router = createHubInteractionRouter({
    sim,
    hud: new Proxy(services, { get: (t, key) => Reflect.get(t, key) ?? (() => undefined) }) as never,
    openStationPanel: (at) => opened(at),
    greetOperator: (at, knot) => void narrator.greet(sim, at, knot),
    hasActiveConversation: () => narrator.conversation() !== null,
    resumeTalk: (at) => narrator.resume(at),
    seenBeatIds: new Set<string>(),
  });
  const frame = () => {
    narrator.update(sim, []);
    router.syncConversationHandoff(narrator.conversation());
  };
  const use = (at: StationKind = station) => {
    opened.mockClear();
    router.openHubStation(at, false);
    frame();
  };
  frame();
  use();
  return { narrator, router, opened, other, frame, use };
}

test.each<[string, number, number, StationKind, string]>([
  ['Merchant-09 of Outpost-04', 0, 0, 'merchant', 'merchant'],
  ['the calibration bench of Outpost-04', 0, 0, 'gaffer', 'bench'],
  ['the gate of Outpost II', 1, 3, 'gate', 'gate'],
])(
  '%s: a talk closed early opens the service and comes back at every visit',
  (_n, depth, cleared, station, service) => {
    const { narrator, router, opened, frame, use } = visit(depth, cleared, station);
    const talk = must(narrator.conversation());
    expect(talk.choices.length).toBeGreaterThan(0);

    for (let times = 0; times < 2; times++) {
      expect(opened).not.toHaveBeenCalled();
      router.postponeTalk();
      frame();
      expect(opened.mock.calls).toEqual([[service]]);
      frame();
      expect(opened).toHaveBeenCalledTimes(1);
      expect(must(narrator.conversation()).choices).toEqual(talk.choices);
      use();
    }

    opened.mockClear();
    for (let i = 0; i < 20 && narrator.conversation(); i++) {
      narrator.choose(narrator.conversation()?.choices[0]?.index ?? 0);
      frame();
    }
    expect(opened.mock.calls).toEqual([[service]]);
  },
);

test('a talk closed because the player opened something else brings no service on top of it', () => {
  const { router, opened, other, frame } = visit(0, 0, 'merchant');
  other.open = true;
  router.postponeTalk();
  frame();
  other.open = false;
  frame();
  expect(opened).not.toHaveBeenCalled();
});

test('Outpost II: the stash opens while a talk waits at the gate', () => {
  const { router, opened, frame, use } = visit(1, 3, 'gate');
  router.postponeTalk();
  frame();
  use('vending');
  expect(opened.mock.calls).toEqual([['stash']]);
});
