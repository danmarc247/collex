/** Spec `story`, "Save and restore": what changes the story without a line is saved too. */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createNarrator } from '../../../src/game/story/narrator';
import { createSim, destroySim } from '../../../src/sim/create';
import { ACT2_OPERATOR_BEATS } from '../../../src/sim/npc/hubInteractionRouter';
import type { SimEvent } from '../../../src/sim/world/events';
import type { Sim } from '../../../src/sim/world/sim';
import { Clock } from '../../../src/sim/world/traits';

const json = readFileSync('public/story/collex.json', 'utf8');
const buy = { type: 'vendor', action: 'buy', station: 'merchant' } as SimEvent;
const arrival = ACT2_OPERATOR_BEATS.find((b) => b.id === 'hub2_supervisor_arrival')?.inkKnot;

let sim: Sim;
beforeEach(() => {
  sim = createSim({ seed: 23, scene: 'hub', depth: 1 });
  sim.world.set(Clock, { tick: 1200 });
});
afterEach(() => destroySim(sim));

/** The value of an ink variable in a saved story. */
const inkNumber = (saved: string, name: string) =>
  Number(new RegExp(`${name}\\\\*":(\\d+)`).exec(saved)?.[1] ?? Number.NaN);

/** Lets everything be said that is due, so that only the events under test are left. */
function settle(narrator: ReturnType<typeof createNarrator>) {
  for (let i = 0; i < 20; i++) narrator.update(sim, []);
  narrator.save();
  expect(narrator.save()).toBeNull();
}

test('Trade without a remark: the trust it earned is saved', () => {
  const narrator = createNarrator(json, 23, null);
  settle(narrator);
  for (let i = 0; i < 4; i++) expect(narrator.update(sim, [buy])).toEqual([]);
  const saved = narrator.save();
  expect(saved).not.toBeNull();
  expect(inkNumber(saved ?? '', 'trust_merchant')).toBe(4);
  // A refused purchase changes nothing.
  narrator.update(sim, [{ ...buy, action: 'denied' } as SimEvent]);
  expect(narrator.save()).toBeNull();
});

/** The story with answers that take away what they normally give. */
const taking = json
  .replace('{"VAR?":"compliance"},{"VAR?":"n"},"+"', '{"VAR?":"compliance"},{"VAR?":"n"},"-"')
  .replace('{"VAR?":"friction"},{"VAR?":"n"},"+"', '{"VAR?":"friction"},{"VAR?":"n"},"-"');

function answer(story: string) {
  const narrator = createNarrator(story, 23, null);
  narrator.greet(sim, 'supervisor', arrival);
  expect(narrator.conversation()?.choices.length).toBeGreaterThan(0);
  narrator.choose(0);
  return narrator;
}

test('Answer that lowers a meter: the loss reaches the simulation like a gain does', async () => {
  const { Run } = await import('../../../src/sim/world/traits');
  sim.world.set(Run, { compliance: 50, friction: 50 });
  const up = answer(json).consumeFactionDeltas();
  const down = answer(taking).consumeFactionDeltas();
  expect(up.complianceDelta + up.frictionDelta).toBeGreaterThan(0);
  expect(down.complianceDelta + down.frictionDelta).toBe(-(up.complianceDelta + up.frictionDelta));
});

test('Answer not applied yet: it counts as unsettled until the next step ran', () => {
  const narrator = answer(json);
  const open = narrator.unsettledFaction();
  expect(open.complianceDelta + open.frictionDelta).toBeGreaterThan(0);
  // Handed over as a command, but no step has run it.
  expect(narrator.consumeFactionDeltas()).toEqual(open);
  expect(narrator.unsettledFaction()).toEqual(open);
  sim.world.set(Clock, { tick: 1201 });
  expect(narrator.unsettledFaction()).toEqual({ complianceDelta: 0, frictionDelta: 0 });
});

// Spec `narrative-acts`, "Answers raise Compliance or Friction".
test('A defiant answer: the Friction it raises is handed over once, and nothing after it', () => {
  const gains = [0, 1, 2].map((index) => {
    const narrator = createNarrator(json, 23, null);
    narrator.greet(sim, 'supervisor', arrival);
    narrator.choose(index);
    return { narrator, first: narrator.consumeFactionDeltas() };
  });
  const defiant = gains.find((g) => g.first.frictionDelta > 0);
  expect(defiant).toBeDefined();
  expect(defiant?.narrator.consumeFactionDeltas()).toEqual({ complianceDelta: 0, frictionDelta: 0 });
});
