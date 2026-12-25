import { afterAll, describe, expect, test, vi } from 'vitest';
import { createFlow } from '../../../src/game/flow';
import { createDebugIntent } from '../../../src/game/game/intents/debug';
import { createStoryIntent } from '../../../src/game/game/intents/story';
import type { Narrator } from '../../../src/game/game/modules';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Command } from '../../../src/sim/world/actions';

describe('debug panel', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  afterAll(() => destroySim(sim));
  const setup = () => {
    const commands: Command[] = [];
    const flow = createFlow(false);
    const start = vi.fn();
    const startFlyby = vi.fn();
    const debug = createDebugIntent({
      sim,
      flow,
      rig: { startFlyby },
      command: (cmd) => commands.push(cmd),
      collapse: () => ({ start }),
      statsOverlay: () => ({ toggle: () => true }),
      hero: () => ({ focus: { x: 0, z: 0 }, at: () => ({ x: 19, z: -7 }), pose: () => null }),
    });
    return { commands, flow, start, startFlyby, debug };
  };

  test('the camera fly-by uses the hero position without a simulation command', () => {
    const { debug, flow, commands, startFlyby } = setup();
    flow.send({ type: 'START' });
    debug.act({ type: 'trigger_flyby' });
    expect(startFlyby).toHaveBeenCalledExactlyOnceWith(19, -7);
    expect(commands).toEqual([]);
  });

  test('god mode toggles and tells the simulation', () => {
    const { debug, commands } = setup();
    expect(debug.act({ type: 'toggle_god' })).toBe('God Mode ENABLED');
    expect(debug.act({ type: 'toggle_god' })).toBe('God Mode DISABLED');
    expect(commands).toEqual([
      { type: 'god_mode', on: true },
      { type: 'god_mode', on: false },
    ]);
  });

  test('decay can be forced and given back', () => {
    const { debug } = setup();
    expect(debug.decay).toBeNull();
    expect(debug.act({ type: 'set_decay', value: 0.5 })).toBe('UI Decay forced to 50%');
    expect(debug.decay).toBe(0.5);
    debug.act({ type: 'set_decay', value: null });
    expect(debug.decay).toBeNull();
  });

  test('debug deployment and collapse cannot bypass the character picker', () => {
    const { debug, flow, commands, start } = setup();
    expect(debug.act({ type: 'deploy_scene', scene: 'tenement' })).toBe('Select a character first.');
    debug.act({ type: 'trigger_collapse' });
    expect(flow.state).toBe('title');
    expect(commands).toEqual([]);
    expect(start).not.toHaveBeenCalled();
    flow.send({ type: 'START' });
    debug.act({ type: 'deploy_scene', scene: 'tenement' });
    debug.act({ type: 'trigger_collapse' });
    expect(commands).toEqual([{ type: 'deploy_scene', scene: 'tenement' }]);
    expect(start).toHaveBeenCalledOnce();
  });
});

test('an answer moves the meters only when it means something for them', () => {
  const commands: Command[] = [];
  let deltas = { complianceDelta: 0, frictionDelta: 0 };
  const choose = vi.fn();
  const narrator = { choose, consumeFactionDeltas: () => deltas } as unknown as Narrator;
  const answer = createStoryIntent({ modules: { narrator }, command: (cmd) => commands.push(cmd) });
  answer(2);
  expect(choose).toHaveBeenCalledWith(2);
  expect(commands).toEqual([]);
  deltas = { complianceDelta: 3, frictionDelta: -2 };
  answer(0);
  expect(commands).toEqual([{ type: 'meters', complianceDelta: 3, frictionDelta: -2 }]);
});
