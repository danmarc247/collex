import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createDebriefFeed } from '../../../src/game/contracts/operatorDebriefs';
import { buildTelemetryWallSnapshot } from '../../../src/game/contracts/outpostSnapshots';
import { createSim, destroySim } from '../../../src/sim/create';
import { getPostStoryBeatForNpc } from '../../../src/sim/npc/hubInteractionRouter';
import { postStoryNpcId } from '../../../src/sim/npc/postStoryCast';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';

const scene = (station: string, depth: number) => getPostStoryBeatForNpc(postStoryNpcId(station, depth)).id;

describe.each([0, 1, 4])('after the ending, in the outpost at depth %i', (depth) => {
  let sim: Sim;
  let seen: Set<string>;
  let ending: string;
  beforeEach(() => {
    sim = createSim({ seed: 7, scene: 'hub', depth });
    seen = new Set();
    ending = 'audit';
    sim.seenBeatIds = seen;
    sim.storyEnding = () => ending;
  });
  afterEach(() => destroySim(sim));

  const lit = () => createDebriefFeed()(sim, 15, 3, 40, 3, true, depth).activeOperators;

  test('a beacon burns for every closing scene that waits, and goes out once it was heard', () => {
    expect(lit()).toEqual(['pell', 'solis', 'kroll']);
    seen.add(scene('merchant', depth));
    expect(lit()).toEqual(['solis', 'kroll']);
    seen.add(scene('gaffer', depth)).add(scene('supervisor', depth));
    expect(lit()).toEqual([]);
  });

  test('the feed notices the ending without other progress', () => {
    ending = '';
    const read = createDebriefFeed();
    const before = read(sim, 0, 0, 0, 0, false, depth);
    expect(before.anyActive).toBe(false);
    ending = 'quiet';
    expect(read(sim, 0, 0, 0, 0, false, depth).totalUnread).toBe(3);
  });

  test('the telemetry wall lists the same scenes', () => {
    expect(buildTelemetryWallSnapshot(sim, seen).debriefs.totalUnread).toBe(3);
  });

  test('an operator falls silent after the closing scene, not before', () => {
    const quiet = () =>
      (sim as SimInternal).npcs?.hub?.operators.filter((op) => op.purelyFunctional).map((op) => op.id);
    step(sim, noActions());
    expect(quiet()).toEqual([]);
    seen.add(scene('merchant', depth));
    step(sim, noActions());
    expect(quiet()).toEqual(['quartermaster']);
  });
});
