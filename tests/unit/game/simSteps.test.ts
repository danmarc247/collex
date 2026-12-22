import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createSimSteps } from '../../../src/game/game/simSteps';
import { type Command, noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Sim } from '../../../src/sim/sim';

describe('a step of the simulation', () => {
  let sim: Sim;
  beforeEach(() => {
    sim = createSim({ seed: 7, scene: 'hub' });
  });
  afterEach(() => destroySim(sim));

  const setup = (travelling = false, near = { station: false, terminal: false }) => {
    const queue: Command[] = [];
    const log: string[] = [];
    const steps = createSimSteps({
      sim,
      queue,
      terminal: { tryActivate: () => near.terminal },
      hubAccess: {
        openNearStation: () => near.station,
        levelChanged: (scene) => log.push(`left for ${scene}`),
      },
      levels: { travelling, travel: async (label) => void log.push(`travel ${label}`) },
      modules: { narrator: null },
      persist: () => log.push('save'),
    });
    return { queue, log, steps };
  };

  test('a new level is saved, closes the panels and builds its views; a running travel builds them itself', () => {
    const { queue, log, steps } = setup();
    queue.push({ type: 'deploy_scene', scene: 'tenement' });
    steps.run(noActions());
    expect(queue).toEqual([]);
    expect(log.slice(0, 2)).toEqual(['save', 'left for tenement']);
    expect(log[2]).toMatch(/^travel /);
    const other = setup(true);
    other.queue.push({ type: 'deploy_scene', scene: 'tenement' });
    other.steps.run(noActions());
    expect(other.log).toEqual(['save', 'left for tenement']);
  });

  test('events of several steps are handed over together, once', () => {
    const { queue, steps } = setup();
    queue.push({ type: 'deploy_scene', scene: 'tenement' });
    steps.run(noActions());
    steps.run(noActions());
    expect(steps.takeEvents().filter((e) => e.type === 'level')).toHaveLength(1);
    expect(steps.takeEvents()).toEqual([]);
  });

  test('the terminal takes the key press; dodge and interact count once', () => {
    const tryActivate = vi.fn(() => true);
    const { steps } = setup(false, {
      station: false,
      get terminal() {
        return tryActivate();
      },
    });
    const a = { ...noActions(), interact: true, dodge: true };
    steps.run(a);
    steps.run(a);
    expect(a).toMatchObject({ interact: false, dodge: false });
    expect(tryActivate).toHaveBeenCalledTimes(1);
  });
});
