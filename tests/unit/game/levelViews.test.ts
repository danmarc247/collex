import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { residencyTracker } from '../../../src/engine/assets/residency';
import { createFlow } from '../../../src/game/flow';
import { createHeroPosition } from '../../../src/game/game/heroPosition';
import { createLevelViews } from '../../../src/game/game/levelViews';
import { trackEntryAsset } from '../../../src/game/view/entryAssets';
import * as combat from '../../../src/sim/combatWarmup';
import { createSim, destroySim } from '../../../src/sim/create';
import { deployPrologueZone0 } from '../../../src/sim/systems/flow';
import type { Sim } from '../../../src/sim/world/sim';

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
    warm: () => Promise<void> = async () => void log.push('warm'),
    persist: () => Promise<void> = async () => void log.push('save'),
  ) => {
    const scene = new THREE.Scene();
    const onFatal = vi.fn();
    const ctx = { testMode: false, reducedMotion: false, reduceFlashing: false };
    const play = vi.fn();
    const show = vi.fn(async () => void log.push('screen on'));
    const levels = createLevelViews({
      sim,
      scene,
      rig: { snap: say('camera'), startFlyby: say('fly-by') },
      pipeline: { warm },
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
        step: async () => {},
        finish: async () => void log.push('screen off'),
        dispose() {},
      },
      downloads: null,
      persist,
      onFatal,
    } as unknown as Deps);
    return { levels, onFatal, ctx, play, show };
  };

  test('the place prepared before the title is not built again for a start in it', async () => {
    const { levels } = setup();
    await levels.rehearse(() => {});
    expect(levels.built).toBe(false);
    await levels.travel('ZONE 0');
    expect(log.filter((entry) => entry === 'make view')).toHaveLength(1);
    expect(log.filter((entry) => entry === 'warm')).toHaveLength(1);
    expect(log).not.toContain('dispose view');
    await levels.travel('ZONE 0', () => deployPrologueZone0(sim));
    expect(log.filter((entry) => entry === 'make view')).toHaveLength(2);
    expect(log.filter((entry) => entry === 'warm')).toHaveLength(2);
    levels.dispose();
    expect(log.filter((entry) => entry === 'dispose view')).toHaveLength(2);
  });

  test('skips combat preparation in hubs and starts it once on combat zones while view assets are pending', async () => {
    const { levels } = setup();
    const warmed = vi.spyOn(combat, 'isCombatWarmed').mockReturnValue(false);
    const warm = vi.spyOn(combat, 'warmCombat').mockImplementation(() => log.push('combat'));
    try {
      // Hub builds skip combat warmup completely.
      await levels.build([
        async () => {
          log.push('hub-request');
          await new Promise((r) => setTimeout(r, 10));
          log.push('hub-loaded');
          return { update: vi.fn(), dispose: vi.fn() };
        },
      ]);
      expect(warm).not.toHaveBeenCalled();

      // Combat zones run warmCombat once while view assets are pending, never on subsequent builds.
      deployPrologueZone0(sim);
      await levels.build([
        async () => {
          log.push('request');
          await new Promise((r) => setTimeout(r, 10));
          log.push('loaded');
          return { update: vi.fn(), dispose: vi.fn() };
        },
      ]);
      await levels.build();
      expect(log.filter((item) => ['request', 'combat', 'loaded'].includes(item))).toEqual([
        'request',
        'combat',
        'loaded',
        'request',
        'loaded',
      ]);
    } finally {
      warm.mockRestore();
      warmed.mockRestore();
      levels.dispose();
    }
  });

  test('travel: loading screen, work, save, then the new views before the screen goes away', async () => {
    const { levels } = setup();
    expect(levels.built).toBe(false);
    const done = levels.travel('SECTOR I', say('work'));
    expect(levels).toMatchObject({ rebuilding: true, travelling: true });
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
  });

  // Scenario: Start builds the level
  test('a late material holds both compilation and the camera, including a return to a prepared place', async () => {
    const { levels, play } = setup();
    await levels.rehearse(() => {});
    log.length = 0;
    let loaded!: () => void;
    trackEntryAsset(
      new Promise((resolve) => {
        loaded = resolve;
      }),
    );
    const done = levels.travel('Outpost');
    await vi.waitFor(() => expect(log).toContain('update view'));
    expect(log).not.toContain('warm');
    expect(log).not.toContain('screen off');
    expect(play).not.toHaveBeenCalled();
    loaded();
    await done;
    expect(log.filter((entry) => ['warm', 'screen off', 'fly-by'].includes(entry))).toEqual([
      'warm',
      'screen off',
      'fly-by',
    ]);
    levels.dispose();
  });

  test('the loading screen covers every pending compile before the arrival animation', async () => {
    let finish!: () => void;
    const compiling = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const { levels, play } = setup(() => compiling);
    const done = levels.travel('Outpost');
    try {
      await vi.waitFor(() => expect(levels.warming).toBe(true));
      expect(log).toContain('screen on');
      expect(log).toContain('update view');
      expect(log).not.toContain('screen off');
      expect(play).not.toHaveBeenCalled();
    } finally {
      finish();
      await done;
    }
    expect(log).toContain('screen off');
    expect(play).toHaveBeenCalledOnce();
    levels.dispose();
  });

  test('Zone 0 and hub travel play a single matching transition after warmup', async () => {
    const { levels, play } = setup();
    await levels.travel('Outpost');
    expect(play).toHaveBeenLastCalledWith({ durationMs: 2000 });
    await levels.travel('Zone 0', () => {
      deployPrologueZone0(sim);
    });
    expect(play).toHaveBeenLastCalledWith({ durationMs: 5000 });
    expect(play).toHaveBeenCalledTimes(2);
    expect(log.filter((x) => x === 'fly-by')).toHaveLength(2);
  });

  // Scenario: No fly-by in tests
  test.each(['testMode', 'reducedMotion'] as const)('%s bypasses both effects', async (key) => {
    const { levels, ctx, play } = setup();
    ctx[key] = true;
    await levels.travel('Outpost');
    expect(log).toContain('camera');
    expect(log).not.toContain('fly-by');
    expect(play).not.toHaveBeenCalled();
  });

  test.each(['testMode', 'reducedMotion', 'reduceFlashing', 'systemMotion', 'testUrl'] as const)(
    '%s changes the zone without the arrival overlay',
    async (key) => {
      const { levels, ctx, play, show } = setup();
      if (key === 'systemMotion')
        vi.stubGlobal('window', {
          location: { search: '' },
          matchMedia: (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }),
        });
      else if (key === 'testUrl') vi.stubGlobal('window', { location: { search: '?test=1' } });
      else ctx[key] = true;
      await levels.travel('Zone 0', () => {
        deployPrologueZone0(sim);
      });
      expect(show).toHaveBeenCalledWith('Zone 0', key === 'reduceFlashing');
      expect(sim.level.zoneId).toBe('zone0_prologue');
      expect(log).toContain('screen off');
      expect(play).not.toHaveBeenCalled();
    },
  );

  test('reduced flashing retains only camera movement', async () => {
    const { levels, ctx, play } = setup();
    ctx.reduceFlashing = true;
    await levels.travel('Outpost');
    expect(log).toContain('fly-by');
    expect(play).not.toHaveBeenCalled();
  });

  test('the save runs in parallel with view building and completes before the loading screen finishes', async () => {
    const { levels } = setup(undefined, async () => {
      for (let i = 0; i < 5; i++) await null;
      log.push('saved');
    });
    await levels.travel('SECTOR I', say('work'));
    expect(log.indexOf('saved')).toBeGreaterThan(log.indexOf('work'));
    expect(log.indexOf('saved')).toBeLessThan(log.indexOf('screen off'));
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
    const { levels, onFatal } = setup(async () => {
      throw new Error('no shader');
    });
    await levels.travel('SECTOR I');
    expect(onFatal).toHaveBeenCalledWith(new Error('no shader'));
    expect(levels).toMatchObject({ rebuilding: false, travelling: false, warming: false });
    expect(log).toContain('dispose view');
  });

  test('assets of places left behind go after the new place has loaded and before it is drawn', async () => {
    const { levels } = setup();
    const enter = vi.spyOn(residencyTracker, 'enterPlace').mockImplementation(() => void log.push('enter'));
    const evict = vi.spyOn(residencyTracker, 'evictOldPlaces').mockImplementation(() => {
      log.push('release');
      return { evictedCount: 0, freedBytes: 0 };
    });
    try {
      await levels.build();
      expect(enter).toHaveBeenCalledWith('projection_sanctuary');
      const order = ['enter', 'make view', 'release', 'update view', 'warm'];
      expect(log.filter((x) => order.includes(x))).toEqual(order);
    } finally {
      enter.mockRestore();
      evict.mockRestore();
    }
  });

  test('a retained factory survives floor changes and releases once per swap or shutdown', async () => {
    const { levels } = setup();
    const make = () => Object.assign(() => ({ update: vi.fn(), dispose: vi.fn() }), { release: vi.fn() });
    const old = make(),
      next = make();
    await levels.build([old]);
    await levels.build();
    expect(old.release).not.toHaveBeenCalled();
    await levels.build([next]);
    expect(old.release).toHaveBeenCalledTimes(1);
    expect(next.release).not.toHaveBeenCalled();
    levels.dispose();
    levels.dispose();
    expect(next.release).toHaveBeenCalledTimes(1);
  });

  test('shutdown during preparation disposes the late view without mounting it', async () => {
    const { levels } = setup();
    const view = { update: vi.fn(), dispose: vi.fn() };
    let resolve!: () => void;
    const ready = new Promise<void>((r) => {
      resolve = r;
    });
    const aborted = vi.fn();
    const result = levels.build([
      async (_ctx, _sim, signal) => {
        signal?.addEventListener('abort', aborted);
        await ready;
        return view;
      },
    ]);
    levels.dispose();
    expect(aborted).toHaveBeenCalledOnce();
    resolve();
    await result;
    expect(view.dispose).toHaveBeenCalledTimes(1);
    expect(view.update).not.toHaveBeenCalled();
    expect(log).not.toContain('terminal placed');
    expect(log).not.toContain('warm');
  });

  test('a rejected view reports immediately and releases both ready and late siblings', async () => {
    const { levels } = setup();
    const ready = { update: vi.fn(), dispose: vi.fn() };
    const late = { update: vi.fn(), dispose: vi.fn() };
    let finish!: () => void;
    const pending = new Promise<void>((r) => {
      finish = r;
    });
    const result = levels.build([
      () => ready,
      async () => {
        await pending;
        return late;
      },
      () => {
        throw new Error('invalid kit');
      },
    ]);
    try {
      await expect(result).rejects.toThrow('invalid kit');
      expect(ready.dispose).toHaveBeenCalledTimes(1);
      expect(levels.rebuilding).toBe(false);
    } finally {
      finish();
    }
    await vi.waitFor(() => expect(late.dispose).toHaveBeenCalledTimes(1));
    expect(log).not.toContain('terminal placed');
    levels.dispose();
    expect(ready.dispose).toHaveBeenCalledTimes(1);
  }, 1500);

  test('the game stands still until the journey is over, not only until the views are built', async () => {
    const { levels } = setup();
    const seen: boolean[] = [];
    const finish = log.push.bind(log);
    log.push = (...names) => {
      if (names[0] === 'screen off') seen.push(levels.rebuilding);
      return finish(...names);
    };
    await levels.travel('SECTOR I');
    expect(seen).toEqual([true]);
    expect(levels.rebuilding).toBe(false);
  });

  test('a second journey waits for the first and then runs', async () => {
    const { levels } = setup();
    const first = levels.travel('SECTOR I', say('work 1'));
    const second = levels.travel('SECTOR II', say('work 2'));
    await Promise.all([first, second]);
    const order = ['work 1', 'warm', 'screen off', 'work 2'];
    expect(log.filter((x) => order.includes(x))).toEqual([...order, 'warm', 'screen off']);
    expect(log.filter((x) => x === 'make view')).toHaveLength(2);
    expect(log.filter((x) => x === 'dispose view')).toHaveLength(1);
    expect(levels).toMatchObject({ rebuilding: false, travelling: false });
  });

  test('a build during a build replaces it and leaves no view behind', async () => {
    const { levels } = setup();
    const view = { update: vi.fn(), dispose: vi.fn() };
    let resolve!: () => void;
    const ready = new Promise<void>((r) => {
      resolve = r;
    });
    let made = 0;
    const first = levels.build([
      async () => {
        made++;
        await ready;
        return view;
      },
    ]);
    const second = levels.build();
    expect(levels.rebuilding).toBe(true);
    resolve();
    await Promise.all([first, second]);
    expect(made).toBe(2);
    expect(view.dispose).toHaveBeenCalledTimes(1);
    levels.dispose();
    expect(view.dispose).toHaveBeenCalledTimes(2);
    expect(levels.rebuilding).toBe(false);
  });

  test('nothing travels after dispose', async () => {
    const { levels } = setup();
    levels.dispose();
    await levels.travel('SECTOR I', say('work'));
    expect(log).toEqual([]);
  });
});
