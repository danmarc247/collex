import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import type { Actions } from '../../src/sim/actions';
import { NO_ACTIONS } from '../../src/sim/actions';
import { createSim, STEP, step, summarize } from '../../src/sim/step';

function run(seed: number, inputs: Actions[]) {
  const world = createSim({ seed });
  for (const a of inputs) step(world, a, STEP);
  const out = summarize(world);
  world.destroy();
  return out;
}

test('a fresh world starts at tick 0 with the cube at rest', () => {
  expect(run(7, [])).toEqual({ seed: 7, tick: 0, entities: 1, cube: { x: 0, y: 0.5, z: 0, yaw: 0 } });
});

test('one step advances the tick by exactly one', () => {
  expect(run(7, [NO_ACTIONS]).tick).toBe(1);
});

test('move actions push the cube and the arena clamps it', () => {
  const right = run(
    1,
    Array.from({ length: 60 }, () => ({ moveX: 1, moveZ: 0 })),
  );
  expect(right.cube?.x).toBeCloseTo(2, 5);
  const far = run(
    1,
    Array.from({ length: 600 }, () => ({ moveX: 1, moveZ: -1 })),
  );
  expect(far.cube).toMatchObject({ x: 4, z: -4 });
});

test('the simulation is deterministic per seed and action list', () => {
  const action = fc.record({
    moveX: fc.double({ min: -2, max: 2, noNaN: true }),
    moveZ: fc.constantFrom(-1, 0, 1),
  });
  fc.assert(
    fc.property(fc.integer(), fc.array(action, { maxLength: 120 }), (seed, inputs) => {
      expect(run(seed, inputs)).toEqual(run(seed, inputs));
    }),
    { numRuns: 100 },
  );
});
