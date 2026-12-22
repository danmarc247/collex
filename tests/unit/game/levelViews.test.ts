import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFlow } from '../../../src/game/flow';
import { createHeroPosition } from '../../../src/game/game/heroPosition';
import { createLevelViews } from '../../../src/game/game/levelViews';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Sim } from '../../../src/sim/sim';

type Deps = Parameters<typeof createLevelViews>[0];

describe('level change', () => {
  let sim: Sim;
  let log: string[];
  const reported = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('reportError', reported.mockReset()); // every browser has it, Node does not
    sim = createSim({ seed: 7, scene: 'hub' });
    log = [];
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    destroySim(sim);
  });
  const say = (name: string) => () => void log.push(name);

  const setup = (
    warm = async () => void log.push('warm'),
    persist: () => Promise<void> = async () => void log.push('save'),
  ) => {
    const scene = new THREE.Scene();
    const controls = { fade: 0 };
    const onFatal = vi.fn();
    const levels = createLevelViews({
      sim,
      scene,
      rig: { snap: say('camera'), startFlyby: say('fly-by') },
      pipeline: { controls, warm },
      ctx: { testMode: false },
      modules: {
        audio: { setScene: say('sound') },
        narrator: null,
        views: [
          () => {
            log.push('make view');
            return { update: say('update view'), dispose: say('dispose view') };
          },
        ],
      },
      flow: createFlow(true),
      hero: createHeroPosition(sim),
      tension: { levelChanged: say('tension') },
      terminal: { remove: say('terminal away'), place: say('terminal placed') },
      hudSync: { reset: say('HUD reset') },
      loadingScreen: {
        show: async () => void log.push('screen on'),
        setProgress: async () => {},
        finish: say('screen off'),
        dispose() {},
      },
      downloads: null,
      persist,
      onFatal,
    } as unknown as Deps);
    return { levels, controls, onFatal };
  };

  test('travel: loading screen, work, save, then the new views before the screen goes away', async () => {
    const { levels, controls } = setup();
    expect(levels.built).toBe(false);
    const done = levels.travel('SECTOR I', say('work'));
    expect(levels).toMatchObject({ rebuilding: true, travelling: true });
    expect(controls.fade).toBe(1);
    await done;
    const build = ['make view', 'terminal placed', 'sound', 'camera', 'update view', 'warm'];
    expect(log).toEqual([
      'screen on',
      'work',
      'save',
      'tension',
      'terminal away',
      'HUD reset',
      ...build,
      'screen off',
    ]);
    expect(levels).toMatchObject({ rebuilding: false, travelling: false, warming: false, built: true });
    expect(controls.fade).toBe(0);
  });

  test('the save is finished before the level is built, because building blocks the page', async () => {
    const { levels } = setup(undefined, async () => {
      for (let i = 0; i < 5; i++) await null;
      log.push('saved');
    });
    await levels.travel('SECTOR I', say('work'));
    expect(log.indexOf('saved')).toBeGreaterThan(log.indexOf('work'));
    expect(log.indexOf('saved')).toBeLessThan(log.indexOf('make view'));
  });

  test('a failed save is reported and the player still travels', async () => {
    const { levels, onFatal } = setup(undefined, () => Promise.reject(new Error('disk full')));
    await levels.travel('SECTOR I', say('work'));
    expect(reported).toHaveBeenCalledWith(new Error('disk full'));
    expect(onFatal).not.toHaveBeenCalled();
    expect(levels.built).toBe(true);
  });

  test('without work nothing is saved, and the old views go before new ones are made', async () => {
    const { levels } = setup();
    await levels.build();
    log.length = 0;
    await levels.travel('SECTOR I');
    expect(log).not.toContain('save');
    expect(log.indexOf('dispose view')).toBeLessThan(log.indexOf('make view'));
  });

  test('a level that cannot be built ends the game with a reason, not with a black screen', async () => {
    const { levels, controls, onFatal } = setup(async () => {
      throw new Error('no shader');
    });
    await levels.travel('SECTOR I');
    expect(onFatal).toHaveBeenCalledWith(new Error('no shader'));
    expect(levels).toMatchObject({ rebuilding: false, travelling: false, warming: false });
    expect(controls.fade).toBe(0);
  });

  test('nothing travels after dispose', async () => {
    const { levels } = setup();
    levels.dispose();
    await levels.travel('SECTOR I', say('work'));
    expect(log).toEqual([]);
  });
});
