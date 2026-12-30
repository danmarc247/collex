/** What the HUD is told about a chassis trial: every sound has words, and the readout makes room. */
import { expect, test } from 'vitest';
import type { TrialHudState } from '../../../src/game/contracts/provingTrial';
import { provingTrials as text } from '../../../src/game/contracts/strings/provingTrials';
import { createProvingFeed } from '../../../src/game/hudSync/proving';
import { createTrialFeed } from '../../../src/game/hudSync/provingTrial';
import { step } from '../../../src/sim/step';
import { setActiveChassisProfile } from '../../../src/sim/systems';
import { TRIAL_START_RING } from '../../../src/sim/world/provingTrials.data';
import { pilotTrial } from '../fixtures/trialPilot';
import { actions, makeSim, must, placePlayer, playerPos } from '../sim/helpers';

const START = { type: 'proving_trial', action: 'start' } as const;

function begin() {
  const sim = makeSim({ scene: 'hub', seed: 7 });
  setActiveChassisProfile(sim, 'optic_marksman');
  step(sim, actions());
  const feed = createTrialFeed();
  const read = () => feed.read(sim, sim.events, 1 / 60, true);
  return { sim, feed, read };
}

test('the card follows a whole trial and stays still while nothing changes', () => {
  const { sim, read } = begin();
  expect(read()).toMatchObject({ id: 'optic_marksman', phase: 'off', finished: [], room: 1, rooms: 3 });
  expect(read()).toBe(read());
  step(sim, actions({ commands: [START] }));
  expect(must(read()).phase).toBe('waiting');
  const { center } = must(sim.provingBay);
  placePlayer(sim, center.x + TRIAL_START_RING.x, center.z + TRIAL_START_RING.z);
  const seen: TrialHudState[] = [];
  for (let i = 0; i < 14_400 && seen.at(-1)?.phase !== 'done'; i++) {
    step(sim, pilotTrial(sim));
    const now = must(read());
    if (now !== seen.at(-1)) seen.push(now);
    // The words count down exactly while a warning runs.
    const warned = sim.events.some((e) => e.type === 'trial' && e.cue === 'warn');
    if (warned) expect(now.incoming).toBe(3);
  }
  expect(new Set(seen.map((s) => s.phase))).toEqual(new Set(['demo', 'live', 'cleared', 'done']));
  expect(new Set(seen.map((s) => s.room))).toEqual(new Set([1, 2, 3]));
  expect(new Set(seen.map((s) => s.incoming))).toEqual(new Set([0, 1, 2, 3]));
  expect(new Set(seen.map(text.order))).toContain('STAND STILL IN THE RING');
  expect(seen.length).toBeLessThan(400);
  expect(seen.at(-1)?.finished).toEqual(['optic_marksman']);
  for (let i = 0; i < 60 * 5; i++) {
    step(sim, actions());
    read();
  }
  expect(must(read()).phase).toBe('off');
});

test('a hero outside the bay is called back, and leaving is said in words', () => {
  const { sim, read } = begin();
  step(sim, actions({ commands: [START] }));
  const { center, bounds } = must(sim.provingBay);
  placePlayer(sim, center.x + TRIAL_START_RING.x, center.z + TRIAL_START_RING.z);
  step(sim, actions());
  placePlayer(sim, bounds.minX - 1.5, bounds.maxZ - 1);
  step(sim, actions());
  expect(must(read()).phase).toBe('outside');
  for (let i = 0; i < 200 && must(sim.provingBay).trial; i++) step(sim, actions());
  expect(must(read()).phase).toBe('left');
});

test('the readout of the bay gives way to the card, and no other outpost offers a trial', () => {
  const { sim, feed } = begin();
  const { center } = must(sim.provingBay);
  placePlayer(sim, center.x - 2, center.z + 1);
  step(sim, actions());
  const readout = createProvingFeed();
  expect(readout.read(sim, playerPos(sim), true)).not.toBeNull();
  step(sim, actions({ commands: [START] }));
  expect(readout.read(sim, playerPos(sim), true)).toBeNull();
  expect(feed.read(sim, [], 1 / 60, false)).toBeNull();
});
