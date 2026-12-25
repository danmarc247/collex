/** A talk closed before its last answer waits at its station, with the real story text (Collex-j977). */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, vi } from 'vitest';
import { createHubInteractionRouter } from '../../../src/game/game/hubInteractionRouter';
import { createNarrator } from '../../../src/game/story/narrator';
import type { StationKind } from '../../../src/sim/level';
import { saveAt } from '../fixtures/campaignRoute';
import { makeSim, must } from '../sim/helpers';

const story = readFileSync(resolve('public/story/collex.json'), 'utf8');

const PLACES: readonly [
  name: string,
  depth: number,
  station: StationKind,
  elsewhere: StationKind,
  opens: string,
][] = [
  ['the supervisor of Outpost-04', 0, 'supervisor', 'gate', 'bounties'],
  ['the gate of Outpost II', 1, 'gate', 'merchant', 'gate'],
];

test.each(PLACES)(
  '%s: the talk comes back, and its panel opens after the last answer',
  (_n, depth, station, elsewhere, opens) => {
    const sim = makeSim({ scene: 'hub', save: saveAt(depth, { cleared: 3 }) });
    const narrator = createNarrator(story, 7, null);
    const seenBeatIds = new Set<string>();
    const opened = vi.fn();
    const board = { toggleBounties: (open?: boolean) => open !== false && opened('bounties') };
    const router = createHubInteractionRouter({
      sim,
      hud: new Proxy(board, { get: (t, key) => Reflect.get(t, key) ?? (() => undefined) }) as never,
      openStationPanel: (at) => opened(at),
      greetOperator: (at, knot) => void narrator.greet(sim, at, knot),
      hasActiveConversation: () => narrator.conversation() !== null,
      resumeTalk: (at) => narrator.resume(at),
      seenBeatIds,
    });
    const frame = () => {
      narrator.update(sim, []);
      router.syncConversationHandoff(narrator.conversation());
    };
    frame();
    router.openHubStation(station, false);
    frame();
    const talk = must(narrator.conversation());
    expect(talk.choices.length).toBeGreaterThan(0);
    expect(talk.asked).toBeUndefined();

    // The dialog is closed now. Another station opens at once and keeps its own talk for later.
    opened.mockClear();
    const heard = [...seenBeatIds];
    router.openHubStation(elsewhere, false);
    frame();
    expect(opened.mock.calls).toEqual([[elsewhere]]);
    expect([...seenBeatIds]).toEqual(heard);
    expect(narrator.conversation()).toEqual(talk);

    opened.mockClear();
    router.openHubStation(station, false);
    frame();
    expect(narrator.conversation()).toEqual({ ...talk, asked: 1 });
    expect(opened).not.toHaveBeenCalled();

    for (let i = 0; i < 20 && narrator.conversation(); i++) {
      narrator.choose(narrator.conversation()?.choices[0]?.index ?? 0);
      frame();
    }
    expect(narrator.conversation()).toBeNull();
    expect(opened.mock.calls).toEqual([[opens]]);
    expect(narrator.resume(station)).toBe(false);
  },
);
