import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createFilePrefetcher } from '../../../src/engine/assets/filePrefetch';
import { evictInactiveSectorAssets, loadPropModel } from '../../../src/engine/assets/loader';
import { AudioGraph, warmAudioGraphsForContext } from '../../../src/engine/audio/audioGraph';
import { buildSoundscapeGraph, disposeGraph } from '../../../src/engine/audio/hubSoundscape/graph';
import { blendCharacter, zoneWeights } from '../../../src/engine/audio/layers';
import { createFlow } from '../../../src/game/flow';
import { createHeroPosition } from '../../../src/game/game/heroPosition';
import { createLevelViews } from '../../../src/game/game/levelViews';
import * as bossModels from '../../../src/game/view/actors/bossModels';
import { createBossWarmup } from '../../../src/game/view/actors/bossWarmup';
import * as combat from '../../../src/sim/combatWarmup';
import { createSim, destroySim } from '../../../src/sim/create';
import {
  buildLevel,
  buildPrologueCorridorLevel,
  LevelSchema,
  matchesLevelSchema,
  validateLevel,
} from '../../../src/sim/level';
import { deployPrologueZone0 } from '../../../src/sim/systems/flow';

afterEach(() => {
  evictInactiveSectorAssets('core');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('fast LevelSchema and zero-clone validation parity', () => {
  test('matchesLevelSchema and LevelSchema.safeParse agree on valid and malformed levels', () => {
    const valid = [
      buildLevel('hub', 7, 0),
      buildLevel('reference', 7, 0),
      buildPrologueCorridorLevel(1),
      buildLevel('tenement', 7, 0),
    ];
    for (const lvl of valid) {
      expect(LevelSchema.safeParse(lvl).success).toBe(true);
      expect(matchesLevelSchema(lvl)).toBe(true);
      expect(validateLevel(lvl).ok).toBe(true);
    }

    const base = valid[1];
    if (!base) throw new Error('expected reference level');
    const badTilesHigh = [...base.tiles];
    badTilesHigh[0] = 3;
    const badTilesFloat = [...base.tiles];
    badTilesFloat[0] = 1.5;
    const badSurface = [...base.surface];
    badSurface[0] = 7;

    const malformed: unknown[] = [
      null,
      { ...base, v: 99 },
      { ...base, w: 321 },
      { ...base, tiles: badTilesHigh },
      { ...base, tiles: badTilesFloat },
      { ...base, tiles: 'not-an-array' },
      { ...base, surface: badSurface },
      { ...base, lights: [{ ...base.lights[0], color: 0x1_000_000 }] },
      {
        ...base,
        props: [{ kind: 'crate', x: 5, z: 5, rot: 0, yaw: Math.PI / 8, solid: true, breakable: true }],
      },
      { ...base, spawns: [{ kind: 'standin', x: 5, z: 5, pack: 0, room: 0, elite: false, support: 'bad' }] },
      { ...base, point: { kind: 'invalid', x: 5, z: 5, room: 0, prop: 0, pack: 0 } },
    ];
    for (const sample of malformed) {
      expect(LevelSchema.safeParse(sample).success).toBe(false);
      expect(matchesLevelSchema(sample)).toBe(false);
      expect(validateLevel(sample as never).ok).toBe(false);
    }
  });
});

describe('bossWarmup skips Prologue and hubs', () => {
  test('skips boss GLB loading on zone0_prologue and hub, loads on combat sectors', async () => {
    const loadSpy = vi.spyOn(bossModels, 'loadBossModel').mockResolvedValue(null);
    const group = new THREE.Group();
    const warmup = createBossWarmup(group, () => true);

    const hubSim = createSim({ scene: 'hub', seed: 7 });
    const prologueSim = createSim({ scene: 'hub', seed: 7 });
    deployPrologueZone0(prologueSim);
    const sectorSim = createSim({ scene: 'tenement', seed: 7, skipPrologue: true });
    try {
      await warmup.prepare(hubSim);
      await warmup.prepare(prologueSim);
      expect(loadSpy).not.toHaveBeenCalled();

      await warmup.prepare(sectorSim);
      expect(loadSpy).toHaveBeenCalledTimes(1);
    } finally {
      warmup.dispose();
      destroySim(hubSim);
      destroySim(prologueSim);
      destroySim(sectorSim);
    }
  });
});

describe('FilePrefetcher concurrency and abort', () => {
  test('runs up to 4 concurrent low-priority fetches and aborts all in-flight requests on dispose', async () => {
    const requests: {
      url: string;
      init: RequestInit;
      resolve: () => void;
    }[] = [];
    const fetchFile = vi.fn((url: string, init: RequestInit) => {
      return new Promise<Response>((resolve) => {
        requests.push({
          url,
          init,
          resolve: () => resolve(new Response('ok', { status: 200 })),
        });
      });
    });

    const prefetcher = createFilePrefetcher({
      base: '/assets/',
      enabled: true,
      concurrency: 4,
      fetchFile,
    });
    prefetcher.want(['a.glb', 'b.glb', 'c.glb', 'd.glb', 'e.glb', 'f.glb']);

    expect(requests.map((r) => r.url)).toEqual([
      '/assets/a.glb',
      '/assets/b.glb',
      '/assets/c.glb',
      '/assets/d.glb',
    ]);
    for (const req of requests) {
      expect(req.init.priority).toBe('low');
      expect(req.init.signal?.aborted).toBe(false);
    }

    // Finishing one slot opens the 5th queued download.
    requests[0]?.resolve();
    await vi.waitFor(() => expect(requests).toHaveLength(5));
    expect(requests[4]?.url).toBe('/assets/e.glb');

    // Disposing aborts all remaining in-flight signals and drops queued 'f.glb'.
    const activeSignals = requests.slice(1).map((r) => r.init.signal);
    prefetcher.dispose();
    for (const signal of activeSignals) expect(signal?.aborted).toBe(true);
    requests[1]?.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(requests).toHaveLength(5);
  });
});

describe('loadPropModel disposes original GLTF scene resources', () => {
  test('disposes source geometries, materials, and unretained textures immediately', async () => {
    const geoA = new THREE.BoxGeometry(1, 1, 1);
    const geoB = new THREE.BoxGeometry(1, 1, 1);
    const keptMap = new THREE.Texture();
    const extraAoMap = new THREE.Texture();
    const otherMap = new THREE.Texture();
    const matA = new THREE.MeshStandardMaterial({ map: keptMap, aoMap: extraAoMap });
    const matB = new THREE.MeshStandardMaterial({ map: otherMap });
    const scene = new THREE.Group();
    scene.add(new THREE.Mesh(geoA, matA), new THREE.Mesh(geoB, matB));

    const geoADispose = vi.spyOn(geoA, 'dispose');
    const geoBDispose = vi.spyOn(geoB, 'dispose');
    const matADispose = vi.spyOn(matA, 'dispose');
    const matBDispose = vi.spyOn(matB, 'dispose');
    const keptDispose = vi.spyOn(keptMap, 'dispose');
    const aoDispose = vi.spyOn(extraAoMap, 'dispose');
    const otherDispose = vi.spyOn(otherMap, 'dispose');

    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue({
      scene,
      scenes: [scene],
      animations: [],
      cameras: [],
      asset: {},
      parser: {} as GLTF['parser'],
      userData: {},
    });

    const tpl = await loadPropModel('leak_check_prop', 1.0, 'sector-1');
    expect(tpl).not.toBeNull();
    expect(geoADispose).toHaveBeenCalledTimes(1);
    expect(geoBDispose).toHaveBeenCalledTimes(1);
    expect(matADispose).toHaveBeenCalledTimes(1);
    expect(matBDispose).toHaveBeenCalledTimes(1);
    expect(aoDispose).toHaveBeenCalledTimes(1);
    expect(otherDispose).toHaveBeenCalledTimes(1);
    expect(keptDispose).not.toHaveBeenCalled();

    evictInactiveSectorAssets('core');
    expect(keptDispose).toHaveBeenCalledTimes(1);
  });
});

describe('deferred AudioGraph synthesis and cached hubSoundscape buffers', () => {
  function installWebAudioStubs() {
    class MockParam {
      value = 0;
      setValueAtTime(v: number) {
        this.value = v;
      }
      setTargetAtTime(v: number) {
        this.value = v;
      }
    }
    class MockNode {
      connect(dst?: unknown) {
        return dst ?? this;
      }
      disconnect() {}
    }
    class MockGain extends MockNode {
      gain = new MockParam();
    }
    class MockDelay extends MockNode {
      delayTime = new MockParam();
    }
    class MockBiquad extends MockNode {
      frequency = new MockParam();
      Q = new MockParam();
      gain = new MockParam();
    }
    class MockOsc extends MockNode {
      frequency = new MockParam();
      start() {}
      stop() {}
    }
    class MockBufSrc extends MockNode {
      buffer: unknown = null;
      constructor(_ctx: unknown, opts?: { buffer?: unknown }) {
        super();
        this.buffer = opts?.buffer ?? null;
      }
      start() {}
      stop() {}
    }
    class MockConvolver extends MockNode {
      buffer: unknown = null;
      constructor(_ctx: unknown, opts?: { buffer?: unknown }) {
        super();
        this.buffer = opts?.buffer ?? null;
      }
    }
    class MockPanner extends MockNode {
      pan = new MockParam();
    }

    vi.stubGlobal('GainNode', MockGain);
    vi.stubGlobal('DelayNode', MockDelay);
    vi.stubGlobal('BiquadFilterNode', MockBiquad);
    vi.stubGlobal('OscillatorNode', MockOsc);
    vi.stubGlobal('AudioBufferSourceNode', MockBufSrc);
    vi.stubGlobal('ConvolverNode', MockConvolver);
    vi.stubGlobal('StereoPannerNode', MockPanner);
    vi.stubGlobal('WaveShaperNode', MockNode);
    vi.stubGlobal('ChannelMergerNode', MockNode);
    vi.stubGlobal('DynamicsCompressorNode', MockNode);

    const createBuffer = vi.fn((channels: number, length: number, sampleRate: number) => {
      const chData = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (c: number) => chData[c] ?? new Float32Array(length),
      };
    });
    const listeners = new Map<string, Set<() => void>>();
    const ctx = {
      state: 'suspended',
      sampleRate: 48000,
      currentTime: 0,
      destination: new MockNode(),
      createBuffer,
      addEventListener: (type: string, fn: () => void) => {
        let s = listeners.get(type);
        if (!s) {
          s = new Set();
          listeners.set(type, s);
        }
        s.add(fn);
      },
      removeEventListener: (type: string, fn: () => void) => {
        listeners.get(type)?.delete(fn);
      },
    } as unknown as AudioContext;

    return { ctx, createBuffer };
  }

  test('AudioGraph defers IR and noise buffer synthesis while realtime context is suspended', () => {
    const { ctx, createBuffer } = installWebAudioStubs();
    const char = blendCharacter(
      zoneWeights({ zones: {}, combat: 0, compliance: 0, friction: 0, menu: false }),
    );
    const graph = new AudioGraph(ctx, { connectFrom() {}, connectTo() {}, dispose() {} }, char);
    expect(graph.synthesized).toBe(false);
    expect(createBuffer).not.toHaveBeenCalled();

    warmAudioGraphsForContext(ctx);
    expect(graph.synthesized).toBe(true);
    // 2 reverb IRs + 5 noise colors = 7 buffers created once.
    expect(createBuffer).toHaveBeenCalledTimes(7);
    expect(graph.noise.get('pink')).toBeDefined();

    // Idempotent second call creates no extra buffers.
    warmAudioGraphsForContext(ctx);
    expect(createBuffer).toHaveBeenCalledTimes(7);
    graph.dispose();
  });

  test('hubSoundscape caches hall IR and loop noise buffers per AudioContext across re-entry', () => {
    const { ctx, createBuffer } = installWebAudioStubs();
    const first = buildSoundscapeGraph(ctx, 0x0404, 1, 1);
    expect(createBuffer).toHaveBeenCalledTimes(2);
    disposeGraph(first);

    // Re-entering Outpost-04 reuses both cached buffers with zero synthesis.
    const second = buildSoundscapeGraph(ctx, 0x0404, 1, 1);
    expect(createBuffer).toHaveBeenCalledTimes(2);
    disposeGraph(second);
  });
});

describe('levelViews parallel persist, no re-entrancy, and lean combat warmup', () => {
  test('runs persist in parallel with build(), awaits it before finish(), and skips setProgress(92)', async () => {
    vi.stubGlobal('reportError', vi.fn());
    vi.stubGlobal('window', { location: { search: '' } });
    const sim = createSim({ seed: 7, scene: 'hub' });
    const log: string[] = [];
    let finishPersist!: () => void;
    const persistPromise = new Promise<void>((resolve) => {
      finishPersist = () => {
        log.push('persist-done');
        resolve();
      };
    });
    const progressCalls: number[] = [];

    const levels = createLevelViews({
      sim,
      scene: new THREE.Scene(),
      rig: { snap() {}, startFlyby() {} },
      pipeline: {
        warm: async () => {
          log.push('warm');
        },
      },
      ctx: { testMode: false, reducedMotion: false, reduceFlashing: false },
      overlay: { play: vi.fn(), stop: vi.fn() },
      modules: {
        audio: { setScene() {} },
        narrator: null,
        views: [
          async () => {
            log.push('make-view');
            return { update() {}, dispose() {} };
          },
        ],
      },
      flow: createFlow(true),
      hero: createHeroPosition(sim),
      tension: { levelChanged() {} },
      terminal: { remove() {}, place() {} },
      hudSync: { reset() {} },
      loadingScreen: {
        show: async () => {
          log.push('show');
        },
        setProgress: async (pct: number) => {
          progressCalls.push(pct);
        },
        finish: () => {
          log.push('finish');
        },
        dispose() {},
      },
      downloads: null,
      persist: () => {
        log.push('persist-start');
        return persistPromise;
      },
      onFatal: vi.fn(),
    } as never);

    try {
      const done = levels.travel('SECTOR I', () => {
        log.push('work');
      });
      await vi.waitFor(() => expect(log).toContain('warm'));
      // View building & warmup ran while persist was still in-flight, and finish() waits on persist!
      expect(log).toContain('persist-start');
      expect(log.indexOf('make-view')).toBeGreaterThan(log.indexOf('persist-start'));
      expect(log).not.toContain('finish');

      finishPersist();
      await done;

      expect(log.indexOf('persist-done')).toBeLessThan(log.indexOf('finish'));
      expect(progressCalls).toEqual([52]);
    } finally {
      levels.dispose();
      destroySim(sim);
    }
  });

  test('serializes external build() calls behind an active travel() journey', async () => {
    vi.stubGlobal('reportError', vi.fn());
    vi.stubGlobal('window', { location: { search: '' } });
    const sim = createSim({ seed: 7, scene: 'hub' });
    const log: string[] = [];
    let releaseShow!: () => void;
    const showGate = new Promise<void>((resolve) => {
      releaseShow = resolve;
    });

    const levels = createLevelViews({
      sim,
      scene: new THREE.Scene(),
      rig: { snap() {}, startFlyby() {} },
      pipeline: { warm: async () => {} },
      ctx: { testMode: true, reducedMotion: false, reduceFlashing: false },
      overlay: null,
      modules: {
        audio: null,
        narrator: null,
        views: [
          () => {
            log.push('make-view');
            return { update() {}, dispose: () => void log.push('dispose-view') };
          },
        ],
      },
      flow: createFlow(true),
      hero: createHeroPosition(sim),
      tension: { levelChanged() {} },
      terminal: { remove() {}, place() {} },
      hudSync: { reset() {} },
      loadingScreen: {
        show: async () => {
          log.push('show-start');
          await showGate;
          log.push('show-end');
        },
        setProgress: async () => {},
        finish: () => {
          log.push('finish');
        },
        dispose() {},
      },
      downloads: null,
      persist: async () => {},
      onFatal: vi.fn(),
    } as never);

    try {
      const journey = levels.travel('SECTOR I', () => void log.push('work'));
      await vi.waitFor(() => expect(log).toContain('show-start'));

      // External build() must wait until travel() finishes instead of racing work() or cancelling it.
      const externalBuild = levels.build();
      await Promise.resolve();
      await Promise.resolve();
      expect(log).toEqual(['show-start']);

      releaseShow();
      await Promise.all([journey, externalBuild]);

      expect(log).toEqual([
        'show-start',
        'show-end',
        'work',
        'make-view',
        'finish',
        'dispose-view',
        'make-view',
      ]);
    } finally {
      levels.dispose();
      destroySim(sim);
    }
  });

  test('skips warmCombat on hub and yields before warming combat on combat zones', async () => {
    vi.stubGlobal('reportError', vi.fn());
    vi.stubGlobal('window', { location: { search: '' } });
    const sim = createSim({ seed: 7, scene: 'hub' });
    const warmSpy = vi.spyOn(combat, 'warmCombat').mockReturnValue(25);
    const log: string[] = [];

    const levels = createLevelViews({
      sim,
      scene: new THREE.Scene(),
      rig: { snap() {}, startFlyby() {} },
      pipeline: { warm: async () => {} },
      ctx: { testMode: true, reducedMotion: false, reduceFlashing: false },
      overlay: null,
      modules: {
        audio: null,
        narrator: null,
        views: [
          async () => {
            log.push('fetch-dispatched');
            await new Promise((r) => setTimeout(r, 15));
            log.push('fetch-done');
            return { update() {}, dispose() {} };
          },
        ],
      },
      flow: createFlow(true),
      hero: createHeroPosition(sim),
      tension: { levelChanged() {} },
      terminal: { remove() {}, place() {} },
      hudSync: { reset() {} },
      loadingScreen: { show: async () => {}, setProgress: async () => {}, finish() {}, dispose() {} },
      downloads: null,
      persist: async () => {},
      onFatal: vi.fn(),
    } as never);

    try {
      await levels.build();
      expect(warmSpy).not.toHaveBeenCalled();

      deployPrologueZone0(sim);
      log.length = 0;
      warmSpy.mockImplementation(() => {
        log.push('combat-warmed');
        return 25;
      });
      await levels.build();
      expect(warmSpy).toHaveBeenCalledTimes(1);
      expect(log).toEqual(['fetch-dispatched', 'combat-warmed', 'fetch-done']);
    } finally {
      levels.dispose();
      destroySim(sim);
    }
  });
});
