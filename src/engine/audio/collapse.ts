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
 * Layer 2 (the chorus of the player's own sounds) is not built yet.
 *
 * Driven once per rendered frame with the timeline's seconds, so stepped tests stay in step.
 * Outside the Collapse the low-pass is wide open and the two voices are silent.
 */
import type { CollapseAudio } from './api';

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

  constructor(ctx: BaseAudioContext, keep: <N extends AudioNode>(n: N) => N) {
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
      for (const p of [this.cut.gain, this.input.gain, this.rumble.gain, this.sine.gain]) {
        p.cancelScheduledValues(now);
        p.setValueAtTime(0, now);
      }
      return;
    }
    const tau = COLLAPSE_AUDIO.tau;
    this.cut.gain.cancelScheduledValues(now);
    this.cut.gain.setValueAtTime(g.cut, now);
    this.lowpass.frequency.setTargetAtTime(g.lowpassHz, now, tau);
    this.input.gain.setTargetAtTime(g.world, now, tau);
    this.rumble.gain.setTargetAtTime(g.rumble, now, tau);
    this.sineOsc.frequency.setTargetAtTime(g.sineHz, now, tau);
    this.sine.gain.setTargetAtTime(g.sine, now, tau);
  }
}
