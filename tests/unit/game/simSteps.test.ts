import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createSimSteps } from '../../../src/game/game/simSteps';
import { createSim, destroySim } from '../../../src/sim/create';
import { applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { type Command, noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Drop, Health, Player, Position, Run } from '../../../src/sim/world/traits';

describe('a step of the simulation', () => {
  let sim: Sim;
  beforeEach(() => {
    sim = createSim({ seed: 7, scene: 'hub' });
  });
  afterEach(() => destroySim(sim));

  let autoPickupScrip = true;
  const setup = (travelling = false, near = { station: false, terminal: false }) => {
    const queue: Command[] = [];
    const log: string[] = [];
    const steps = createSimSteps({
      sim,
      queue,
      autoPickupScrip: () => autoPickupScrip,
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

  test('switching auto-collection applies to existing drops on the next step', () => {
    const { steps } = setup();
    const pos = sim.world.queryFirst(Player)?.get(Position);
    if (!pos) throw new Error('No player');
    const drop = sim.world.spawn(Position({ ...pos }), Drop({ what: 'scrip', amount: 8, age: 50 }));
    const input = noActions();
    autoPickupScrip = false;
    steps.run(input);
    expect(sim.world.has(drop)).toBe(true);
    autoPickupScrip = true;
    steps.run(input);
    expect(sim.world.has(drop)).toBe(false);
  });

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

  test('a death is saved in the step it happens, once', () => {
    const { log, steps } = setup();
    const player = (sim as SimInternal).player;
    player?.set(Health, { hp: 1, max: 100 });
    applyAilmentBuildup(sim, 'burn', 100);
    let deaths = 0;
    for (let i = 0; i < 120; i++) {
      steps.run(noActions());
      deaths += steps.takeEvents().filter((e) => e.type === 'playerDeath').length;
      expect(log).toHaveLength(deaths);
    }
    expect(deaths).toBe(1);
    expect(log).toEqual(['save']);
    expect(sim.world.get(Run)?.deaths).toBe(1);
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
