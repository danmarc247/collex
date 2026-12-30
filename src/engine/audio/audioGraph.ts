import { BEHIND, EffectChain } from './effects/chain';
import type { Bus } from './effects/state';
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
  /** Where its dry sound goes: `fxBus` or a bus of the effects. */
  bus: GainNode;
  busyUntil: number;
  src: AudioBufferSourceNode | null;
}

const NOISE_COLORS: NoiseColor[] = ['white', 'pink', 'brown', 'crackle', 'sparse'];

/**
 * For filters behind a shared bus. Left alone they switch between one and two channels with the sounds
 * that play at the moment, and that can click.
 */
export const STEREO_BUS = { channelCount: 2, channelCountMode: 'explicit' } as const;

const deferredGraphs = new WeakMap<BaseAudioContext, Set<AudioGraph>>();

/** Materializes every deferred IR and noise buffer for every AudioGraph attached to `ctx`. */
export function warmAudioGraphsForContext(ctx: BaseAudioContext | null | undefined): void {
  if (!ctx) return;
  const graphs = deferredGraphs.get(ctx);
  if (!graphs) return;
  for (const graph of [...graphs]) graph.warmAllBuffers();
}

/** Prepares essential buffers (room IR immediate, hall IR deferred to idle, noise lazy) on unlock. */
export function prepareAudioGraphsForContext(ctx: BaseAudioContext | null | undefined): void {
  if (!ctx) return;
  const graphs = deferredGraphs.get(ctx);
  if (!graphs) return;
  for (const graph of [...graphs]) graph.ensureBuffers();
}

function isOfflineContext(ctx: BaseAudioContext): boolean {
  return 'startRendering' in ctx;
}

function isSuspendedRealtime(ctx: BaseAudioContext): boolean {
  return ctx.state === 'suspended' && !isOfflineContext(ctx);
}

/** Persistent Web Audio nodes shared by the live and offline mixers. */
export class AudioGraph {
  private readonly persistent: AudioNode[] = [];
  private readonly persistentSources: AudioScheduledSourceNode[] = [];
  private readonly hallConvolver: ConvolverNode;
  private readonly roomConvolver: ConvolverNode;
  private readonly pendingCrackles: { filter: BiquadFilterNode; index: number }[] = [];
  private readonly noiseBaseGet: (color: NoiseColor) => AudioBuffer | undefined;
  private readonly onStateChange: (() => void) | null = null;
  private deferredIdleHandle: { kind: 'idle' | 'timeout'; id: number } | null = null;
  private buffersReady = false;
  private roomReady = false;
  private hallReady = false;
  private cracklesReady = false;
  private disposed = false;

  readonly master: GainNode;
  readonly fxBus: GainNode;
  readonly effects: EffectChain;
  readonly ambBus: GainNode;
  readonly ambRevIn: GainNode;
  readonly ambDelIn: GainNode;
  readonly fxRevIn: GainNode;
  readonly fxDelIn: GainNode;
  /** The sends of a sound behind a wall: its reverb and delay are as dark as the sound itself. */
  private readonly wallRevIn: BiquadFilterNode;
  private readonly wallDelIn: BiquadFilterNode;
  readonly hallPre: DelayNode;
  readonly hallMetal: BiquadFilterNode;
  readonly revDark: BiquadFilterNode;
  readonly hallWet: GainNode;
  readonly roomWet: GainNode;
  readonly delayOut: GainNode;
  readonly delayFb: GainNode[] = [];
  readonly noise: Map<NoiseColor, AudioBuffer>;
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

    // Lazily populate individual noise colors only when first requested.
    const noiseMap = new Map<NoiseColor, AudioBuffer>();
    this.noiseBaseGet = noiseMap.get.bind(noiseMap);
    noiseMap.get = (color: NoiseColor): AudioBuffer | undefined => this.getNoiseBuffer(color);
    this.noise = noiseMap;

    // Master: gain -> limiter -> soft clip -> destination.
    this.master = gain(1);
    const clip = keep(new WaveShaperNode(ctx, { curve: softClipCurve(), oversample: 'none' }));
    limiter.connectFrom(this.master);
    limiter.connectTo(clip);
    clip.connect(ctx.destination);

    this.fxBus = gain(T.effectsLevel);
    this.ambBus = gain(T.ambienceLevel);
    this.fxBus.connect(this.master);
    this.effects = new EffectChain(ctx, keep, this.master);
    this.persistentSources.push(this.effects.lfo);
    const world = this.effects.input;
    this.ambBus.connect(world);

    // Shared reverb: one long dark hall with pre-delay and a metallic resonance, one short room.
    this.ambRevIn = gain(T.ambienceLevel);
    this.fxRevIn = gain(T.effectsLevel);
    const revIn = gain(1);
    this.ambRevIn.connect(revIn);
    this.fxRevIn.connect(revIn);
    const revPre = keep(
      new BiquadFilterNode(ctx, { ...STEREO_BUS, type: 'highpass', frequency: 140, Q: 0.6 }),
    );
    this.revDark = keep(
      new BiquadFilterNode(ctx, { ...STEREO_BUS, type: 'lowpass', frequency: 5200, Q: 0.5 }),
    );
    revIn.connect(revPre).connect(this.revDark);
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
    this.hallConvolver = keep(new ConvolverNode(ctx, { disableNormalization: true }));
    this.hallWet = gain(character.hall);
    this.revDark
      .connect(this.hallPre)
      .connect(this.hallMetal)
      .connect(this.hallConvolver)
      .connect(this.hallWet)
      .connect(world);
    this.roomConvolver = keep(new ConvolverNode(ctx, { disableNormalization: true }));
    this.roomWet = gain(character.room);
    this.revDark.connect(this.roomConvolver).connect(this.roomWet).connect(world);

    // Shared delay: two tempo-free lines (left/right) with a low-passed feedback loop and wobble.
    this.ambDelIn = gain(T.ambienceLevel);
    this.fxDelIn = gain(T.effectsLevel);
    const delIn = gain(1);
    this.ambDelIn.connect(delIn);
    this.fxDelIn.connect(delIn);
    const wall = (into: AudioNode) => {
      const options = { ...STEREO_BUS, type: 'lowpass', frequency: BEHIND.cutoff, Q: 0.5 } as const;
      const node = keep(new BiquadFilterNode(ctx, options));
      node.connect(into);
      return node;
    };
    this.wallRevIn = wall(this.fxRevIn);
    this.wallDelIn = wall(this.fxDelIn);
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
    merger.connect(this.delayOut).connect(world);
    const delToRev = gain(0.25);
    this.delayOut.connect(delToRev).connect(revIn);

    // One-shot voice pool.
    for (let i = 0; i < T.oneShotVoices; i++) {
      const v: OneShotVoice = {
        gain: gain(0),
        pan: keep(new StereoPannerNode(ctx)),
        rev: gain(0),
        del: gain(0),
        bus: this.fxBus,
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
      const crackleFilter = keep(
        new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2600 + i * 300, Q: 0.9 }),
      );
      const crackle = gain(0);
      const pan = keep(new StereoPannerNode(ctx));
      osc1.connect(filter);
      osc2.connect(osc2Gain).connect(filter);
      filter.connect(buzz).connect(pan);
      crackleFilter.connect(crackle).connect(pan);
      pan.connect(lightsBus);
      osc1.start();
      osc2.start();
      this.persistentSources.push(osc1, osc2);
      this.pendingCrackles.push({ filter: crackleFilter, index: i });
      this.lightVoices.push({ osc1, osc2, osc2Gain, filter, buzz, crackle, pan, light: -1, prev: 1 });
    }
    wobble.start();

    // Defer heavy IR + noise synthesis while a realtime AudioContext is suspended at boot.
    if (isSuspendedRealtime(ctx)) {
      let set = deferredGraphs.get(ctx);
      if (!set) {
        set = new Set();
        deferredGraphs.set(ctx, set);
      }
      set.add(this);
      const onState = () => {
        if (ctx.state === 'running') this.ensureBuffers();
      };
      this.onStateChange = onState;
      ctx.addEventListener?.('statechange', onState);
    } else {
      this.ensureBuffers();
    }
  }

  /** True once buffer preparation has been triggered for this graph. */
  get synthesized(): boolean {
    return this.buffersReady;
  }

  freeVoice(now: number): OneShotVoice {
    let best = this.oneShots[0] as OneShotVoice;
    for (const v of this.oneShots) {
      if (v.busyUntil <= now) return v;
      if (v.busyUntil < best.busyUntil) best = v;
    }
    return best;
  }

  /** Share of the voices that sound at the moment. */
  crowd(now: number): number {
    let busy = 0;
    for (const v of this.oneShots) if (v.busyUntil > now) busy++;
    return busy / this.oneShots.length;
  }

  /** Effects volume on every way a sound of its own can take. */
  setEffects(level: number): void {
    this.fxBus.gain.value = this.fxRevIn.gain.value = this.fxDelIn.gain.value = level;
    this.effects.setVolume(level);
  }

  /** Sends a voice another way. Only while it is silent. */
  route(v: OneShotVoice, bus: Bus): void {
    const to = bus === 'clean' ? this.fxBus : this.effects.buses[bus];
    if (v.bus === to) return;
    v.pan.disconnect(v.bus);
    v.pan.connect(to);
    const walled = bus === 'behind';
    if (walled !== (v.bus === this.effects.buses.behind)) {
      v.rev.disconnect();
      v.del.disconnect();
      v.rev.connect(walled ? this.wallRevIn : this.fxRevIn);
      v.del.connect(walled ? this.wallDelIn : this.fxDelIn);
    }
    v.bus = to;
  }

  setAmbience(level: number, immediate: boolean): void {
    for (const g of [this.ambBus, this.ambRevIn, this.ambDelIn]) {
      if (immediate) g.gain.value = level;
      else g.gain.setTargetAtTime(level, this.context.currentTime, 0.3);
    }
  }

  /** Takes every sound that still plays down to `share` of its level. */
  fadeVoices(share: number, now: number): void {
    for (const v of this.oneShots)
      if (v.busyUntil > now) v.gain.gain.setTargetAtTime(v.gain.gain.value * share, now, 0.09);
  }

  /** True once the 4.2s hall impulse response has been synthesized. */
  get hallImpulseReady(): boolean {
    return this.hallReady;
  }

  /** Returns the shared 3s noise buffer for `color`, synthesizing only that color on first request. */
  getNoiseBuffer(color: NoiseColor): AudioBuffer | undefined {
    if (this.disposed) return undefined;
    const existing = this.noiseBaseGet(color);
    if (existing) return existing;
    const idx = NOISE_COLORS.indexOf(color);
    if (idx < 0) return undefined;
    const ctx = this.context;
    const len = Math.floor(ctx.sampleRate * 3);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    fillNoise(buf.getChannelData(0), color, 101 + idx, ctx.sampleRate);
    this.noise.set(color, buf);
    return buf;
  }

  /** Synthesizes the 4.2s hall impulse response once (lazy on realtime contexts). */
  ensureHallImpulse(): void {
    if (this.hallReady || this.disposed) return;
    this.hallReady = true;
    this.hallConvolver.buffer = this.irBuffer(T.hall.seconds, T.hall.damping, 11);
  }

  /**
   * Prepares essential buffers on unlock without freezing the first-click gesture:
   * room IR (0.55s) builds immediately, heavy hall IR (4.2s) + light crackles defer to an
   * idle tick on realtime contexts (immediate on OfflineAudioContext), and noise loops stay lazy.
   */
  ensureBuffers(): void {
    if (this.buffersReady || this.disposed) return;
    this.buffersReady = true;
    this.detachDeferredHooks();
    this.ensureRoomImpulse();

    if (isOfflineContext(this.context)) {
      this.ensureHallImpulse();
      this.ensureCrackleSources();
    } else {
      this.scheduleIdleWarm();
    }
  }

  /** Materializes both reverb IRs, all 5 noise loops, and light crackle sources eagerly. */
  warmAllBuffers(): void {
    for (const step of this.warmSteps()) step();
  }

  /** The same in steps, for a caller that lets the page breathe in between. */
  warmSteps(): (() => void)[] {
    const steps = [
      () => {
        this.buffersReady = true;
        this.detachDeferredHooks();
        this.cancelIdleWarm();
        this.ensureRoomImpulse();
      },
      () => this.ensureHallImpulse(),
      ...NOISE_COLORS.map((color) => () => void this.getNoiseBuffer(color)),
      () => this.ensureCrackleSources(),
    ];
    return steps.map((step) => () => {
      if (!this.disposed) step();
    });
  }

  get nodeCount(): number {
    return this.persistent.length;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.detachDeferredHooks();
    this.cancelIdleWarm();
    this.pendingCrackles.length = 0;
    for (const v of this.oneShots) stopSafely(v.src);
    for (const s of this.persistentSources) stopSafely(s);
    for (const n of this.persistent) n.disconnect();
  }

  private ensureRoomImpulse(): void {
    if (this.roomReady || this.disposed) return;
    this.roomReady = true;
    this.roomConvolver.buffer = this.irBuffer(T.room.seconds, T.room.damping, 23);
  }

  private ensureCrackleSources(): void {
    if (this.cracklesReady || this.disposed) return;
    this.cracklesReady = true;
    if (this.pendingCrackles.length === 0 || typeof AudioBufferSourceNode !== 'function') return;
    const crackleBuf = this.getNoiseBuffer('crackle');
    for (const slot of this.pendingCrackles) {
      const crackleSrc = new AudioBufferSourceNode(this.context, {
        buffer: crackleBuf ?? null,
        loop: true,
      });
      this.persistent.push(crackleSrc);
      crackleSrc.connect(slot.filter);
      crackleSrc.start(0, (slot.index * 0.37) % 2.5);
      this.persistentSources.push(crackleSrc);
    }
    this.pendingCrackles.length = 0;
  }

  private scheduleIdleWarm(): void {
    if (this.disposed || this.deferredIdleHandle || (this.hallReady && this.cracklesReady)) return;
    const run = () => {
      this.deferredIdleHandle = null;
      if (this.disposed) return;
      try {
        this.ensureHallImpulse();
        this.ensureCrackleSources();
      } catch {
        // Ignore teardown races if the host AudioContext/globals were torn down before idle fired.
      }
    };
    const ric = (
      globalThis as { requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number }
    ).requestIdleCallback;
    if (typeof ric === 'function') {
      this.deferredIdleHandle = { kind: 'idle', id: ric(run, { timeout: 250 }) };
    } else {
      this.deferredIdleHandle = { kind: 'timeout', id: setTimeout(run, 16) as unknown as number };
    }
  }

  private cancelIdleWarm(): void {
    const h = this.deferredIdleHandle;
    if (!h) return;
    this.deferredIdleHandle = null;
    if (h.kind === 'idle') {
      const cic = (globalThis as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      cic?.(h.id);
    } else {
      clearTimeout(h.id);
    }
  }

  private detachDeferredHooks(): void {
    deferredGraphs.get(this.context)?.delete(this);
    if (this.onStateChange) this.context.removeEventListener?.('statechange', this.onStateChange);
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
