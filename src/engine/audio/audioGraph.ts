import { type NoiseColor, AUDIO_TUNING as T, type ZoneCharacter } from './layers';
import { stopSafely } from './stopSafely';
import { fillNoise, impulseResponse, softClipCurve } from './synth';

/** The master limiter, supplied by the caller (Tone.js in the game, a native node in tests). */
export interface LimiterPort {
  connectFrom(src: AudioNode): void;
  connectTo(dst: AudioNode): void;
  dispose(): void;
}

export interface LightVoice {
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  osc2Gain: GainNode;
  filter: BiquadFilterNode;
  buzz: GainNode;
  crackle: GainNode;
  pan: StereoPannerNode;
  light: number;
  prev: number;
}

export interface OneShotVoice {
  gain: GainNode;
  pan: StereoPannerNode;
  rev: GainNode;
  del: GainNode;
  busyUntil: number;
  src: AudioBufferSourceNode | null;
}

const NOISE_COLORS: NoiseColor[] = ['white', 'pink', 'brown', 'crackle', 'sparse'];

/**
 * For filters behind a shared bus. Left alone they switch between one and two channels with the sounds
 * that play at the moment, and that can click.
 */
export const STEREO_BUS = { channelCount: 2, channelCountMode: 'explicit' } as const;

/** Persistent Web Audio nodes shared by the live and offline mixers. */
export class AudioGraph {
  private readonly persistent: AudioNode[] = [];
  private readonly persistentSources: AudioScheduledSourceNode[] = [];
  readonly master: GainNode;
  readonly fxBus: GainNode;
  readonly ambBus: GainNode;
  readonly ambRevIn: GainNode;
  readonly ambDelIn: GainNode;
  readonly fxRevIn: GainNode;
  readonly fxDelIn: GainNode;
  readonly hallPre: DelayNode;
  readonly hallMetal: BiquadFilterNode;
  readonly hallWet: GainNode;
  readonly roomWet: GainNode;
  readonly delayOut: GainNode;
  readonly delayFb: GainNode[] = [];
  readonly noise = new Map<NoiseColor, AudioBuffer>();
  readonly lightVoices: LightVoice[] = [];
  readonly oneShots: OneShotVoice[] = [];

  constructor(
    private readonly context: BaseAudioContext,
    limiter: LimiterPort,
    character: ZoneCharacter,
  ) {
    const ctx = context;
    const keep = <N extends AudioNode>(node: N): N => {
      this.persistent.push(node);
      return node;
    };
    const gain = (v: number) => keep(new GainNode(ctx, { gain: v }));

    // Master: gain -> limiter -> soft clip -> destination.
    this.master = gain(1);
    const clip = keep(new WaveShaperNode(ctx, { curve: softClipCurve(), oversample: 'none' }));
    limiter.connectFrom(this.master);
    limiter.connectTo(clip);
    clip.connect(ctx.destination);

    this.fxBus = gain(T.effectsLevel);
    this.ambBus = gain(T.ambienceLevel);
    this.fxBus.connect(this.master);
    this.ambBus.connect(this.master);

    // Shared reverb: one long dark hall with pre-delay and a metallic resonance, one short room.
    this.ambRevIn = gain(T.ambienceLevel);
    this.fxRevIn = gain(T.effectsLevel);
    const revIn = gain(1);
    this.ambRevIn.connect(revIn);
    this.fxRevIn.connect(revIn);
    const revPre = keep(
      new BiquadFilterNode(ctx, { ...STEREO_BUS, type: 'highpass', frequency: 140, Q: 0.6 }),
    );
    const revDark = keep(
      new BiquadFilterNode(ctx, { ...STEREO_BUS, type: 'lowpass', frequency: 5200, Q: 0.5 }),
    );
    revIn.connect(revPre).connect(revDark);
    this.hallPre = keep(new DelayNode(ctx, { maxDelayTime: 0.25, delayTime: character.preDelay }));
    this.hallMetal = keep(
      new BiquadFilterNode(ctx, {
        ...STEREO_BUS,
        type: 'peaking',
        frequency: 1850,
        Q: 7,
        gain: character.metal,
      }),
    );
    const hall = keep(new ConvolverNode(ctx, { disableNormalization: true }));
    hall.buffer = this.irBuffer(T.hall.seconds, T.hall.damping, 11);
    this.hallWet = gain(character.hall);
    revDark
      .connect(this.hallPre)
      .connect(this.hallMetal)
      .connect(hall)
      .connect(this.hallWet)
      .connect(this.master);
    const room = keep(new ConvolverNode(ctx, { disableNormalization: true }));
    room.buffer = this.irBuffer(T.room.seconds, T.room.damping, 23);
    this.roomWet = gain(character.room);
    revDark.connect(room).connect(this.roomWet).connect(this.master);

    // Shared delay: two tempo-free lines (left/right) with a low-passed feedback loop and wobble.
    this.ambDelIn = gain(T.ambienceLevel);
    this.fxDelIn = gain(T.effectsLevel);
    const delIn = gain(1);
    this.ambDelIn.connect(delIn);
    this.fxDelIn.connect(delIn);
    const merger = keep(new ChannelMergerNode(ctx, { numberOfInputs: 2 }));
    const wobble = keep(new OscillatorNode(ctx, { frequency: T.delay.wobbleRate }));
    const wobbleDepth = gain(T.delay.wobble);
    wobble.connect(wobbleDepth);
    this.persistentSources.push(wobble);
    [T.delay.left, T.delay.right].forEach((time, ch) => {
      const line = keep(new DelayNode(ctx, { maxDelayTime: 1.2, delayTime: time }));
      const lp = keep(
        new BiquadFilterNode(ctx, { ...STEREO_BUS, type: 'lowpass', frequency: T.delay.lowpass, Q: 0.5 }),
      );
      const hp = keep(new BiquadFilterNode(ctx, { ...STEREO_BUS, type: 'highpass', frequency: 220, Q: 0.5 }));
      const fb = gain(T.delay.feedback);
      delIn.connect(line);
      line.connect(lp).connect(hp).connect(fb).connect(line);
      hp.connect(merger, 0, ch);
      wobbleDepth.connect(line.delayTime);
      this.delayFb.push(fb);
    });
    this.delayOut = gain(character.delay);
    merger.connect(this.delayOut).connect(this.master);
    const delToRev = gain(0.25);
    this.delayOut.connect(delToRev).connect(revIn);

    // Noise loops shared by every layer.
    NOISE_COLORS.forEach((c, i) => {
      const len = Math.floor(ctx.sampleRate * 3);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      fillNoise(buf.getChannelData(0), c, 101 + i, ctx.sampleRate);
      this.noise.set(c, buf);
    });

    // One-shot voice pool.
    for (let i = 0; i < T.oneShotVoices; i++) {
      const v: OneShotVoice = {
        gain: gain(0),
        pan: keep(new StereoPannerNode(ctx)),
        rev: gain(0),
        del: gain(0),
        busyUntil: 0,
        src: null,
      };
      v.gain.connect(v.pan).connect(this.fxBus);
      v.pan.connect(v.rev).connect(this.fxRevIn);
      v.pan.connect(v.del).connect(this.fxDelIn);
      this.oneShots.push(v);
    }

    // Positional light voices: always running, silent until assigned to a light.
    const lightsBus = gain(1);
    lightsBus.connect(this.ambBus);
    const lightsRev = gain(0.3);
    lightsBus.connect(lightsRev).connect(this.ambRevIn);
    for (let i = 0; i < T.lightVoices; i++) {
      const osc1 = keep(new OscillatorNode(ctx, { type: 'sawtooth', frequency: 120 }));
      const osc2 = keep(new OscillatorNode(ctx, { type: 'sine', frequency: 240 }));
      const osc2Gain = gain(0.5);
      const filter = keep(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1800, Q: 0.8 }));
      const buzz = gain(0);
      const crackleSrc = keep(
        new AudioBufferSourceNode(ctx, { buffer: this.noise.get('crackle') ?? null, loop: true }),
      );
      const crackleFilter = keep(
        new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2600 + i * 300, Q: 0.9 }),
      );
      const crackle = gain(0);
      const pan = keep(new StereoPannerNode(ctx));
      osc1.connect(filter);
      osc2.connect(osc2Gain).connect(filter);
      filter.connect(buzz).connect(pan);
      crackleSrc.connect(crackleFilter).connect(crackle).connect(pan);
      pan.connect(lightsBus);
      osc1.start();
      osc2.start();
      crackleSrc.start(0, (i * 0.37) % 2.5);
      this.persistentSources.push(osc1, osc2, crackleSrc);
      this.lightVoices.push({ osc1, osc2, osc2Gain, filter, buzz, crackle, pan, light: -1, prev: 1 });
    }
    wobble.start();
  }
  get nodeCount(): number {
    return this.persistent.length;
  }

  dispose() {
    for (const v of this.oneShots) stopSafely(v.src);
    for (const s of this.persistentSources) stopSafely(s);
    for (const n of this.persistent) n.disconnect();
  }
  private irBuffer(seconds: number, damping: number, seed: number): AudioBuffer {
    const sr = this.context.sampleRate;
    const [l, r] = impulseResponse(sr, seconds, damping, seed);
    const b = this.context.createBuffer(2, l.length, sr);
    b.getChannelData(0).set(l);
    b.getChannelData(1).set(r);
    return b;
  }
}
