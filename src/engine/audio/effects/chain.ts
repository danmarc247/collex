/**
 * The shared effects of the world, a fixed set of nodes built once: a filter, a phaser, one dark way for sounds
 * behind walls and a short broken echo. Warnings, voices, music and interface do not pass here.
 *
 *   world, behind, broken ──┐                      ┌─ direct (effects off) ──────────┐
 *   ambience, reverb, delay ┴─ input ──────────────┴─ filter ─┬─ dry ────────────────┴─ room ─ out
 *   broken echo ────────────┘                                 └─ phaser stages ─ wet ─┘
 *
 * `room` is flat until a warning plays: then it takes the warning's own octave out of everything else.
 */
import type { Bus, EffectLevel, EffectTargets } from './state';

const STEREO = { channelCount: 2, channelCountMode: 'explicit' } as const;
/** Seconds: two unequal times, so the repeats never form a beat. */
const ECHO = { left: 0.083, right: 0.127, feedback: 0.46, low: 260, high: 2900, steps: 22 } as const;
const PHASER = { stages: [1, 1.7, 2.9, 5.1], cents: 700 } as const;
export const BEHIND = { cutoff: 900, level: 0.7 } as const;
/** Decibels the world gives up in the octave of a warning: alone, and in a full fight. */
const ROOM = { quiet: -5, full: -21, q: 0.75, attack: 0.01, release: 0.12 } as const;
/** Seconds until the way that is no longer used is cut off. */
const SWITCH = 0.25;

/** Rounds to a few steps: loud repeats turn rough, and quiet ones stop dead instead of fading. */
function brokenCurve(steps: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.round((i / 1024 - 1) * steps) / steps;
  return curve;
}

export class EffectChain {
  /** Everything that belongs to the world and is not a sound of its own: ambience, reverb, delay. */
  readonly input: GainNode;
  readonly buses: Readonly<Record<Exclude<Bus, 'clean'>, GainNode>>;
  level: EffectLevel = 'off';
  private readonly filters: BiquadFilterNode[];
  private readonly stages: BiquadFilterNode[];
  private readonly direct: GainNode;
  private readonly dry: GainNode;
  private readonly wet: GainNode;
  /** To be stopped with the graph. */
  readonly lfo: OscillatorNode;
  private readonly room: BiquadFilterNode;
  private roomUntil = 0;
  private readonly signal: GainNode;
  private readonly echoOut: GainNode;
  private readonly echoIn: GainNode;
  private readonly echoHead: AudioNode;
  private readonly last = new Map<AudioParam, number>();
  /** Context time at which the unused way is cut. */
  private cutAt = Number.POSITIVE_INFINITY;
  private filterOn = false;
  private phaserOn = false;
  private echoOn = false;

  constructor(ctx: BaseAudioContext, keep: <N extends AudioNode>(node: N) => N, speakers: AudioNode) {
    const gain = (v: number) => keep(new GainNode(ctx, { gain: v }));
    const filter = (type: BiquadFilterType, frequency: number, Q = 0.6) =>
      keep(new BiquadFilterNode(ctx, { ...STEREO, type, frequency, Q }));
    const out = keep(
      new BiquadFilterNode(ctx, { ...STEREO, type: 'peaking', frequency: 635, Q: ROOM.q, gain: 0 }),
    );
    out.connect(speakers);
    this.room = out;
    this.input = gain(1);
    this.direct = gain(1);
    this.input.connect(this.direct).connect(out);

    // Two gentle low-passes in a row: a wall closes, no resonance sings.
    this.filters = [filter('lowpass', 20000), filter('lowpass', 20000)];
    this.dry = gain(0);
    this.wet = gain(0);
    const [first, second] = this.filters as [BiquadFilterNode, BiquadFilterNode];
    first.connect(second).connect(this.dry).connect(out);

    this.stages = PHASER.stages.map((k) => filter('allpass', 500 * k, 0.55));
    this.stages.reduce<AudioNode>((from, to) => {
      if (from !== to) from.connect(to);
      return to;
    }, this.stages[0] as AudioNode);
    this.stages.at(-1)?.connect(this.wet).connect(out);
    this.lfo = keep(new OscillatorNode(ctx, { frequency: 0.06 }));
    const depth = gain(PHASER.cents);
    this.lfo.connect(depth);
    for (const stage of this.stages) depth.connect(stage.detune);
    this.lfo.start();

    const world = gain(0);
    const broken = gain(0);
    const behind = gain(0);
    world.connect(this.input);
    broken.connect(this.input);
    const wall = filter('lowpass', BEHIND.cutoff, 0.5);
    behind.connect(wall).connect(gain(BEHIND.level)).connect(this.input);
    this.buses = { world, broken, behind };

    this.echoIn = gain(1);
    this.signal = gain(0);
    world.connect(this.signal).connect(this.echoIn);
    broken.connect(gain(0.8)).connect(this.echoIn);
    const heads = [ECHO.left, ECHO.right].map((delayTime) =>
      keep(new DelayNode(ctx, { maxDelayTime: 0.3, delayTime })),
    );
    const [left, right] = heads as [DelayNode, DelayNode];
    const low = filter('highpass', ECHO.low, 0.5);
    const high = filter('lowpass', ECHO.high, 0.5);
    const crush = keep(new WaveShaperNode(ctx, { curve: brokenCurve(ECHO.steps), oversample: 'none' }));
    const merger = keep(new ChannelMergerNode(ctx, { numberOfInputs: 2 }));
    low.connect(high).connect(crush).connect(left);
    left.connect(gain(ECHO.feedback + 0.2)).connect(right);
    right.connect(gain(ECHO.feedback)).connect(left);
    left.connect(merger, 0, 0);
    right.connect(merger, 0, 1);
    this.echoOut = gain(0);
    merger.connect(this.echoOut);
    // Its inputs and its return are joined when effects are on.
    this.echoHead = low;
  }

  /** Joins what the level needs. What it no longer needs fades first and is cut off a moment later. */
  use(level: EffectLevel, now: number): void {
    if (level === this.level) return;
    this.level = level;
    const on = level !== 'off';
    if (on && !this.filterOn) {
      this.filterOn = true;
      this.input.connect(this.filters[0] as AudioNode);
    }
    if (on && !this.echoOn) {
      this.echoOn = true;
      this.echoIn.connect(this.echoHead);
      this.echoOut.connect(this.input);
    }
    if (level === 'full' && !this.phaserOn) {
      this.phaserOn = true;
      this.filters[1]?.connect(this.stages[0] as AudioNode);
    }
    this.direct.gain.setTargetAtTime(on ? 0 : 1, now, 0.02);
    this.dry.gain.setTargetAtTime(on ? 1 : 0, now, 0.02);
    if (level !== 'full') this.wet.gain.setTargetAtTime(0, now, 0.02);
    if (!on) this.echoOut.gain.setTargetAtTime(0, now, 0.02);
    this.last.clear();
    this.cutAt = now + SWITCH;
  }

  /**
   * The world steps back in the octave around `hz` for as long as a warning is heard. `crowd` is the share of
   * voices in use, 0 to 1: a lone hit hardly changes, a full fight gives up the whole octave. `near` is the
   * share of the warning that is heard.
   */
  makeRoom(hz: number, seconds: number, crowd: number, near: number, now: number): void {
    const { gain, frequency } = this.room;
    const end = Math.max(this.roomUntil, now + seconds);
    this.roomUntil = end;
    for (const p of [gain, frequency]) p.cancelScheduledValues(now);
    frequency.setTargetAtTime(hz, now, ROOM.attack);
    const depth = ROOM.quiet + (ROOM.full - ROOM.quiet) * Math.min(1, crowd);
    gain.setTargetAtTime(depth * near, now, ROOM.attack);
    gain.setTargetAtTime(0, end, ROOM.release);
  }

  /** `level` of the effects volume. */
  setVolume(level: number): void {
    for (const bus of Object.values(this.buses)) bus.gain.value = level;
  }

  apply(t: Readonly<EffectTargets>, now: number, force: boolean): void {
    if (now >= this.cutAt) this.cut();
    if (this.level === 'off') return;
    for (const f of this.filters) {
      // It opens faster than it closes.
      const opens = t.cutoff > (this.last.get(f.frequency) ?? 0);
      this.move(f.frequency, t.cutoff, now, force ? 0.001 : opens ? 0.12 : 0.3, 4);
    }
    this.move(this.signal.gain, t.stutter, now, 0.4);
    this.move(this.echoOut.gain, t.echo, now, 0.1);
    if (this.level !== 'full') return;
    this.move(this.wet.gain, t.phase, now, 0.05);
    // Dry and shifted sound add up between the notches.
    this.move(this.dry.gain, 1 / (1 + 0.45 * t.phase), now, 0.05);
    this.move(this.lfo.frequency, t.phaseRate, now, 0.5);
    for (const [i, stage] of this.stages.entries())
      this.move(stage.frequency, Math.min(18000, t.phaseHz * (PHASER.stages[i] ?? 1)), now, 0.06, 2);
  }

  /** Follows only what changed, on a curve without a step. */
  private move(param: AudioParam, want: number, now: number, tau: number, least = 1e-3): void {
    const was = this.last.get(param);
    if (was !== undefined && Math.abs(was - want) < least) return;
    this.last.set(param, want);
    param.setTargetAtTime(want, now, tau);
  }

  private cut(): void {
    this.cutAt = Number.POSITIVE_INFINITY;
    if (this.level !== 'full' && this.phaserOn) {
      this.phaserOn = false;
      this.filters[1]?.disconnect(this.stages[0] as AudioNode);
    }
    if (this.level === 'off') {
      if (this.filterOn) this.input.disconnect(this.filters[0] as AudioNode);
      if (this.echoOn) {
        this.echoIn.disconnect(this.echoHead);
        this.echoOut.disconnect(this.input);
      }
      this.filterOn = this.echoOn = false;
    }
  }
}
