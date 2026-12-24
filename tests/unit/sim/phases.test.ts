import { expect, test, vi } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import { registerSimPhase } from '../../../src/sim/world/phases';
import { Clock } from '../../../src/sim/world/traits';
import { refSim } from './helpers';

test('live step orders phases by stage, priority and id independently per world', () => {
  const a = refSim();
  const b = refSim();
  const calls: string[] = [];
  const input = noActions();
  for (const [after, order, id] of [
    ['world', 0, 'end'],
    ['combat', 5, 'late'],
    ['movement', 0, 'move'],
    ['combat', 1, 'b'],
    ['combat', 1, 'a'],
    ['commands', 0, 'start'],
  ] as const) {
    registerSimPhase(a, {
      after,
      order,
      id,
      run(sim, actions) {
        expect(sim).toBe(a);
        expect(actions).toBe(input);
        expect(sim.world.get(Clock)?.tick).toBe(1);
        calls.push(id);
      },
    });
  }
  step(b, input);
  expect(calls).toEqual([]);
  step(a, input);
  expect(calls).toEqual(['start', 'move', 'a', 'b', 'late', 'end']);
});

test('mid-step replacement waits for the next tick and stale handles cannot remove it', () => {
  const sim = refSim();
  const run = vi.fn();
  const dispose = vi.fn();
  const phase = { id: 'later', after: 'world' as const, order: 0, run, dispose };
  const old = registerSimPhase(sim, phase);
  expect(() => registerSimPhase(sim, phase)).toThrow(/duplicate/i);
  expect(() => registerSimPhase(sim, { ...phase, id: 'invalid', order: NaN })).toThrow(/order/i);
  const once = registerSimPhase(sim, {
    id: 'replace',
    after: 'commands',
    order: 0,
    run() {
      once.dispose();
      old.dispose();
      registerSimPhase(sim, phase);
    },
  });
  step(sim, noActions());
  expect(run).not.toHaveBeenCalled();
  expect(dispose).toHaveBeenCalledOnce();
  old.dispose();
  step(sim, noActions());
  expect(run).toHaveBeenCalledOnce();
});

test('destroy always releases the world and disposes extensions in reverse order', () => {
  const sim = createSim({ seed: 7, scene: 'reference' });
  const calls: string[] = [];
  const first = {
    id: 'a',
    after: 'commands' as const,
    order: 0,
    run() {},
    dispose() {
      calls.push('a');
    },
  };
  const off = registerSimPhase(sim, first);
  registerSimPhase(sim, {
    ...first,
    id: 'b',
    dispose() {
      calls.push('b');
      throw new Error('test failure');
    },
  });
  const destroy = vi.spyOn(sim.world, 'destroy');
  expect(() => destroySim(sim)).toThrow('test failure');
  expect(destroy).toHaveBeenCalledOnce();
  expect(calls).toEqual(['b', 'a']);
  expect(() => registerSimPhase(sim, first)).toThrow(/destroyed/i);
  off.dispose();
  expect(calls).toEqual(['b', 'a']);
});
