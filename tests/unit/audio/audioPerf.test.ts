import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AudioEngine, AudioMix, ListenerState } from '../../../src/engine/audio/api';
import {
  AudioGraph,
  prepareAudioGraphsForContext,
  warmAudioGraphsForContext,
} from '../../../src/engine/audio/audioGraph';
import { AudioEngineCore } from '../../../src/engine/audio/engine';
import { createHubSoundscape } from '../../../src/engine/audio/hubSoundscape/controller';
import {
  applyDuckGain,
  applyEmitterStates,
  buildSoundscapeGraph,
  disposeGraph,
} from '../../../src/engine/audio/hubSoundscape/graph';
import { HUB_DUCK_GAIN } from '../../../src/engine/audio/hubSoundscape/loudness.data';
import { HUB_ACOUSTIC_ZONES, HUB_ZONE_IDS } from '../../../src/engine/audio/hubSoundscape/zones.data';
import {
  computeHubEmitterGains,
  computeHubZoneWeights,
  computeHubZoneWeightsInto,
  createHubZoneWeights,
  scaleHubEmitterGainsInto,
} from '../../../src/engine/audio/hubSoundscape/zoneWeights';
import { attachHubSoundscape } from '../../../src/engine/audio/index';
import { blendCharacter, zoneWeights } from '../../../src/engine/audio/layers';
import { SECTOR2_SOUNDS } from '../../../src/engine/audio/sector2SoundSets';
import { SECTOR3_SOUNDS } from '../../../src/engine/audio/sector3SoundSets';
import { SECTOR4_SOUNDS } from '../../../src/engine/audio/sector4SoundSets';
import { SECTOR5_SOUNDS } from '../../../src/engine/audio/sector5SoundSets';
import { FINALE_SILENCE_SOUNDS } from '../../../src/engine/audio/sounds/finaleSilence';

interface ParamCounters {
  setTarget: number;
  setValue: number;
}

function installInstrumentedWebAudio(state: AudioContextState = 'running') {
  const counters: ParamCounters = { setTarget: 0, setValue: 0 };

  class MockParam {
    value: number;
    constructor(v = 0) {
      this.value = v;
    }
    setValueAtTime(v: number): this {
      this.value = v;
      counters.setValue++;
      return this;
    }
    setTargetAtTime(v: number): this {
      this.value = v;
      counters.setTarget++;
      return this;
    }
    linearRampToValueAtTime(v: number): this {
      this.value = v;
      return this;
    }
    exponentialRampToValueAtTime(v: number): this {
      this.value = v;
      return this;
    }
  }

  class MockNode {
    connect(dst?: unknown) {
      return dst ?? this;
    }
    disconnect() {}
  }

  class MockGain extends MockNode {
    gain: MockParam;
    constructor(_ctx: unknown, opts?: { gain?: number }) {
      super();
      this.gain = new MockParam(opts?.gain ?? 1);
    }
  }

  class MockDelay extends MockNode {
    delayTime: MockParam;
    constructor(_ctx: unknown, opts?: { delayTime?: number }) {
      super();
      this.delayTime = new MockParam(opts?.delayTime ?? 0);
    }
  }

  class MockBiquad extends MockNode {
    frequency: MockParam;
    Q: MockParam;
    gain: MockParam;
    constructor(_ctx: unknown, opts?: { frequency?: number; Q?: number; gain?: number }) {
      super();
      this.frequency = new MockParam(opts?.frequency ?? 350);
      this.Q = new MockParam(opts?.Q ?? 1);
      this.gain = new MockParam(opts?.gain ?? 0);
    }
  }

  class MockOsc extends MockNode {
    frequency: MockParam;
    detune: MockParam;
    constructor(_ctx: unknown, opts?: { frequency?: number; detune?: number }) {
      super();
      this.frequency = new MockParam(opts?.frequency ?? 440);
      this.detune = new MockParam(opts?.detune ?? 0);
    }
    start() {}
    stop() {}
  }

  class MockBufSrc extends MockNode {
    buffer: { duration: number } | null;
    playbackRate: MockParam;
    onended: (() => void) | null = null;
    constructor(_ctx: unknown, opts?: { buffer?: { duration: number } | null; playbackRate?: number }) {
      super();
      this.buffer = opts?.buffer ?? null;
      this.playbackRate = new MockParam(opts?.playbackRate ?? 1);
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
    pan: MockParam;
    constructor(_ctx: unknown, opts?: { pan?: number }) {
      super();
      this.pan = new MockParam(opts?.pan ?? 0);
    }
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
    state,
    sampleRate: 48000,
    currentTime: 0,
    destination: new MockNode(),
    createBuffer,
    suspend: vi.fn(async () => {}),
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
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
  };

  return {
    ctx: ctx as unknown as AudioContext,
    rawCtx: ctx,
    counters,
    createBuffer,
  };
}

describe('audio performance optimizations', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test('HubSoundscapeGraph skips setTargetAtTime calls on unchanged stationary inputs', () => {
    const { ctx, counters } = installInstrumentedWebAudio('running');
    const graph = buildSoundscapeGraph(ctx, 0x0404, 1, 1);
    const weights = computeHubZoneWeights(23.5, 17.5);

    counters.setTarget = 0;
    counters.setValue = 0;

    // Initial settle schedules duck + 5 emitter gains + 5 emitter pans = 11 setTargetAtTime calls.
    applyDuckGain(graph, 1, false);
    applyEmitterStates(graph, weights, false, 23.5, 17.5, 0);
    expect(counters.setTarget).toBe(11);

    // Motionless frames (and sub-epsilon jitter) schedule ZERO WebAudio automation events.
    counters.setTarget = 0;
    counters.setValue = 0;
    for (let i = 0; i < 30; i++) {
      applyDuckGain(graph, 1 - 1e-6, false);
      applyEmitterStates(graph, weights, false, 23.5, 17.5, 0);
    }
    expect(counters.setTarget).toBe(0);
    expect(counters.setValue).toBe(0);

    // Moving to a different zone schedules updates only for changed params.
    const movedWeights = computeHubZoneWeights(44.5, 17.5);
    applyEmitterStates(graph, movedWeights, false, 44.5, 17.5, 0.5);
    expect(counters.setTarget).toBeGreaterThan(0);

    // Settling again at the new position schedules zero calls.
    counters.setTarget = 0;
    applyEmitterStates(graph, movedWeights, false, 44.5, 17.5, 0.5);
    expect(counters.setTarget).toBe(0);

    disposeGraph(graph);
  });

  test('computeHubZoneWeightsInto + scaleHubEmitterGainsInto reuse scratch structs with exact parity', () => {
    const wScratch = createHubZoneWeights();
    const gScratch = createHubZoneWeights();

    for (const id of HUB_ZONE_IDS) {
      const anchor = HUB_ACOUSTIC_ZONES[id];
      const wRef = computeHubZoneWeights(anchor.x, anchor.z);
      const gRef = computeHubEmitterGains(anchor.x, anchor.z, HUB_DUCK_GAIN);

      const wRet = computeHubZoneWeightsInto(anchor.x, anchor.z, wScratch);
      const gRet = scaleHubEmitterGainsInto(wScratch, HUB_DUCK_GAIN, gScratch);
      expect(wRet).toBe(wScratch);
      expect(gRet).toBe(gScratch);
      expect(wScratch).toEqual(wRef);
      expect(gScratch).toEqual(gRef);
    }
  });

  test('HubSoundscapeController.tick() updates gains & reuses BallastCue objects without cloning snapshots', () => {
    const ctrl = createHubSoundscape({ context: null, testMode: false, seed: 42 });
    const snapSpy = vi.spyOn(ctrl, 'getSnapshot');
    const light = { id: 3, flicker: 'dying' as const, x: 23.5, z: 17.5 };

    ctrl.setOverlayOpen(true);
    for (let tick = 1; tick <= 20; tick++) {
      ctrl.tick({ x: 23.5, z: 5.5, azimuth: 0.25, tick }, 16.67, [light]);
    }
    // tick() never invokes getSnapshot().
    expect(snapSpy).not.toHaveBeenCalled();

    // Verify internal BallastCue pooling reuses the same object identity across ticks.
    const cueMap = (ctrl as unknown as { latestLightCues: Map<number, object> }).latestLightCues;
    const pooledCue = cueMap.get(3);
    expect(pooledCue).toBeDefined();
    ctrl.tick({ x: 23.5, z: 5.5, azimuth: 0.25, tick: 21 }, 16.67, [light]);
    expect(cueMap.get(3)).toBe(pooledCue);

    // State was still updated accurately and getSnapshot() returns a decoupled copy.
    const snap = ctrl.getSnapshot();
    expect(snap.weights.skylight_rain).toBeGreaterThan(0.75);
    expect(snap.duckGain).toBeCloseTo(HUB_DUCK_GAIN, 6);
    expect(snap.lightCues[3]).not.toBe(pooledCue);
    ctrl.dispose();
  });

  test('attachHubSoundscape calls tick() at 20 Hz (50 ms) and responds immediately to overlay changes', async () => {
    let unlocked = false;
    const baseEngine: AudioEngine = {
      async unlock() {
        unlocked = true;
      },
      get unlocked() {
        return unlocked;
      },
      setVolumes() {},
      setScene() {},
      update() {},
      handle() {},
      ui() {},
      setPaused() {},
      debug: () => ({ layers: 0, audible: [], context: 'mock' }),
      dispose() {},
    };

    let ctrl!: ReturnType<typeof createHubSoundscape>;
    const wired = attachHubSoundscape(baseEngine, (opts) => {
      ctrl = createHubSoundscape({ ...opts, context: null, testMode: false, seed: 7 });
      return ctrl;
    });

    await wired.unlock();
    wired.setScene('hub', 0, []);
    const tickSpy = vi.spyOn(ctrl, 'tick');
    const updateSpy = vi.spyOn(ctrl, 'update');

    const mix: AudioMix = { zones: {}, combat: 0, compliance: 0, friction: 0, menu: false };
    const pose: ListenerState = { x: 23.5, z: 5.5, azimuth: 0, tick: 1 };

    // Frame 1 primes immediately; frames 2 & 3 (<50 ms accumulated) are throttled; frame 4 (>=50 ms) runs.
    wired.update(pose, mix, 1 / 60);
    expect(tickSpy).toHaveBeenCalledTimes(1);
    wired.update({ ...pose, tick: 2 }, mix, 1 / 60);
    wired.update({ ...pose, tick: 3 }, mix, 1 / 60);
    expect(tickSpy).toHaveBeenCalledTimes(1);
    wired.update({ ...pose, tick: 4 }, mix, 1 / 60);
    expect(tickSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).not.toHaveBeenCalled();

    // Toggling menu ducks immediately without waiting for the 50 ms cadence.
    wired.update({ ...pose, tick: 5 }, { ...mix, menu: true }, 1 / 60);
    expect(tickSpy).toHaveBeenCalledTimes(3);
    expect(ctrl.getSnapshot().overlayOpen).toBe(true);

    wired.dispose();
  });

  test('AudioEngineCore warms at most 1 cue per calm frame and skips inactive-sector cues on initial prewarm', async () => {
    const { ctx } = installInstrumentedWebAudio('running');
    const engine = new AudioEngineCore({
      ctx,
      limiter: { connectFrom() {}, connectTo() {}, dispose() {} },
      seed: 7,
    });
    try {
      await engine.unlock();
      engine.setScene('hub', 0, [], 'projection_sanctuary');

      const listener: ListenerState = { x: 0, z: 0, azimuth: 0, tick: 1 };
      const calmMix: AudioMix = {
        zones: { street: 1 },
        combat: 0,
        compliance: 0,
        friction: 0,
        menu: false,
      };

      // Exactly 1 cue warmed per calm frame.
      expect(engine.stats().buffers).toBe(0);
      engine.update(listener, calmMix, 1 / 60);
      expect(engine.stats().buffers).toBe(1);
      engine.update({ ...listener, tick: 2 }, calmMix, 1 / 60);
      expect(engine.stats().buffers).toBe(2);

      // Drain the entire Sector 1 prewarm queue.
      const getPrewarm = () => (engine as unknown as { prewarm: string[] }).prewarm;
      const buffersMap = (engine as unknown as { buffers: Map<string, AudioBuffer> }).buffers;
      const initialRemaining = getPrewarm().length;
      for (let i = 0; i < initialRemaining + 5; i++) {
        engine.update({ ...listener, tick: i + 3 }, calmMix, 1 / 60);
      }
      expect(getPrewarm().length).toBe(0);

      // None of Sectors 2..5 or finale cues were prewarmed while in Sector 1.
      const inactiveSample = [
        Object.keys(SECTOR2_SOUNDS)[0],
        Object.keys(SECTOR3_SOUNDS)[0],
        Object.keys(SECTOR4_SOUNDS)[0],
        Object.keys(SECTOR5_SOUNDS)[0],
        Object.keys(FINALE_SILENCE_SOUNDS)[0],
      ].filter((k): k is string => Boolean(k));
      expect(inactiveSample).toHaveLength(5);
      for (const key of inactiveSample) {
        expect(buffersMap.has(key), `inactive sector cue ${key} should not prewarm in Sector 1`).toBe(false);
      }

      // Playing an inactive-sector cue on-demand still synthesizes it cleanly.
      const s4Cue = Object.keys(SECTOR4_SOUNDS)[0] as string;
      expect(engine.play(s4Cue, listener)).toBe(true);
      expect(buffersMap.has(s4Cue)).toBe(true);

      // Entering Sector 2 enqueues Sector 2 cues and warms them at 1 cue per calm frame.
      engine.setScene('foundry', 0, [], 'sodium_lightbox');
      const s2Cue = Object.keys(SECTOR2_SOUNDS)[0] as string;
      expect(getPrewarm()).toContain(s2Cue);
      const beforeS2 = engine.stats().buffers;
      engine.update({ ...listener, tick: 500 }, calmMix, 1 / 60);
      expect(engine.stats().buffers).toBe(beforeS2 + 1);

      // 4 ms wall-clock time-slice guard prevents synthesizing a second cue even if maxCues > 1.
      let fakeNow = 100;
      vi.spyOn(performance, 'now').mockImplementation(() => {
        fakeNow += 5;
        return fakeNow;
      });
      const beforeSlice = engine.stats().buffers;
      (engine as unknown as { warmBuffers(n: number, budgetMs?: number): void }).warmBuffers(5, 4);
      expect(engine.stats().buffers).toBe(beforeSlice + 1);

      expect(engine.errors).toBe(0);
    } finally {
      engine.dispose();
    }
  });

  test('AudioGraph defers unused noise buffers until requested and defers 4.2s hall IR off unlock', () => {
    vi.useFakeTimers();
    const { ctx, createBuffer } = installInstrumentedWebAudio('suspended');
    const char = blendCharacter(
      zoneWeights({ zones: {}, combat: 0, compliance: 0, friction: 0, menu: false }),
    );
    const graph = new AudioGraph(ctx, { connectFrom() {}, connectTo() {}, dispose() {} }, char);

    // While suspended: zero synthesis.
    expect(graph.synthesized).toBe(false);
    expect(createBuffer).not.toHaveBeenCalled();
    expect(graph.noise.size).toBe(0);

    // First-click unlock prepares only the lightweight 0.55s room IR synchronously.
    prepareAudioGraphsForContext(ctx);
    expect(graph.synthesized).toBe(true);
    expect(createBuffer).toHaveBeenCalledTimes(1);
    expect(graph.hallImpulseReady).toBe(false);
    expect(graph.noise.size).toBe(0);
    expect(graph.noise.has('pink')).toBe(false);
    expect(graph.noise.has('brown')).toBe(false);
    expect(graph.noise.has('white')).toBe(false);

    // Requesting a single noise color synthesizes ONLY that color and caches it.
    const pinkA = graph.noise.get('pink');
    expect(pinkA).toBeDefined();
    expect(createBuffer).toHaveBeenCalledTimes(2);
    expect(graph.noise.has('pink')).toBe(true);
    expect(graph.noise.has('white')).toBe(false);
    expect(graph.noise.has('brown')).toBe(false);
    expect(graph.noise.has('sparse')).toBe(false);

    const pinkB = graph.getNoiseBuffer('pink');
    expect(pinkB).toBe(pinkA);
    expect(createBuffer).toHaveBeenCalledTimes(2);

    // Next idle tick builds the 4.2s hall IR and light crackle loop; unused noise colors stay deferred.
    vi.advanceTimersByTime(32);
    expect(graph.hallImpulseReady).toBe(true);
    expect(graph.noise.has('crackle')).toBe(true);
    expect(graph.noise.has('white')).toBe(false);
    expect(graph.noise.has('brown')).toBe(false);
    expect(graph.noise.has('sparse')).toBe(false);
    expect(createBuffer).toHaveBeenCalledTimes(4);

    graph.dispose();
  });

  test('AudioGraph cancels deferred idle warm on dispose and preserves eager warmAudioGraphsForContext', () => {
    vi.useFakeTimers();
    const { ctx: ctxA, createBuffer: createA } = installInstrumentedWebAudio('suspended');
    const char = blendCharacter(
      zoneWeights({ zones: {}, combat: 0, compliance: 0, friction: 0, menu: false }),
    );
    const graphA = new AudioGraph(ctxA, { connectFrom() {}, connectTo() {}, dispose() {} }, char);
    prepareAudioGraphsForContext(ctxA);
    expect(createA).toHaveBeenCalledTimes(1);
    graphA.dispose();
    vi.advanceTimersByTime(500);
    expect(createA).toHaveBeenCalledTimes(1);
    expect(graphA.hallImpulseReady).toBe(false);

    // Explicit warmAudioGraphsForContext remains eager (2 IRs + 5 noise colors = 7 buffers).
    const { ctx: ctxB, createBuffer: createB } = installInstrumentedWebAudio('suspended');
    const graphB = new AudioGraph(ctxB, { connectFrom() {}, connectTo() {}, dispose() {} }, char);
    warmAudioGraphsForContext(ctxB);
    expect(createB).toHaveBeenCalledTimes(7);
    expect(graphB.hallImpulseReady).toBe(true);
    graphB.dispose();
  });
});
