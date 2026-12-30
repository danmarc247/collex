import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { AudioEngineCore } from '../../../src/engine/audio/engine';
import { SOUNDS, TENSION_SOUNDS, tensionCueForTransition, zzfxArray } from '../../../src/engine/audio/sounds';
import { levels, renderSound } from '../../../src/engine/audio/synth';

class FakeAudioParam {
  value: number;
  constructor(value = 0) {
    this.value = value;
  }
  setValueAtTime(v: number): this {
    this.value = v;
    return this;
  }
  setTargetAtTime(v: number): this {
    this.value = v;
    return this;
  }
  cancelScheduledValues(): this {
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

describe('zone tension & boss arrival procedural foley definitions', () => {
  test('SOUNDS defines tensionEscalate and bossArrivalKlaxon with finite parameters and maxPerFrame caps', () => {
    expect(TENSION_SOUNDS.escalate).toBe('tensionEscalate');
    expect(TENSION_SOUNDS.boss_klaxon).toBe('bossArrivalKlaxon');

    for (const name of [TENSION_SOUNDS.escalate, TENSION_SOUNDS.boss_klaxon]) {
      const def = SOUNDS[name];
      expect(def, name).toBeDefined();
      if (!def) continue;

      expect(def.layers.length, `${name} layers`).toBeGreaterThanOrEqual(2);
      expect(
        def.layers.some((l) => 'zzfx' in l),
        `${name} zzfx layer`,
      ).toBe(true);
      expect(
        def.layers.some((l) => 'noise' in l),
        `${name} noise layer`,
      ).toBe(true);

      expect(Number.isFinite(def.gain), `${name} gain`).toBe(true);
      expect(def.gain).toBeGreaterThan(0);
      expect(def.gain).toBeLessThanOrEqual(1.5);
      expect(Number.isFinite(def.pitchVar)).toBe(true);
      expect(def.pitchVar).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(def.reverb)).toBe(true);
      expect(def.reverb).toBeGreaterThanOrEqual(0);
      expect(def.reverb).toBeLessThanOrEqual(1);
      expect(Number.isFinite(def.delay)).toBe(true);
      expect(def.delay).toBeGreaterThanOrEqual(0);
      expect(def.delay).toBeLessThanOrEqual(1);
      expect(def.maxPerFrame).toBe(1);
      expect(def.minGapTicks).toBeGreaterThan(0);

      for (const layer of def.layers) {
        if (layer.at !== undefined) expect(Number.isFinite(layer.at)).toBe(true);
        if (layer.gain !== undefined) expect(Number.isFinite(layer.gain)).toBe(true);
        if ('zzfx' in layer) {
          const arr = zzfxArray(layer.zzfx);
          expect(arr).toHaveLength(21);
          for (const param of arr) expect(Number.isFinite(param)).toBe(true);
        } else {
          expect(Number.isFinite(layer.noise.dur)).toBe(true);
          expect(layer.noise.dur).toBeGreaterThan(0);
          expect(Number.isFinite(layer.noise.filter.freq)).toBe(true);
        }
      }
    }

    expect(SOUNDS.bossArrivalKlaxon?.gain).toBeGreaterThan(SOUNDS.tensionEscalate?.gain ?? 0);
  });

  test('renders deterministic finite buffers for tensionEscalate and bossArrivalKlaxon', () => {
    const stubBuild = (...params: (number | undefined)[]) => {
      const freq = Number(params[2] ?? 220);
      const len = 512;
      const out = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        out[i] = Math.sin((2 * Math.PI * freq * i) / 44100) * (1 - i / len);
      }
      return out;
    };

    for (const name of [TENSION_SOUNDS.escalate, TENSION_SOUNDS.boss_klaxon]) {
      const def = SOUNDS[name];
      if (!def) throw new Error(`missing ${name}`);

      const noiseOnly = renderSound(def, 44100, 7);
      expect(noiseOnly.length).toBeGreaterThan(4000);
      expect(levels(noiseOnly).peak).toBeCloseTo(1, 1);

      const full = renderSound(def, 44100, 7, stubBuild);
      const repeat = renderSound(def, 44100, 7, stubBuild);
      expect(full).toEqual(repeat);
      expect(levels(full).peak).toBeCloseTo(1, 1);
      for (let i = 0; i < full.length; i++) {
        expect(Number.isFinite(full[i])).toBe(true);
      }
    }
  });

  test('tensionCueForTransition routes upward band steps and boss triggers cleanly', () => {
    expect(tensionCueForTransition(null, 'recon')).toBeNull();
    expect(tensionCueForTransition('recon', 'recon')).toBeNull();
    expect(tensionCueForTransition('recon', 'escalating')).toBe('escalate');
    expect(tensionCueForTransition('escalating', 'compressed')).toBe('escalate');
    expect(tensionCueForTransition('compressed', 'boss_telegraph')).toBe('boss_klaxon');
    expect(tensionCueForTransition('boss_telegraph', 'boss_telegraph')).toBeNull();
    expect(tensionCueForTransition('boss_telegraph', 'boss_climax', 1, 1)).toBeNull();
    expect(tensionCueForTransition('boss_climax', 'boss_climax', 1, 2)).toBe('boss_klaxon');
    expect(tensionCueForTransition('boss_climax', 'boss_climax', 2, 3)).toBe('boss_klaxon');
    expect(tensionCueForTransition('boss_climax', 'boss_climax', 2, 2)).toBeNull();
    expect(tensionCueForTransition('compressed', 'boss_climax', 1, 1)).toBe('boss_klaxon');
    expect(tensionCueForTransition('boss_climax', 'extraction_relief')).toBeNull();
    expect(tensionCueForTransition('compressed', 'recon')).toBeNull();
  });
});

describe('AudioEngineCore tension foley hooks & mute/cap safety', () => {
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

  test('playTensionCue is a safe no-op when locked, muted (?test=1 parity), paused, or disposed', async () => {
    const engine = createEngine();
    const initialSources = startedBufferSources;

    // Locked before unlock()
    expect(engine.playTensionCue('escalate')).toBe(false);
    expect(engine.playTensionCue('boss_klaxon')).toBe(false);
    expect(startedBufferSources).toBe(initialSources);

    await engine.unlock();

    // Muted master (?test=1 / muted settings)
    engine.setVolumes({ master: 0, effects: 1, ambience: 1 });
    expect(engine.playTensionCue('escalate')).toBe(false);
    expect(engine.playTensionCue('boss_klaxon')).toBe(false);
    expect(startedBufferSources).toBe(initialSources);

    // Muted effects channel
    engine.setVolumes({ master: 1, effects: 0, ambience: 1 });
    expect(engine.playTensionCue('escalate')).toBe(false);
    expect(startedBufferSources).toBe(initialSources);

    // Paused
    engine.setVolumes({ master: 1, effects: 1, ambience: 1 });
    engine.setPaused(true);
    expect(engine.playTensionCue('boss_klaxon')).toBe(false);
    expect(startedBufferSources).toBe(initialSources);

    // Disposed
    engine.setPaused(false);
    engine.dispose();
    expect(engine.playTensionCue('escalate')).toBe(false);
    expect(engine.errors).toBe(0);
  });

  test('playTensionCue enforces maxPerFrame and minGapTicks rate limits', async () => {
    const engine = createEngine();
    await engine.unlock();
    const listener = { x: 0, z: 0, azimuth: 0, tick: 100 };

    const before = startedBufferSources;
    expect(engine.playTensionCue('escalate', listener)).toBe(true);
    expect(startedBufferSources).toBe(before + 1);
    // Second call in same frame is blocked by maxPerFrame: 1
    expect(engine.playTensionCue('escalate', listener)).toBe(false);
    expect(startedBufferSources).toBe(before + 1);

    // Boss klaxon has its own independent cap and plays once this frame
    expect(engine.playTensionCue('boss_klaxon', listener)).toBe(true);
    expect(startedBufferSources).toBe(before + 2);
    expect(engine.playTensionCue('boss_klaxon', listener)).toBe(false);
    expect(startedBufferSources).toBe(before + 2);

    // Clearing frame counts via handle() still respects minGapTicks on nearby ticks
    const soon = { x: 0, z: 0, azimuth: 0, tick: 105 };
    engine.handle([], soon);
    expect(engine.playTensionCue('escalate', soon)).toBe(false);
    expect(engine.playTensionCue('boss_klaxon', soon)).toBe(false);

    // Advancing past minGapTicks allows cues to fire again
    expect(engine.playTensionCue('escalate', { ...listener, tick: 1299 })).toBe(false);
    const later = { ...listener, tick: 1300 };
    engine.handle([], later);
    expect(engine.playTensionCue('escalate', later)).toBe(true);
    expect(engine.playTensionCue('boss_klaxon', later)).toBe(true);
    expect(engine.errors).toBe(0);

    engine.dispose();
  });

  test('fluctuating tension: only the first rise within 1200 ticks sounds, and a later one again', async () => {
    const engine = createEngine();
    await engine.unlock();
    const at = (band: 'recon' | 'escalating', tick: number) => {
      const listener = { x: 0, z: 0, azimuth: 0, tick };
      engine.handle([], listener);
      return engine.notifyTensionState(band, 1, listener);
    };
    at('recon', 0);
    expect(at('escalating', 100)).toBe(true);
    expect(at('recon', 400)).toBe(false);
    expect(at('escalating', 1299)).toBe(false);
    expect(at('recon', 1299)).toBe(false);
    expect(at('escalating', 1300)).toBe(true);
    engine.dispose();
  });

  test('notifyTensionState fires escalation and boss klaxon cues on band and phase transitions', async () => {
    const engine = createEngine();
    await engine.unlock();

    expect(engine.notifyTensionState('recon', 1, { x: 0, z: 0, azimuth: 0, tick: 10 })).toBe(false);
    expect(engine.notifyTensionState('escalating', 1, { x: 0, z: 0, azimuth: 0, tick: 50 })).toBe(true);
    expect(engine.notifyTensionState('escalating', 1, { x: 0, z: 0, azimuth: 0, tick: 90 })).toBe(false);
    expect(engine.notifyTensionState('boss_telegraph', 1, { x: 0, z: 0, azimuth: 0, tick: 150 })).toBe(true);
    expect(engine.notifyTensionState('boss_climax', 1, { x: 0, z: 0, azimuth: 0, tick: 210 })).toBe(false);

    engine.handle([], { x: 0, z: 0, azimuth: 0, tick: 270 });
    expect(engine.notifyTensionState('boss_climax', 2, { x: 0, z: 0, azimuth: 0, tick: 270 })).toBe(true);
    expect(engine.notifyTensionState('extraction_relief', 2, { x: 0, z: 0, azimuth: 0, tick: 330 })).toBe(
      false,
    );
    expect(engine.errors).toBe(0);

    engine.dispose();
  });
});
