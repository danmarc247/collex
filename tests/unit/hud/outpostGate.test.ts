/** What the gate panels of Outposts II to V say: Zones, the way onward, and the conditions of the last gate. */
import { describe, expect, test } from 'vitest';
import type { FinaleFacts, Narrator } from '../../../src/game/contracts/narrator';
import {
  buildOutpostGateState,
  createOutpostGateFeed,
  finaleStory,
} from '../../../src/game/contracts/outpostGate';
import { finaleHints } from '../../../src/game/hud/stations/outpostGate';
import { ROUTE, type SaveOptions, saveAt } from '../fixtures/campaignRoute';
import { makeSim, must } from '../sim/helpers';

const facts: FinaleFacts = {
  chapter15Told: true,
  knowledge: 90,
  chapter16Told: false,
  sovereignRisen: false,
  endingReached: false,
};
const narrator = (patch: Partial<FinaleFacts> = {}, talking = false) =>
  ({
    finaleFacts: () => ({ ...facts, ...patch }),
    conversation: () => (talking ? { lines: [], choices: [] } : null),
  }) as unknown as Narrator;

const gateAt = (depth: number, o: SaveOptions, n: Narrator | null = narrator()) =>
  buildOutpostGateState(makeSim({ scene: 'hub', save: saveAt(depth, o) }), () => finaleStory(n));

describe.each(ROUTE.slice(1, 4))('$name', (stop) => {
  test('shows its own Zones and says why the way onward is closed', () => {
    const closed = (o: SaveOptions) => must(gateAt(stop.depth, o)).onward?.closed;
    const gate = must(gateAt(stop.depth, { cleared: 1 }));
    expect(gate.zones.map((z) => z.id)).toEqual(stop.zones.map((z) => z.id));
    expect(gate.onward?.hubId).toBe(stop.next);
    expect(gate.finale).toBeNull();
    expect(closed({ cleared: 2 })).toBe('zones');
    expect(closed({ cleared: 3 })).toBe('signature');
    expect(closed({ cleared: 3, signed: true })).toBeNull();
  });

  test('leads back to the outpost before it and to Outpost-04', () => {
    const back = must(gateAt(stop.depth, {})).back;
    expect(back.map((w) => w.hubId)).toEqual(
      stop.depth === 1 ? ['projection_sanctuary'] : [must(ROUTE[stop.depth - 1]).hub, 'projection_sanctuary'],
    );
    expect(back.every((w) => w.closed === null)).toBe(true);
  });
});

test('Outpost-04 and a running Zone have no such panel', () => {
  expect(gateAt(0, { cleared: 3 })).toBeNull();
});

describe('the last gate', () => {
  const hints = (o: SaveOptions, n: Narrator | null = narrator()) => finaleHints(must(gateAt(4, o, n)));

  test('names every missing condition in words, without internal ids', () => {
    const lines = hints({ level: 29 }, null);
    expect(lines).toEqual([
      'Clear SPLINTERED WEB, ASTROLABE ABYSS and SYNAPTIC CORTEX.',
      'Reach level 30.',
      'Speak with the queue at this gate. It forms once you know enough.',
      'Learn more from talks and logs: 0 of 90.',
    ]);
  });

  test('names only what is missing', () => {
    expect(hints({ cleared: 1, level: 30 })).toEqual(['Clear ASTROLABE ABYSS and SYNAPTIC CORTEX.']);
    expect(hints({ cleared: 3, level: 30 }, narrator({ knowledge: 72.6 }))).toEqual([
      'Learn more from talks and logs: 72 of 90.',
    ]);
    expect(hints({ cleared: 3, level: 30 })).toEqual([]);
  });

  test('chapter 15 counts once its talk is over', () => {
    expect(finaleStory(narrator({}, true)).chapter15Told).toBe(false);
    expect(finaleStory(narrator()).chapter15Told).toBe(true);
  });

  test('any ending opens it for good', () => {
    expect(hints({ level: 30 }, narrator({ endingReached: true, knowledge: 0 }))).toEqual([]);
    expect(hints({ level: 30, finaleBossDefeated: true }, null)).toEqual([]);
  });
});

test('the panel state stays the same object while nothing changes', () => {
  const sim = makeSim({ scene: 'hub', save: saveAt(4, { cleared: 3, level: 30 }) });
  let known = 80;
  const read = createOutpostGateFeed(() => narrator({ knowledge: known }));
  const first = read(sim);
  expect(read(sim)).toBe(first);
  known = 81;
  expect(read(sim)).not.toBe(first);
});
