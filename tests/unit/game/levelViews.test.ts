import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFlow } from '../../../src/game/flow';
import { createHeroPosition } from '../../../src/game/game/heroPosition';
import { createLevelViews } from '../../../src/game/game/levelViews';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Sim } from '../../../src/sim/sim';
import { deployPrologueZone0 } from '../../../src/sim/systems/flow';

type Deps = Parameters<typeof createLevelViews>[0];

describe('level change', () => {
  let sim: Sim;
  let log: string[];
  const reported = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('reportError', reported.mockReset()); // every browser has it, Node does not
    vi.stubGlobal('window', { location: { search: '' } });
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
    const ctx = { testMode: false, reducedMotion: false, reduceFlashing: false };
    const play = vi.fn();
    const show = vi.fn(async () => void log.push('screen on'));
    const levels = createLevelViews({
      sim,
      scene,
      rig: { snap: say('camera'), startFlyby: say('fly-by') },
      pipeline: { controls, warm },
      ctx,
      overlay: { play, stop: vi.fn() },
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
        show,
        setProgress: async () => {},
        finish: say('screen off'),
        dispose() {},
      },
      downloads: null,
      persist,
      onFatal,
    } as unknown as Deps);
    return { levels, controls, onFatal, ctx, play, show };
  };

  test('travel: loading screen, work, save, then the new views before the screen goes away', async () => {
    const { levels, controls } = setup();
    expect(levels.built).toBe(false);
    const done = levels.travel('SECTOR I', say('work'));
    expect(levels).toMatchObject({ rebuilding: true, travelling: true });
    expect(controls.fade).toBe(0); // Keep the outgoing image until the cover is opaque.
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
      'fly-by',
    ]);
    expect(levels).toMatchObject({ rebuilding: false, travelling: false, warming: false, built: true });
    expect(controls.fade).toBe(0);
  });

  test('Zone 0 and hub travel play a single matching transition after warmup', async () => {
    const { levels, play } = setup();
    await levels.travel('Outpost');
    expect(play).toHaveBeenLastCalledWith({ durationMs: 650 });
    await levels.travel('Zone 0', () => {
      deployPrologueZone0(sim);
    });
    expect(play).toHaveBeenLastCalledWith({ durationMs: 6000 });
    expect(play).toHaveBeenCalledTimes(2);
    expect(log.filter((x) => x === 'fly-by')).toHaveLength(2);
  });

  test.each(['testMode', 'reducedMotion'] as const)('%s bypasses both effects', async (key) => {
    const { levels, ctx, play } = setup();
    ctx[key] = true;
    await levels.travel('Outpost');
    expect(log).not.toContain('fly-by');
    expect(play).not.toHaveBeenCalled();
  });

  test.each(['testMode', 'reducedMotion', 'reduceFlashing', 'systemMotion', 'testUrl'] as const)(
    '%s bypasses distortion through the whole zone swap',
    async (key) => {
      const { levels, controls, ctx, play, show } = setup();
      if (key === 'systemMotion')
        vi.stubGlobal('window', {
          location: { search: '' },
          matchMedia: (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }),
        });
      else if (key === 'testUrl') vi.stubGlobal('window', { location: { search: '?test=1' } });
      else ctx[key] = true;
      const fades: number[] = [];
      Object.defineProperty(controls, 'fade', {
        get: () => fades.at(-1) ?? 0,
        set: (v: number) => fades.push(v),
      });
      await levels.travel('Zone 0', () => {
        deployPrologueZone0(sim);
      });
      expect(show).toHaveBeenCalledWith('Zone 0', 'GENERATING SECTOR GEOMETRY', key === 'reduceFlashing');
      expect(sim.level.zoneId).toBe('zone0_prologue');
      expect(log).toContain('screen off');
      expect(play).not.toHaveBeenCalled();
      expect(fades.length).toBeGreaterThan(0);
      expect(new Set(fades)).toEqual(new Set([0]));
    },
  );

  test('reduced flashing retains only camera movement', async () => {
    const { levels, ctx, play } = setup();
    ctx.reduceFlashing = true;
    await levels.travel('Outpost');
    expect(log).toContain('fly-by');
    expect(play).not.toHaveBeenCalled();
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
