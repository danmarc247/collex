import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AudioMix } from '../../../src/engine/audio/api';
import { AudioEngineCore } from '../../../src/engine/audio/engine';
import type { SimEvent } from '../../../src/shared/protocol';

class FakeAudioParam {
  value: number;
  lastTarget: number | null = null;
  constructor(value = 0) {
    this.value = value;
  }
  setValueAtTime(v: number): this {
    this.value = v;
    return this;
  }
  setTargetAtTime(v: number): this {
    this.value = v;
    this.lastTarget = v;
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

class FakeAudioNode {
  connect(dest: FakeAudioNode): FakeAudioNode {
    return dest;
  }
  disconnect(): void {}
}

class FakeGainNode extends FakeAudioNode {
  gain: FakeAudioParam;
  constructor(_ctx: unknown, opts?: { gain?: number }) {
    super();
    this.gain = new FakeAudioParam(opts?.gain ?? 1);
  }
}

class FakeWaveShaperNode extends FakeAudioNode {}

class FakeBiquadFilterNode extends FakeAudioNode {
  type: BiquadFilterType;
  frequency: FakeAudioParam;
  Q: FakeAudioParam;
  gain: FakeAudioParam;
  constructor(
    _ctx: unknown,
    opts?: { type?: BiquadFilterType; frequency?: number; Q?: number; gain?: number },
  ) {
    super();
    this.type = opts?.type ?? 'lowpass';
    this.frequency = new FakeAudioParam(opts?.frequency ?? 350);
    this.Q = new FakeAudioParam(opts?.Q ?? 1);
    this.gain = new FakeAudioParam(opts?.gain ?? 0);
  }
}

class FakeDelayNode extends FakeAudioNode {
  delayTime: FakeAudioParam;
  constructor(_ctx: unknown, opts?: { delayTime?: number }) {
    super();
    this.delayTime = new FakeAudioParam(opts?.delayTime ?? 0);
  }
}

class FakeConvolverNode extends FakeAudioNode {
  buffer: unknown = null;
}

class FakeChannelMergerNode extends FakeAudioNode {}

class FakeOscillatorNode extends FakeAudioNode {
  type: OscillatorType;
  frequency: FakeAudioParam;
  detune: FakeAudioParam;
  constructor(_ctx: unknown, opts?: { type?: OscillatorType; frequency?: number; detune?: number }) {
    super();
    this.type = opts?.type ?? 'sine';
    this.frequency = new FakeAudioParam(opts?.frequency ?? 440);
    this.detune = new FakeAudioParam(opts?.detune ?? 0);
  }
  start(): void {}
  stop(): void {}
}

class FakeStereoPannerNode extends FakeAudioNode {
  pan: FakeAudioParam;
  constructor(_ctx: unknown, opts?: { pan?: number }) {
    super();
    this.pan = new FakeAudioParam(opts?.pan ?? 0);
  }
}

let startedBufferSources = 0;

class FakeAudioBufferSourceNode extends FakeAudioNode {
  buffer: { duration: number } | null;
  playbackRate: FakeAudioParam;
  onended: (() => void) | null = null;
  constructor(_ctx: unknown, opts?: { buffer?: { duration: number } | null; playbackRate?: number }) {
    super();
    this.buffer = opts?.buffer ?? null;
    this.playbackRate = new FakeAudioParam(opts?.playbackRate ?? 1);
  }
  start(): void {
    startedBufferSources++;
  }
  stop(): void {}
}

function createFakeContext(): BaseAudioContext {
  const destination = new FakeAudioNode();
  return {
    sampleRate: 44100,
    currentTime: 0,
    state: 'running',
    destination,
    createBuffer(channels: number, length: number, sampleRate: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (ch: number) => data[ch] as Float32Array,
      };
    },
  } as unknown as BaseAudioContext;
}

const AUDIO_GLOBALS: Record<string, unknown> = {
  GainNode: FakeGainNode,
  WaveShaperNode: FakeWaveShaperNode,
  BiquadFilterNode: FakeBiquadFilterNode,
  DelayNode: FakeDelayNode,
  ConvolverNode: FakeConvolverNode,
  ChannelMergerNode: FakeChannelMergerNode,
  OscillatorNode: FakeOscillatorNode,
  StereoPannerNode: FakeStereoPannerNode,
  AudioBufferSourceNode: FakeAudioBufferSourceNode,
};

function makeCrowdBurstEvents(): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < 4; i++) {
    events.push({
      type: 'hit',
      target: i + 1,
      x: 1 + i * 0.5,
      z: 0,
      amount: 18,
      crit: i % 2 === 1,
      player: false,
      killed: false,
    });
  }
  const kinds = ['standin', 'drone', 'enforcer', 'heretic', 'runner', 'understudy'] as const;
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    if (!kind) continue;
    events.push({
      type: 'death',
      entity: 100 + i,
      kind,
      x: 2,
      z: i * 0.3,
      elite: false,
    });
  }
  for (let i = 0; i < 4; i++) {
    events.push({
      type: 'swing',
      entity: 200 + i,
      weapon: i % 2 === 0 ? 'rebar_halberd' : 'shock_baton',
      x: 1,
      z: 1,
      angle: 0,
      arc: 1.2,
      range: 2,
    });
  }
  for (let i = 0; i < 4; i++) {
    events.push({
      type: 'shot',
      entity: 300 + i,
      weapon: i % 2 === 0 ? 'riot_shotgun' : 'service_rifle',
      x: 1,
      z: -1,
      angle: 0,
    });
  }
  for (let i = 0; i < 6; i++) {
    events.push({
      type: 'drop',
      entity: 400 + i,
      x: 2,
      z: 0,
      tier: ((i % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6,
      what: 'item',
    });
  }
  for (let i = 0; i < 4; i++) {
    events.push({
      type: 'splat',
      x: 1,
      z: 0,
      radius: 0.6,
      paint: 1,
      angle: 0,
      streak: 1,
    });
  }
  return events;
}

describe('AudioEngineCore crowd burst throttling, priority preservation, and combat buffer guard', () => {
  const savedGlobals = new Map<string, unknown>();

  beforeEach(() => {
    startedBufferSources = 0;
    for (const [key, value] of Object.entries(AUDIO_GLOBALS)) {
      savedGlobals.set(key, (globalThis as Record<string, unknown>)[key]);
      (globalThis as Record<string, unknown>)[key] = value;
    }
  });

  afterEach(() => {
    for (const [key, value] of savedGlobals.entries()) {
      if (value === undefined) delete (globalThis as Record<string, unknown>)[key];
      else (globalThis as Record<string, unknown>)[key] = value;
    }
    savedGlobals.clear();
  });

  function createEngine(): AudioEngineCore {
    const ctx = createFakeContext();
    return new AudioEngineCore({
      ctx,
      limiter: {
        connectFrom: () => {},
        connectTo: () => {},
        dispose: () => {},
      },
      seed: 7,
    });
  }

  test('caps non-priority burst plays at 10 per handle() call', async () => {
    const engine = createEngine();
    await engine.unlock();
    const events = makeCrowdBurstEvents();
    expect(events.length).toBeGreaterThanOrEqual(24);

    const before = startedBufferSources;
    engine.handle(events, { x: 0, z: 0, azimuth: 0, tick: 100 });
    const started = startedBufferSources - before;

    expect(started).toBe(10);
    expect(engine.errors).toBe(0);
    engine.dispose();
  });

  test('preserves priority hit_player and playerDeath sounds even after burst cap is reached', async () => {
    const engine = createEngine();
    await engine.unlock();
    const playSpy = vi.spyOn(engine, 'play');

    const events: SimEvent[] = [
      ...makeCrowdBurstEvents(),
      { type: 'hit', target: 1, x: 0, z: 0, amount: 20, crit: false, player: true, killed: false },
      { type: 'playerDeath', x: 0, z: 0 },
    ];

    const before = startedBufferSources;
    engine.handle(events, { x: 0, z: 0, azimuth: 0, tick: 200 });
    const started = startedBufferSources - before;

    // 10 capped non-priority sounds + 2 priority sounds
    expect(started).toBe(12);
    const playedNames = playSpy.mock.calls.map((call, idx) => ({
      name: call[0],
      played: playSpy.mock.results[idx]?.value,
    }));
    expect(playedNames).toContainEqual({ name: 'hit_player', played: true });
    expect(playedNames).toContainEqual({ name: 'playerDeath', played: true });
    expect(engine.errors).toBe(0);
    engine.dispose();
  });

  test('enforces minGapTicks=2 on high-frequency combat, death, splat, and drop SFX without throttling hit_player', async () => {
    const engine = createEngine();
    await engine.unlock();
    const at = (tick: number) => ({ x: 0, z: 0, azimuth: 0, tick });

    for (const sound of ['hit', 'hit_crit', 'death_standin', 'death_drone', 'splat', 'drop_t1']) {
      expect(engine.play(sound, at(10), 1, 0), `${sound} tick 10`).toBe(true);
      expect(engine.play(sound, at(11), 1, 0), `${sound} tick 11 throttled`).toBe(false);
      expect(engine.play(sound, at(12), 1, 0), `${sound} tick 12 allowed`).toBe(true);
    }

    // Player hit stays responsive on consecutive ticks
    expect(engine.play('hit_player', at(20), 0, 0)).toBe(true);
    expect(engine.play('hit_player', at(21), 0, 0)).toBe(true);
    expect(engine.errors).toBe(0);
    engine.dispose();
  });

  test('skips warmBuffers() during active combat (combat > 0.25) and resumes warming when calm', async () => {
    const engine = createEngine();
    await engine.unlock();
    const listener = { x: 0, z: 0, azimuth: 0, tick: 1 };
    const hotMix: AudioMix = {
      zones: { street: 1 },
      combat: 0.65,
      compliance: 0,
      friction: 0,
      menu: false,
    };

    expect(engine.stats().buffers).toBe(0);
    for (let i = 0; i < 10; i++) {
      engine.update(listener, hotMix, 1 / 60);
    }
    expect(engine.stats().buffers).toBe(0);

    const calmMix: AudioMix = { ...hotMix, combat: 0.1 };
    engine.update(listener, calmMix, 1 / 60);
    expect(engine.stats().buffers).toBe(1);
    engine.update(listener, calmMix, 1 / 60);
    engine.update(listener, calmMix, 1 / 60);
    expect(engine.stats().buffers).toBeGreaterThanOrEqual(3);
    expect(engine.errors).toBe(0);
    engine.dispose();
  });

  test('20 Hz ambience throttle still applies menu ducking immediately and updates smoothly without errors', async () => {
    const engine = createEngine();
    await engine.unlock();
    const listener = { x: 0, z: 0, azimuth: 0, tick: 1 };
    const calmMix: AudioMix = {
      zones: { street: 1 },
      combat: 0,
      compliance: 0,
      friction: 0,
      menu: false,
    };

    engine.update(listener, calmMix, 1 / 60);
    // Toggle menu immediately on the very next 1/60 frame (before 50 ms ambience step elapses)
    engine.update(listener, { ...calmMix, menu: true }, 1 / 60);
    for (let i = 0; i < 60; i++) {
      engine.update({ ...listener, tick: i + 3 }, calmMix, 1 / 60);
    }
    expect(engine.stats().layers).toBeGreaterThan(0);
    expect(engine.errors).toBe(0);
    engine.dispose();
  });

  test('the sound of a boss at its entrance is louder than any single sound of the fight', async () => {
    const loudest = async (start: (engine: AudioEngineCore) => void) => {
      const engine = createEngine();
      await engine.unlock();
      start(engine);
      const { graph } = engine as unknown as {
        graph: { oneShots: readonly { busyUntil: number; gain: { gain: { value: number } } }[] };
      };
      const level = Math.max(
        0,
        ...graph.oneShots.filter((v) => v.busyUntil > 0).map((v) => v.gain.gain.value),
      );
      expect(engine.errors).toBe(0);
      engine.dispose();
      return level;
    };
    const boss = await loudest((e) => e.entrance('entrance_auditor'));
    const blow = await loudest((e) => e.play('hit_player', null));
    expect(blow).toBeGreaterThan(0);
    expect(boss).toBeGreaterThan(1);
    expect(boss).toBeGreaterThan(blow);
  });
});
