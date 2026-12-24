import * as fc from 'fast-check';
import { describe, expect, test, vi } from 'vitest';
import { hashString } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import type { SceneId } from '../../../src/sim/world/actions';
import { type Actions, noActions } from '../../../src/sim/world/actions';

type Input = { moveX: number; moveZ: number; attack: boolean; dodge: boolean; aim: number; steps: number };

function play(seed: number, scene: SceneId, inputs: Input[]) {
  const sim = createSim({ seed, scene });
  try {
    const a: Actions = noActions();
    const events: string[] = [];
    for (const inp of inputs) {
      for (let i = 0; i < inp.steps; i++) {
        a.moveX = inp.moveX;
        a.moveZ = inp.moveZ;
        a.attack = inp.attack;
        a.dodge = inp.dodge && i === 0;
        a.aimX = sim.level.start.x + Math.sin(inp.aim) * 5;
        a.aimZ = sim.level.start.z + Math.cos(inp.aim) * 5;
        step(sim, a);
        for (const ev of sim.events) events.push(ev.type);
      }
    }
    return { summary: summarize(sim), events: events.join(',') };
  } finally {
    destroySim(sim);
  }
}

const input = fc.record({
  moveX: fc.constantFrom(-1, 0, 0.5, 1),
  moveZ: fc.constantFrom(-1, 0, 1),
  attack: fc.boolean(),
  dodge: fc.boolean(),
  aim: fc.double({ min: -3, max: 3, noNaN: true }),
  steps: fc.integer({ min: 1, max: 40 }),
});

describe('Simulation budget and determinism', () => {
  test('Determinism', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.constantFrom<SceneId>('tenement', 'stacks', 'foundry'),
        fc.array(input, { minLength: 3, maxLength: 12 }),
        (seed, scene, inputs) => {
          expect(play(seed, scene, inputs)).toEqual(play(seed, scene, inputs));
        },
      ),
      { numRuns: 6 },
    );
  });

  test('Determinism over a long fight in the stacks', () => {
    const inputs: Input[] = Array.from({ length: 30 }, (_, i) => ({
      moveX: [1, 0, -1, 0.5][i % 4] as number,
      moveZ: [0, 1, 0, -1][i % 4] as number,
      attack: i % 3 !== 0,
      dodge: i % 5 === 0,
      aim: i * 0.7,
      steps: 30,
    }));
    const a = play(1234, 'stacks', inputs);
    expect(play(1234, 'stacks', inputs)).toEqual(a);
    expect(a.summary.tick).toBe(900);
  });
});

test('seed 7 hub replays 600 ticks with no ambient random source', () => {
  const replay = () => {
    const sim = createSim({ scene: 'hub', seed: 7 });
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw Error('unseeded random');
    });
    try {
      for (let i = 0; i < 600; i++) step(sim, noActions());
      const snapshot = summarize(sim);
      expect(snapshot.npcs?.length).toBeGreaterThanOrEqual(3);
      return hashString(JSON.stringify(snapshot));
    } finally {
      spy.mockRestore();
      destroySim(sim);
    }
  };
  expect(replay()).toBe(replay());
});
