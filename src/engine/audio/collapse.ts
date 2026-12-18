/**
 * The Collapse layer of the audio engine (design bible, section 9, audio architecture).
 *
 *   world (master) -> low-pass -> mix -> limiter -> soft clip -> cut -> destination
 *   28 Hz rumble (trembling) ----^
 *   clean sine sweep ------------^
 *
 * Layer 1: the low-pass collapses every raindrop and hum toward a 28 Hz rumble.
 * Layer 3: one clean sine sweeps from 180 Hz to 14,200 Hz.
 * The cut: the `cut` gain sits after everything and drops to zero on one frame, no tail.
 * Layer 2, the chorus of telemetry: overlapping, pitch-shifted replays of the engine's own combat and
 * vendor sounds (the one-shot table in `sounds.ts`), panned erratically, thickening from 12 s into a
 * metallic roar by 40 s that holds until the cut. Deterministic (seeded), no files, no music.
 *
 * Driven once per rendered frame with the timeline's seconds, so stepped tests stay in step.
 * Outside the Collapse the low-pass is wide open and the two voices are silent.
 */
import type { CollapseAudio } from './api';
import { SOUNDS } from './sounds';
import { type BuildSamples, renderSound } from './synth';

export const COLLAPSE_AUDIO = {
  /** Low-pass at rest (wide open) and at the bottom of the sweep. */
  openHz: 20000,
  rumbleHz: 28,
  /** Seconds over which the low-pass falls from open to the rumble. */
  lowpass: { from: 0, to: 40 },
  rumble: { level: 0.5, from: 4, to: 24, trembleHz: 3.2, tremble: 0.35 },
  sine: { fromHz: 180, toHz: 14200, start: 12, end: 48, level: 0.09, fadeIn: 2 },
  /** Seconds of smoothing for parameter moves (not for the cut). */
  tau: 0.05,
  /** Reduced motion: seconds of the plain fade of the world. */
  reducedFade: 3,
} as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const smooth = (t: number, a: number, b: number) => {
  const x = ramp(t, a, b);
  return x * x * (3 - 2 * x);
};

/** Layer 2: the chorus of telemetry. */
export const CHORUS = {
  /** Begins at 12 s, reaches the full roar at 40 s and holds it until the cut. */
  start: 12,
  roar: 40,
  /** Replays per second, thickening exponentially. */
  rate: { from: 1.5, to: 52 },
  /** Level of the whole chorus (before the limiter). */
  level: { from: 0.04, to: 0.5 },
  /** Random pitch shift, +- semitones around a rising drift: 5 at the start, 20 at the roar. */
  semis: { from: 5, to: 20, drift: 7 },
  /** Most replays sounding at once, and the most started in one update. */
  maxActive: 56,
  maxPerUpdate: 8,
  /** Largest gap in seconds one update may catch up on (a seek must not burst). */
  maxGap: 0.25,
  /** Existing entries of the sound table: the player's grunts and clangs, and the vendors' greetings. */
  sounds: [
    'hit',
    'hit_crit',
    'hit_player',
    'swing_halberd',
    'swing_baton',
    'shot_shotgun',
    'shot_rifle',
    'death_standin',
    'death_enforcer',
    'playerDeath',
    'dodge',
    'telegraph_enforcer',
    'vendor_buy',
    'vendor_sell',
    'vendor_gamble',
    'vendor_scrap',
    'vendor_denied',
    'pickup_scrip',
    'drop_t3',
    'bark',
    'ballast_tink',
  ],
} as const;

/** Pure targets of the chorus at `t` seconds: 0 rate and level before it begins, and after the cut. */
export function chorusTargets(s: CollapseAudio | null): { rate: number; level: number; semis: number } {
  const C = CHORUS;
  if (!s || s.cut || s.reduced || s.t < C.start) return { rate: 0, level: 0, semis: C.semis.from };
  const u = ramp(s.t, C.start, C.roar);
  return {
    rate: C.rate.from * (C.rate.to / C.rate.from) ** u,
    level: C.level.from + (C.level.to - C.level.from) * u * u,
    semis: C.semis.from + (C.semis.to - C.semis.from) * u,
  };
}

/** Where a sound's replays come from: ZZFX's builder (browser only) and its sample rate. */
export interface ChorusSource {
  build?: BuildSamples;
  rate?: number;
}

/** Tiny seeded PRNG so a run of the sequence always sounds the same. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashName(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Pure targets at a moment of the sequence (for tests and for the voice). */
export function collapseAudioTargets(s: CollapseAudio | null): {
  lowpassHz: number;
  world: number;
  rumble: number;
  sineHz: number;
  sine: number;
  cut: number;
} {
  const A = COLLAPSE_AUDIO;
  if (!s) return { lowpassHz: A.openHz, world: 1, rumble: 0, sineHz: A.sine.fromHz, sine: 0, cut: 1 };
  if (s.cut) return { lowpassHz: A.rumbleHz, world: 0, rumble: 0, sineHz: A.sine.toHz, sine: 0, cut: 0 };
  if (s.reduced) {
    return {
      lowpassHz: A.openHz,
      world: 1 - ramp(s.t, 0, A.reducedFade),
      rumble: 0,
      sineHz: A.sine.fromHz,
      sine: 0,
      cut: 1,
    };
  }
  const u = ramp(s.t, A.lowpass.from, A.lowpass.to) ** 0.7;
  const w = ramp(s.t, A.sine.start, A.sine.end);
  return {
    lowpassHz: A.openHz * (A.rumbleHz / A.openHz) ** u,
    world: 1,
    rumble: smooth(s.t, A.rumble.from, A.rumble.to) * A.rumble.level,
    sineHz: A.sine.fromHz * (A.sine.toHz / A.sine.fromHz) ** w,
    sine: smooth(s.t, A.sine.start, A.sine.start + A.sine.fadeIn) * A.sine.level,
    cut: 1,
  };
}

export class CollapseVoice {
  /** The world goes in here. */
  readonly input: GainNode;
  /** Into the limiter. */
  readonly output: GainNode;
  /** After the soft clip, before the destination: the hard mute. */
  readonly cut: GainNode;
  readonly sources: AudioScheduledSourceNode[] = [];
  private readonly lowpass: BiquadFilterNode;
  private readonly rumble: GainNode;
  private readonly sineOsc: OscillatorNode;
  private readonly sine: GainNode;
  private readonly ctx: BaseAudioContext;
  private running = false;

  private readonly bus: GainNode;
  private readonly source: ChorusSource;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly active = new Set<AudioBufferSourceNode>();
  private readonly rnd = prng(0xc0115);
  private lastT = -1;
  private debt = 0;
  private warm = 0;

  constructor(ctx: BaseAudioContext, keep: <N extends AudioNode>(n: N) => N, source: ChorusSource = {}) {
    const A = COLLAPSE_AUDIO;
    this.ctx = ctx;
    this.input = keep(new GainNode(ctx, { gain: 1 }));
    this.lowpass = keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: A.openHz, Q: 0.5 }));
    this.output = keep(new GainNode(ctx, { gain: 1 }));
    this.cut = keep(new GainNode(ctx, { gain: 1 }));
    this.input.connect(this.lowpass).connect(this.output);

    const rumbleOsc = keep(new OscillatorNode(ctx, { type: 'sine', frequency: A.rumbleHz }));
    const tremble = keep(new OscillatorNode(ctx, { type: 'sine', frequency: A.rumble.trembleHz }));
    const trembleDepth = keep(new GainNode(ctx, { gain: A.rumble.tremble }));
    const rumbleBody = keep(new GainNode(ctx, { gain: 1 }));
    this.rumble = keep(new GainNode(ctx, { gain: 0 }));
    tremble.connect(trembleDepth).connect(rumbleBody.gain);
    rumbleOsc.connect(rumbleBody).connect(this.rumble).connect(this.output);

    this.sineOsc = keep(new OscillatorNode(ctx, { type: 'sine', frequency: A.sine.fromHz }));
    this.sine = keep(new GainNode(ctx, { gain: 0 }));
    this.sineOsc.connect(this.sine).connect(this.output);

    // The chorus goes around the low-pass: it is the roar the sweep leaves behind.
    this.source = source;
    this.bus = keep(new GainNode(ctx, { gain: 0 }));
    const thin = keep(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 160, Q: 0.7 }));
    const metal = keep(new BiquadFilterNode(ctx, { type: 'peaking', frequency: 2100, Q: 3, gain: 7 }));
    this.bus.connect(thin).connect(metal).connect(this.output);

    rumbleOsc.start();
    tremble.start();
    this.sineOsc.start();
    this.sources.push(rumbleOsc, tremble, this.sineOsc);
  }

  update(state: CollapseAudio | null): void {
    if (!state && !this.running) return;
    this.running = state !== null;
    const now = this.ctx.currentTime;
    const g = collapseAudioTargets(state);
    if (g.cut === 0) {
      // -inf dB on this frame: no ramp, no reverb tail.
      for (const p of [this.cut.gain, this.input.gain, this.rumble.gain, this.sine.gain, this.bus.gain]) {
        p.cancelScheduledValues(now);
        p.setValueAtTime(0, now);
      }
      this.silenceChorus(now);
      return;
    }
    this.chorus(state, now);
    const tau = COLLAPSE_AUDIO.tau;
    this.cut.gain.cancelScheduledValues(now);
    this.cut.gain.setValueAtTime(g.cut, now);
    this.lowpass.frequency.setTargetAtTime(g.lowpassHz, now, tau);
    this.input.gain.setTargetAtTime(g.world, now, tau);
    this.rumble.gain.setTargetAtTime(g.rumble, now, tau);
    this.sineOsc.frequency.setTargetAtTime(g.sineHz, now, tau);
    this.sine.gain.setTargetAtTime(g.sine, now, tau);
  }

  /** Replays that are due since the last update, each its own pitch, pan and loudness. */
  private chorus(state: CollapseAudio | null, now: number): void {
    const C = CHORUS;
    const c = chorusTargets(state);
    this.bus.gain.setTargetAtTime(c.level, now, COLLAPSE_AUDIO.tau);
    if (!state) {
      this.lastT = -1;
      this.debt = 0;
      return;
    }
    // Render the sounds the chorus will use a few at a time, long before 12 s.
    if (this.warm < C.sounds.length) this.bufferFor(C.sounds[this.warm++] as string);
    const gap = this.lastT < 0 ? 0 : Math.max(0, Math.min(C.maxGap, state.t - this.lastT));
    this.lastT = state.t;
    if (c.rate <= 0) return;
    this.debt += c.rate * gap;
    let n = Math.min(Math.floor(this.debt), C.maxPerUpdate);
    this.debt -= Math.floor(this.debt);
    while (n-- > 0 && this.active.size < C.maxActive) this.replay(now + this.rnd() * gap, c.semis, state.t);
  }

  private bufferFor(name: string): AudioBuffer | null {
    let b = this.buffers.get(name);
    if (b) return b;
    const def = SOUNDS[name];
    if (!def) return null;
    const rate = this.source.rate ?? 44100;
    const data = renderSound(def, rate, hashName(name), this.source.build);
    if (data.length < 2) return null;
    b = this.ctx.createBuffer(1, data.length, rate);
    b.getChannelData(0).set(data);
    this.buffers.set(name, b);
    return b;
  }

  /** One replay: a random sound from the table, shifted by up to +-semis around a rising drift. */
  private replay(when: number, semis: number, t: number): void {
    const C = CHORUS;
    const name = C.sounds[Math.floor(this.rnd() * C.sounds.length)] as string;
    const buffer = this.bufferFor(name);
    if (!buffer) return;
    const drift = C.semis.drift * ramp(t, C.start, C.roar);
    const shift = (this.rnd() * 2 - 1) * semis + drift * (this.rnd() - 0.3);
    const rate = 2 ** (shift / 12);
    const src = new AudioBufferSourceNode(this.ctx, { buffer, playbackRate: rate });
    const dur = buffer.duration / rate;
    // Erratic pan: starts anywhere, ends anywhere, often across the whole width.
    const pan = new StereoPannerNode(this.ctx, { pan: this.rnd() * 2 - 1 });
    pan.pan.linearRampToValueAtTime(this.rnd() * 2 - 1, when + dur);
    const level = new GainNode(this.ctx, { gain: 0.35 + this.rnd() * 0.65 });
    src.connect(pan).connect(level).connect(this.bus);
    this.active.add(src);
    src.onended = () => {
      this.active.delete(src);
      src.disconnect();
      pan.disconnect();
      level.disconnect();
    };
    src.start(when);
  }

  /** The cut: every replay in flight ends on this frame. */
  private silenceChorus(now: number): void {
    for (const s of this.active) {
      try {
        s.stop(now);
      } catch {
        // not started yet
      }
    }
    this.lastT = -1;
    this.debt = 0;
  }
}
