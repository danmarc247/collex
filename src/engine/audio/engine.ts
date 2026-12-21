/**
 * The audio engine core: buses, shared reverb and delay, ambience layers, light voices and
 * one-shots on one BaseAudioContext. Imports neither tone nor zzfx: `boot.ts` wires those in, and
 * tests can build the same graph on an OfflineAudioContext.
 */
import type { SimEvent } from '../../shared/protocol';
import type { BossPhase, LevelLight, TensionBand, Theme, Zone } from '../../shared/worldVocab';
import { calmFlickerLevel, flickerLevel, flickerStruck } from '../flicker';
import type { AudioEngine, AudioMix, AudioVolumes, ListenerState } from './api';
import type { FilterDef, GrainDef, LayerDef, Lfo, NoiseColor, Recipe, ZoneCharacter } from './layers';
import {
  blendCharacter,
  chooseRunning,
  LAYERS,
  layerGains,
  AUDIO_TUNING as T,
  THEME_ZONE,
  zoneWeights,
} from './layers';
import { HUB_PLACES } from './placeAmbience';
import type { SoundDef, TensionCue } from './sounds';
import {
  EVENT_SOUNDS,
  eventKeys,
  eventPosition,
  LIGHT_HUMS,
  lightIsHeard,
  SOUNDS,
  TENSION_SOUNDS,
  tensionCueForTransition,
  throwFor,
  UI_SOUNDS,
} from './sounds';
import { attenuation, clamp01, mulberry32, panFor, range } from './spatial';
import type { BuildSamples } from './synth';
import { fillNoise, impulseResponse, renderSound } from './synth';

/** The master limiter, supplied by the caller (Tone.js in the game, a native node in tests). */
export interface LimiterPort {
  connectFrom(src: AudioNode): void;
  connectTo(dst: AudioNode): void;
  dispose(): void;
}

export interface EngineDeps {
  ctx: BaseAudioContext;
  limiter: LimiterPort;
  /** ZZFX.buildSamples, browser only. Without it zzfx layers of sounds are skipped. */
  build?: BuildSamples;
  /** Sample rate of `build` (ZZFX.sampleRate). */
  buildRate?: number;
  seed?: number;
  onDispose?: () => void;
}

interface LayerVoice {
  def: LayerDef;
  out: GainNode;
  panner: StereoPannerNode | null;
  nodes: AudioNode[];
  sources: AudioScheduledSourceNode[];
  grains: Set<AudioScheduledSourceNode>;
  current: number;
  applied: number;
  nextAt: number;
  burstLeft: number;
}

interface LightVoice {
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

interface OneShotVoice {
  gain: GainNode;
  pan: StereoPannerNode;
  rev: GainNode;
  del: GainNode;
  busyUntil: number;
  src: AudioBufferSourceNode | null;
}

const NOISE_COLORS: NoiseColor[] = ['white', 'pink', 'brown', 'crackle', 'sparse'];
const SOUND_RATE_DEFAULT = 44100;

export class AudioEngineCore implements AudioEngine {
  readonly context: BaseAudioContext;
  /** Errors caught inside update/handle/ui (never thrown). */
  errors = 0;
  private _unlocked = false;
  private disposed = false;
  private paused = false;
  private readonly deps: EngineDeps;
  private readonly rnd: () => number;
  private readonly persistent: AudioNode[] = [];
  private readonly persistentSources: AudioScheduledSourceNode[] = [];
  private readonly master: GainNode;
  private readonly fxBus: GainNode;
  private readonly ambBus: GainNode;
  private readonly ambRevIn: GainNode;
  private readonly ambDelIn: GainNode;
  private readonly fxRevIn: GainNode;
  private readonly fxDelIn: GainNode;
  private readonly hallPre: DelayNode;
  private readonly hallMetal: BiquadFilterNode;
  private readonly hallWet: GainNode;
  private readonly roomWet: GainNode;
  private readonly delayOut: GainNode;
  private readonly delayFb: GainNode[] = [];
  private readonly noise = new Map<NoiseColor, AudioBuffer>();
  private readonly voices = new Map<string, LayerVoice>();
  private readonly lightVoices: LightVoice[] = [];
  private readonly oneShots: OneShotVoice[] = [];
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly lastTick = new Map<string, number>();
  private readonly frameCount = new Map<string, number>();
  private lastFrameCountTick: number | null = null;
  private readonly prewarm: string[];
  private volumes: AudioVolumes = { master: 1, effects: 1, ambience: 1 };
  private theme: Theme = 'reference';
  /** Tileset id of the level, for the layers of single places. */
  private place: string | undefined;
  private depth = 0;
  private lights: readonly LevelLight[] = [];
  private lightTimer = 0;
  private lastLightTick = -1;
  private menu = false;
  private char: ZoneCharacter;
  private lastTensionBand: TensionBand | null = null;
  private lastBossPhase: BossPhase = 1;

  constructor(deps: EngineDeps) {
    this.deps = deps;
    const ctx = deps.ctx;
    this.context = ctx;
    this.rnd = mulberry32(deps.seed ?? 0x5ec7);
    this.char = blendCharacter(
      zoneWeights({ zones: {}, combat: 0, compliance: 0, friction: 0, menu: false }),
    );

    const keep = <N extends AudioNode>(node: N): N => {
      this.persistent.push(node);
      return node;
    };
    const gain = (v: number) => keep(new GainNode(ctx, { gain: v }));

    // Master: gain -> limiter -> soft clip -> destination.
    this.master = gain(1);
    const clip = keep(new WaveShaperNode(ctx, { curve: softClipCurve(), oversample: 'none' }));
    deps.limiter.connectFrom(this.master);
    deps.limiter.connectTo(clip);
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
    const revPre = keep(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 140, Q: 0.6 }));
    const revDark = keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 5200, Q: 0.5 }));
    revIn.connect(revPre).connect(revDark);
    this.hallPre = keep(new DelayNode(ctx, { maxDelayTime: 0.25, delayTime: this.char.preDelay }));
    this.hallMetal = keep(
      new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1850, Q: 7, gain: this.char.metal }),
    );
    const hall = keep(new ConvolverNode(ctx, { disableNormalization: true }));
    hall.buffer = this.irBuffer(T.hall.seconds, T.hall.damping, 11);
    this.hallWet = gain(this.char.hall);
    revDark
      .connect(this.hallPre)
      .connect(this.hallMetal)
      .connect(hall)
      .connect(this.hallWet)
      .connect(this.master);
    const room = keep(new ConvolverNode(ctx, { disableNormalization: true }));
    room.buffer = this.irBuffer(T.room.seconds, T.room.damping, 23);
    this.roomWet = gain(this.char.room);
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
      const lp = keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: T.delay.lowpass, Q: 0.5 }));
      const hp = keep(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 220, Q: 0.5 }));
      const fb = gain(T.delay.feedback);
      delIn.connect(line);
      line.connect(lp).connect(hp).connect(fb).connect(line);
      hp.connect(merger, 0, ch);
      wobbleDepth.connect(line.delayTime);
      this.delayFb.push(fb);
    });
    this.delayOut = gain(this.char.delay);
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
    this.prewarm = Object.keys(SOUNDS);
  }

  get unlocked(): boolean {
    return this._unlocked;
  }

  async unlock(): Promise<void> {
    if (this.disposed) return;
    const ctx = this.context;
    if (isRealtime(ctx) && ctx.state !== 'running' && !this.paused) await ctx.resume();
    if (!this.disposed) this._unlocked = true;
  }

  setVolumes(v: AudioVolumes): void {
    const clampGain = (val: number) => (Number.isFinite(val) ? clamp01(val) : 0);
    this.volumes = {
      master: clampGain(v.master),
      effects: clampGain(v.effects),
      ambience: clampGain(v.ambience),
    };
    this.master.gain.value = Math.min(1.0, this.volumes.master);
    const fx = T.effectsLevel * this.volumes.effects;
    this.fxBus.gain.value = fx;
    this.fxRevIn.gain.value = fx;
    this.fxDelIn.gain.value = fx;
    this.applyAmbienceLevel(true);
  }

  /** Current master gain value (for tests and the settings screen). */
  masterGain(): number {
    return this.master.gain.value;
  }

  setScene(theme: Theme, depth: number, lights: readonly LevelLight[], place?: string): void {
    this.theme = theme;
    this.place = theme === 'hub' ? HUB_PLACES[Math.min(depth, 4)] : place;
    this.depth = depth;
    this.lights = lights;
    this.lightTimer = Number.POSITIVE_INFINITY;
    this.lastLightTick = -1;
    this.lastTensionBand = null;
    this.lastBossPhase = 1;
    this.frameCount.clear();
    this.lastFrameCountTick = null;
    this.lastTick.clear();
    for (const v of this.lightVoices) this.releaseLight(v);
  }

  update(listener: ListenerState, mix: AudioMix, dt: number): void {
    this.tick(listener, mix, Math.min(Math.max(dt, 0), 0.25));
  }

  /** Jumps every layer to its target gain (tests and offline measurement). */
  settle(listener: ListenerState, mix: AudioMix): void {
    this.tick(listener, mix, 1000);
  }

  private tick(listener: ListenerState, mix: AudioMix, dt: number): void {
    if (this.disposed || !this._unlocked || this.paused) return;
    try {
      const now = this.context.currentTime;
      const fallback: Zone = THEME_ZONE[this.theme] ?? 'street';
      const targets = layerGains(mix, this.depth, fallback, this.place);
      const chosen = new Set(chooseRunning(targets));
      const k = 1 - Math.exp(-dt / T.layerTau);

      // Zone character: reverb and delay cross-fade.
      const want = blendCharacter(zoneWeights(mix, fallback));
      const kz = 1 - Math.exp(-dt / T.zoneTau);
      const c = this.char;
      c.hall += (want.hall - c.hall) * kz;
      c.room += (want.room - c.room) * kz;
      c.preDelay += (want.preDelay - c.preDelay) * kz;
      c.metal += (want.metal - c.metal) * kz;
      c.delay += (want.delay - c.delay) * kz;
      c.plink += (want.plink - c.plink) * kz;
      this.hallWet.gain.setTargetAtTime(c.hall, now, 0.1);
      this.roomWet.gain.setTargetAtTime(c.room, now, 0.1);
      this.hallPre.delayTime.setTargetAtTime(c.preDelay, now, 0.2);
      this.hallMetal.gain.setTargetAtTime(c.metal, now, 0.2);
      this.delayOut.gain.setTargetAtTime(c.delay * 0.6, now, 0.1);
      for (const fb of this.delayFb) fb.gain.setTargetAtTime(T.delay.feedback + 0.12 * c.delay, now, 0.2);

      if (this.menu !== mix.menu) {
        this.menu = mix.menu;
        this.applyAmbienceLevel(false);
      }

      for (const def of LAYERS) {
        const target = chosen.has(def.id) ? (targets[def.id] ?? 0) : 0;
        let v = this.voices.get(def.id);
        if (!v) {
          if (target <= 0) continue;
          v = this.startLayer(def, now);
          this.voices.set(def.id, v);
        }
        v.current += (target - v.current) * k;
        if (target === 0 && v.current < T.silent) {
          this.stopLayer(v);
          this.voices.delete(def.id);
          continue;
        }
        if (Math.abs(v.current - v.applied) > 1e-4 || dt > 10) {
          v.applied = v.current;
          v.out.gain.setTargetAtTime(v.current * recipeLevel(def.recipe), now, dt > 10 ? 0.001 : 0.05);
        }
        if (v.panner && def.bearing !== undefined) {
          v.panner.pan.setTargetAtTime(
            panFor(Math.cos(def.bearing) * 10, Math.sin(def.bearing) * 10, listener.azimuth),
            now,
            0.1,
          );
        }
        if (def.recipe.kind === 'grains') this.scheduleGrains(v, def.recipe, now);
      }
      // Hard cap while layers fade out.
      if (this.voices.size > T.maxLayers + 6) {
        const extra = [...this.voices.values()]
          .filter((v) => !chosen.has(v.def.id))
          .sort((a, b) => a.current - b.current)
          .slice(0, this.voices.size - T.maxLayers - 6);
        for (const v of extra) {
          this.stopLayer(v);
          this.voices.delete(v.def.id);
        }
      }

      this.frameCount.delete(TENSION_SOUNDS.escalate);
      this.frameCount.delete(TENSION_SOUNDS.boss_klaxon);
      this.updateLights(listener, dt, now);
      this.warmBuffers(3);
    } catch {
      this.errors++;
    }
  }

  handle(events: readonly SimEvent[], listener: ListenerState): void {
    if (this.disposed || !this._unlocked || this.paused) return;
    try {
      if (this.lastFrameCountTick !== listener.tick) {
        this.frameCount.clear();
        this.lastFrameCountTick = listener.tick;
      }
      let plays = 0;
      for (const e of events) {
        if (plays >= T.maxPlaysPerHandle) break;
        const keys = eventKeys(e);
        let entry: string | string[] | undefined;
        for (const key of keys) {
          entry = EVENT_SOUNDS[key];
          if (entry) break;
        }
        if (!entry) continue;
        const name = typeof entry === 'string' ? entry : entry[Math.floor(this.rnd() * entry.length)];
        if (!name) continue;
        const pos = eventPosition(e);
        if (this.play(name, listener, pos?.x, pos?.z, throwFor(e))) plays++;
      }
    } catch {
      this.errors++;
    }
  }

  ui(name: 'hover' | 'click' | 'open' | 'close' | 'deny' | 'equip' | 'tab'): void {
    if (this.disposed || !this._unlocked || this.paused) return;
    try {
      this.play(UI_SOUNDS[name], null);
    } catch {
      this.errors++;
    }
  }

  /**
   * Triggers a procedural zone-tension foley cue (`escalate` or `boss_klaxon`).
   * Safe no-op when disposed, locked, paused, or muted (`?test=1` / zero master or effects gain).
   * Respects `SoundDef.maxPerFrame` and `SoundDef.minGapTicks` rate limits.
   */
  playTensionCue(cue: TensionCue, listener: ListenerState | null = null): boolean {
    if (
      this.disposed ||
      !this._unlocked ||
      this.paused ||
      this.volumes.master <= 0 ||
      this.volumes.effects <= 0
    ) {
      return false;
    }
    const soundName = TENSION_SOUNDS[cue];
    if (!soundName) return false;
    try {
      const delayThrow = cue === 'boss_klaxon' ? 1.5 : 1;
      return this.play(soundName, listener, undefined, undefined, delayThrow);
    } catch {
      this.errors++;
      return false;
    }
  }

  /**
   * Observes a zone tension band and boss phase update, firing the appropriate procedural
   * escalation or boss-arrival klaxon cue only on upward band transitions or boss phase shifts.
   */
  notifyTensionState(
    band: TensionBand,
    bossPhase: BossPhase = 1,
    listener: ListenerState | null = null,
  ): boolean {
    const cue = tensionCueForTransition(this.lastTensionBand, band, this.lastBossPhase, bossPhase);
    this.lastTensionBand = band;
    this.lastBossPhase = bossPhase;
    if (!cue) return false;
    return this.playTensionCue(cue, listener);
  }

  setPaused(paused: boolean): void {
    if (this.disposed) return;
    this.paused = paused;
    const ctx = this.context;
    if (!isRealtime(ctx)) return;
    if (paused) void ctx.suspend().catch(() => this.errors++);
    else if (this._unlocked) void ctx.resume().catch(() => this.errors++);
  }

  debug(): { layers: number; audible: string[]; context: string } {
    const audible: string[] = [];
    for (const [id, v] of this.voices) if (v.current > T.audible) audible.push(id);
    audible.sort();
    return {
      layers: this.voices.size,
      audible,
      context: `${this.context.state} ${this.context.sampleRate}Hz`,
    };
  }

  /** Live node bookkeeping for leak tests. */
  stats(): { layers: number; grains: number; oneShotsBusy: number; buffers: number; persistent: number } {
    let grains = 0;
    for (const v of this.voices.values()) grains += v.grains.size;
    const now = this.context.currentTime;
    return {
      layers: this.voices.size,
      grains,
      oneShotsBusy: this.oneShots.filter((v) => v.busyUntil > now).length,
      buffers: this.buffers.size,
      persistent: this.persistent.length,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._unlocked = false;
    this.lastTensionBand = null;
    this.lastBossPhase = 1;
    for (const v of this.voices.values()) this.stopLayer(v);
    this.voices.clear();
    for (const v of this.oneShots) stopSafely(v.src);
    for (const s of this.persistentSources) stopSafely(s);
    for (const n of this.persistent) n.disconnect();
    this.buffers.clear();
    try {
      this.deps.limiter.dispose();
    } catch {
      this.errors++;
    }
    this.deps.onDispose?.();
  }

  // --- one-shots ------------------------------------------------------------------------------

  /** Plays a named sound. Returns false when rate-limited, out of range or unknown. */
  play(name: string, listener: ListenerState | null, x?: number, z?: number, delayThrow = 1): boolean {
    const def = SOUNDS[name];
    if (!def) return false;
    const tick = listener?.tick ?? 0;
    if (listener !== null && this.lastFrameCountTick !== tick) {
      this.frameCount.clear();
      this.lastFrameCountTick = tick;
    }
    const count = this.frameCount.get(name) ?? 0;
    if (count >= (def.maxPerFrame ?? 4)) return false;
    const last = this.lastTick.get(name);
    if (def.minGapTicks && last !== undefined && tick >= last && tick - last < def.minGapTicks) return false;

    let att = 1;
    let pan = 0;
    if (listener && x !== undefined && z !== undefined) {
      const dx = x - listener.x;
      const dz = z - listener.z;
      att = attenuation(Math.hypot(dx, dz), 3, def.maxDist ?? T.maxDistance);
      pan = panFor(dx, dz, listener.azimuth);
    }
    if (att <= 0.002) return false;
    if (this.master.gain.value > 1.0 || !Number.isFinite(this.master.gain.value)) {
      this.master.gain.value = Math.min(1.0, this.volumes.master);
    }
    const buffer = this.buffer(name, def);
    const now = this.context.currentTime;
    const voice = this.freeVoice(now);
    stopSafely(voice.src);
    const rate = 1 + (this.rnd() * 2 - 1) * def.pitchVar;
    const src = new AudioBufferSourceNode(this.context, { buffer, playbackRate: rate });
    src.connect(voice.gain);
    // Distant sounds are a little wetter.
    const wet = 1 + (1 - att) * 0.6;
    const voiceGain = Math.min(1.0, Math.max(0, Number.isFinite(def.gain) ? def.gain : 0)) * clamp01(att);
    voice.gain.gain.value = voiceGain;
    voice.pan.pan.value = pan;
    voice.rev.gain.value = Math.min(1, def.reverb * wet);
    voice.del.gain.value = Math.min(1, def.delay * delayThrow * wet);
    src.onended = () => src.disconnect();
    src.start(now);
    voice.src = src;
    voice.busyUntil = now + buffer.duration / rate + 0.02;
    this.frameCount.set(name, count + 1);
    this.lastTick.set(name, tick);
    return true;
  }

  private freeVoice(now: number): OneShotVoice {
    let best = this.oneShots[0] as OneShotVoice;
    for (const v of this.oneShots) {
      if (v.busyUntil <= now) return v;
      if (v.busyUntil < best.busyUntil) best = v;
    }
    return best;
  }

  private buffer(name: string, def: SoundDef): AudioBuffer {
    let b = this.buffers.get(name);
    if (b) return b;
    const rate = this.deps.buildRate ?? SOUND_RATE_DEFAULT;
    const data = renderSound(def, rate, hashName(name), this.deps.build);
    b = this.context.createBuffer(1, data.length, rate);
    b.getChannelData(0).set(data);
    this.buffers.set(name, b);
    return b;
  }

  private warmBuffers(n: number): void {
    for (let i = 0; i < n && this.prewarm.length > 0; i++) {
      const name = this.prewarm.pop() as string;
      const def = SOUNDS[name];
      if (def) this.buffer(name, def);
    }
  }

  // --- ambience layers --------------------------------------------------------------------------

  private startLayer(def: LayerDef, now: number): LayerVoice {
    const ctx = this.context;
    const out = new GainNode(ctx, { gain: 0 });
    const v: LayerVoice = {
      def,
      out,
      panner: null,
      nodes: [out],
      sources: [],
      grains: new Set(),
      current: 0,
      applied: -1,
      nextAt: 0,
      burstLeft: 0,
    };
    let tail: AudioNode = out;
    if (def.positional) {
      v.panner = new StereoPannerNode(ctx);
      v.nodes.push(v.panner);
      out.connect(v.panner);
      tail = v.panner;
    }
    tail.connect(this.ambBus);
    if (def.reverb > 0) {
      const s = new GainNode(ctx, { gain: def.reverb });
      tail.connect(s).connect(this.ambRevIn);
      v.nodes.push(s);
    }
    if (def.delay > 0) {
      const s = new GainNode(ctx, { gain: def.delay });
      tail.connect(s).connect(this.ambDelIn);
      v.nodes.push(s);
    }
    const r = def.recipe;
    switch (r.kind) {
      case 'noiseBed': {
        const src = new AudioBufferSourceNode(ctx, {
          buffer: this.noise.get(r.color) ?? null,
          loop: true,
          playbackRate: 0.97 + this.rnd() * 0.06,
        });
        const chain = this.filterChain(v, r.filters);
        const amp = this.ampStage(v, r.amp);
        src.connect(chain.head);
        chain.tail.connect(amp).connect(out);
        if (r.sweep && r.filters[0]) this.lfo(v, r.sweep, r.sweep.depth, chain.first?.frequency);
        src.start(now, this.rnd() * 2.5);
        v.sources.push(src);
        v.nodes.push(src);
        break;
      }
      case 'drone': {
        const mix = new GainNode(ctx, { gain: 1 / Math.max(1, r.freqs.length) });
        v.nodes.push(mix);
        const oscs: OscillatorNode[] = [];
        r.freqs.forEach((f, i) => {
          for (const sign of [-1, 1]) {
            const osc = new OscillatorNode(ctx, {
              type: r.wave,
              frequency: f,
              detune: (sign * r.detune) / 2,
            });
            const g = new GainNode(ctx, { gain: 0.5 / (1 + i * 0.6) });
            osc.connect(g).connect(mix);
            v.nodes.push(osc, g);
            v.sources.push(osc);
            oscs.push(osc);
          }
        });
        const chain = this.filterChain(v, r.filters);
        const amp = this.ampStage(v, r.amp);
        mix.connect(chain.head);
        chain.tail.connect(amp).connect(out);
        if (r.vibrato) for (const o of oscs) this.lfo(v, r.vibrato, r.vibrato.depth, o.detune);
        for (const o of oscs) o.start(now);
        break;
      }
      case 'fm': {
        const carrier = new OscillatorNode(ctx, { frequency: r.carrier });
        const mod = new OscillatorNode(ctx, { frequency: r.carrier * r.ratio });
        const dev = r.index * r.carrier * r.ratio;
        const modGain = new GainNode(ctx, { gain: dev });
        mod.connect(modGain).connect(carrier.frequency);
        const chain = this.filterChain(v, r.filters);
        const amp = this.ampStage(v, r.amp);
        carrier.connect(chain.head);
        chain.tail.connect(amp).connect(out);
        if (r.indexLfo) this.lfo(v, r.indexLfo, r.indexLfo.depth * dev, modGain.gain);
        v.nodes.push(carrier, mod, modGain);
        v.sources.push(carrier, mod);
        carrier.start(now);
        mod.start(now);
        break;
      }
      case 'grains': {
        const [lo] = r.interval;
        v.nextAt = now + 0.1 + this.rnd() * Math.min(lo, 8);
        break;
      }
    }
    return v;
  }

  private stopLayer(v: LayerVoice): void {
    for (const s of v.sources) stopSafely(s);
    for (const s of v.grains) stopSafely(s);
    v.grains.clear();
    for (const n of v.nodes) n.disconnect();
    v.nodes.length = 0;
    v.sources.length = 0;
  }

  private filterChain(
    v: LayerVoice,
    defs: FilterDef[],
  ): { head: AudioNode; tail: AudioNode; first: BiquadFilterNode | null } {
    if (defs.length === 0) {
      const pass = new GainNode(this.context);
      v.nodes.push(pass);
      return { head: pass, tail: pass, first: null };
    }
    const nodes = defs.map((d) => this.biquad(d));
    v.nodes.push(...nodes);
    for (let i = 0; i < nodes.length - 1; i++)
      (nodes[i] as BiquadFilterNode).connect(nodes[i + 1] as BiquadFilterNode);
    const first = nodes[0] as BiquadFilterNode;
    return { head: first, tail: nodes[nodes.length - 1] as BiquadFilterNode, first };
  }

  private biquad(d: FilterDef): BiquadFilterNode {
    return new BiquadFilterNode(this.context, {
      type: d.type,
      frequency: d.freq,
      Q: d.q ?? Math.SQRT1_2,
      gain: d.gain ?? 0,
    });
  }

  /** Amplitude stage: base gain 1 - depth/2 plus an LFO of +-depth/2. */
  private ampStage(v: LayerVoice, amp: Lfo | undefined): GainNode {
    const g = new GainNode(this.context, { gain: amp ? 1 - amp.depth / 2 : 1 });
    v.nodes.push(g);
    if (amp) this.lfo(v, amp, amp.depth / 2, g.gain);
    return g;
  }

  private lfo(v: LayerVoice, l: Lfo, depth: number, target: AudioParam | undefined): void {
    if (!target) return;
    const ctx = this.context;
    const osc = new OscillatorNode(ctx, { type: l.shape ?? 'sine', frequency: l.rate });
    const g = new GainNode(ctx, { gain: depth });
    let src: AudioNode = osc;
    if (l.smooth) {
      const sm = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: l.smooth, Q: 0.5 });
      osc.connect(sm);
      src = sm;
      v.nodes.push(sm);
    }
    src.connect(g).connect(target);
    v.nodes.push(osc, g);
    v.sources.push(osc);
    // Slightly different rate per voice so layers never pulse together.
    osc.frequency.value = l.rate * (0.9 + this.rnd() * 0.2);
    osc.start(ctx.currentTime);
  }

  private scheduleGrains(v: LayerVoice, r: Extract<Recipe, { kind: 'grains' }>, now: number): void {
    const horizon = now + 0.15;
    if (v.nextAt < now - 0.5) v.nextAt = now + this.rnd() * 0.3;
    let guard = 0;
    while (v.nextAt < horizon && guard++ < 40) {
      if (v.burstLeft <= 0) {
        // A new event: decide how many grains it holds (knocks, rattles, wiper strokes).
        const [bLo, bHi] = r.burst ?? [1, 1];
        v.burstLeft = Math.max(1, Math.floor(range(this.rnd, bLo, bHi + 1)));
      }
      this.playGrain(v, r, Math.max(v.nextAt, now));
      v.burstLeft--;
      v.nextAt +=
        v.burstLeft > 0
          ? range(this.rnd, ...(r.gap ?? [0.1, 0.3]))
          : range(this.rnd, r.interval[0], r.interval[1]);
    }
  }

  private playGrain(v: LayerVoice, r: Extract<Recipe, { kind: 'grains' }>, t: number): void {
    const ctx = this.context;
    const g: GrainDef = r.grain;
    const plink = v.def.tags.includes('plink') || v.def.tags.includes('water') ? this.char.plink : 1;
    const pitch = (g.pitch ? range(this.rnd, g.pitch[0], g.pitch[1]) : 1) * plink;
    const dur = g.dur;
    const end = t + dur;
    const nodes: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];
    const env = new GainNode(ctx, { gain: 0 });
    nodes.push(env);
    let tail: AudioNode = env;
    if (g.filter) {
      const f = this.biquad(g.filter);
      nodes.push(f);
      tail.connect(f);
      tail = f;
    }
    if (r.spread) {
      const p = new StereoPannerNode(ctx, { pan: (this.rnd() * 2 - 1) * r.spread });
      nodes.push(p);
      tail.connect(p);
      tail = p;
    }
    tail.connect(v.out);

    // Envelope.
    const a = Math.max(0.0005, g.attack);
    const rel = Math.max(0.001, g.release);
    if (g.babble) {
      const n = Math.floor(range(this.rnd, g.babble.syllables[0], g.babble.syllables[1] + 1));
      const step = dur / Math.max(1, n);
      env.gain.setValueAtTime(0, t);
      for (let i = 0; i < n; i++) {
        const s = t + i * step;
        const amp = 0.4 + 0.6 * this.rnd();
        env.gain.linearRampToValueAtTime(amp, s + step * 0.3);
        env.gain.linearRampToValueAtTime(amp * 0.15, s + step * 0.95);
      }
      env.gain.linearRampToValueAtTime(0, end);
    } else {
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(1, t + a);
      env.gain.setValueAtTime(1, Math.max(t + a, end - rel));
      env.gain.linearRampToValueAtTime(0, end);
    }

    if (g.tone) {
      const tone = g.tone;
      const level = new GainNode(ctx, { gain: tone.level ?? 1 });
      level.connect(env);
      nodes.push(level);
      const parts = tone.detune ? [-tone.detune / 2, tone.detune / 2] : [0];
      for (const cents of parts) {
        const osc = new OscillatorNode(ctx, { type: tone.wave, frequency: tone.freq * pitch, detune: cents });
        const glide = tone.glide;
        if (glide && glide.length > 1) {
          osc.frequency.setValueAtTime(tone.freq * pitch * (glide[0] ?? 1), t);
          for (let i = 1; i < glide.length; i++) {
            osc.frequency.linearRampToValueAtTime(
              tone.freq * pitch * (glide[i] ?? 1),
              t + (dur * i) / (glide.length - 1),
            );
          }
        }
        osc.connect(level);
        nodes.push(osc);
        sources.push(osc);
      }
    }
    if (g.noise) {
      const nz = g.noise;
      const src = new AudioBufferSourceNode(ctx, { buffer: this.noise.get(nz.color) ?? null, loop: true });
      const level = new GainNode(ctx, { gain: nz.level ?? 1 });
      nodes.push(src, level);
      sources.push(src);
      if (g.babble) {
        const sum = new GainNode(ctx, { gain: 1.5 });
        nodes.push(sum);
        const n = Math.max(1, Math.floor(dur / 0.15));
        for (let fi = 0; fi < 3; fi++) {
          const bpf = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 500, Q: 9 - fi * 2 });
          for (let i = 0; i < n; i++) {
            const set = g.babble.formants[Math.floor(this.rnd() * g.babble.formants.length)];
            bpf.frequency.setValueAtTime((set?.[fi] ?? 1000) * pitch, t + i * 0.15);
          }
          src.connect(bpf).connect(sum);
          nodes.push(bpf);
        }
        const shape = this.biquad(nz.filter);
        nodes.push(shape);
        sum.connect(shape).connect(level).connect(env);
      } else {
        const f = this.biquad({ ...nz.filter, freq: nz.filter.freq * pitch });
        nodes.push(f);
        if (nz.sweep && nz.sweep !== 1) {
          f.frequency.setValueAtTime(nz.filter.freq * pitch, t);
          f.frequency.exponentialRampToValueAtTime(Math.max(20, nz.filter.freq * pitch * nz.sweep), end);
        }
        src.connect(f).connect(level).connect(env);
      }
    }
    if (sources.length === 0) {
      for (const n of nodes) n.disconnect();
      return;
    }
    const last = sources[0] as AudioScheduledSourceNode;
    for (const s of sources) {
      if (s instanceof AudioBufferSourceNode) s.start(t, this.rnd() * 2.5);
      else s.start(t);
      s.stop(end + 0.02);
      v.grains.add(s);
    }
    last.onended = () => {
      for (const s of sources) v.grains.delete(s);
      for (const n of nodes) n.disconnect();
    };
  }

  // --- lights -----------------------------------------------------------------------------------

  private updateLights(listener: ListenerState, dt: number, now: number): void {
    this.lightTimer += dt;
    if (this.lightTimer >= T.lightReassign) {
      this.lightTimer = 0;
      this.assignLights(listener);
    }
    const tick = listener.tick;
    const from =
      this.lastLightTick < 0 || tick < this.lastLightTick ? tick : Math.max(this.lastLightTick + 1, tick - 5);
    let tinks = 0;
    // Tinks are limited per update here, not by handle()'s per-frame counter.
    this.frameCount.delete('ballast_tink');
    for (const v of this.lightVoices) {
      const light = v.light >= 0 ? this.lights[v.light] : undefined;
      if (!light) continue;
      const hum = LIGHT_HUMS[light.kind];
      const dx = light.x - listener.x;
      const dz = light.z - listener.z;
      const d = Math.hypot(dx, dz);
      const att = attenuation(d, 2, T.lightRadius);
      const level = (listener.reduceFlashing ? calmFlickerLevel : flickerLevel)(light.flicker, v.light, tick);
      const transient = Math.min(1, Math.abs(level - v.prev) * 2);
      v.prev = level;
      v.buzz.gain.setTargetAtTime(hum.level * att * level, now, 0.006);
      v.crackle.gain.setTargetAtTime(att * (hum.crackle * transient + hum.bed), now, 0.004);
      v.pan.pan.setTargetAtTime(panFor(dx, dz, listener.azimuth), now, 0.05);
      if (d < 14 && tick !== this.lastLightTick && !listener.reduceFlashing) {
        for (let t = from; t <= tick && tinks < 2; t++) {
          if (
            flickerStruck(light.flicker, v.light, t) &&
            this.play('ballast_tink', listener, light.x, light.z)
          )
            tinks++;
        }
      }
    }
    this.lastLightTick = tick;
  }

  private assignLights(listener: ListenerState): void {
    const near: { i: number; d: number }[] = [];
    this.lights.forEach((l, i) => {
      if (!lightIsHeard(l)) return;
      const d = Math.hypot(l.x - listener.x, l.z - listener.z);
      if (d < T.lightRadius) near.push({ i, d });
    });
    near.sort((a, b) => a.d - b.d || a.i - b.i);
    const want = new Set(near.slice(0, this.lightVoices.length).map((n) => n.i));
    for (const v of this.lightVoices) if (v.light >= 0 && !want.has(v.light)) this.releaseLight(v);
    const taken = new Set(this.lightVoices.map((v) => v.light));
    for (const i of want) {
      if (taken.has(i)) continue;
      const v = this.lightVoices.find((x) => x.light < 0);
      const light = this.lights[i];
      if (!v || !light) break;
      const hum = LIGHT_HUMS[light.kind];
      const now = this.context.currentTime;
      v.light = i;
      v.prev = 1;
      v.osc1.type = hum.wave;
      v.osc1.frequency.setValueAtTime(hum.freq * (0.995 + 0.01 * ((i * 0.618) % 1)), now);
      v.osc2.frequency.setValueAtTime(hum.partial || hum.freq, now);
      v.osc2Gain.gain.setValueAtTime(hum.partial ? 0.5 : 0, now);
      v.filter.type = hum.filter.type;
      v.filter.frequency.setValueAtTime(hum.filter.freq, now);
      v.filter.Q.setValueAtTime(hum.filter.q ?? Math.SQRT1_2, now);
    }
  }

  private releaseLight(v: LightVoice): void {
    v.light = -1;
    const now = this.context.currentTime;
    v.buzz.gain.setTargetAtTime(0, now, 0.05);
    v.crackle.gain.setTargetAtTime(0, now, 0.05);
  }

  // --- helpers ----------------------------------------------------------------------------------

  private applyAmbienceLevel(immediate: boolean): void {
    const level = T.ambienceLevel * this.volumes.ambience * (this.menu ? T.menuDuck : 1);
    for (const g of [this.ambBus, this.ambRevIn, this.ambDelIn]) {
      if (immediate) g.gain.value = level;
      else g.gain.setTargetAtTime(level, this.context.currentTime, 0.3);
    }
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

function recipeLevel(r: Recipe): number {
  return r.level;
}

function isRealtime(ctx: BaseAudioContext): ctx is AudioContext {
  return typeof (ctx as AudioContext).suspend === 'function' && !('startRendering' in ctx);
}

function stopSafely(s: AudioScheduledSourceNode | null): void {
  if (!s) return;
  try {
    s.stop();
  } catch {
    // never started or already stopped
  }
  try {
    s.disconnect();
  } catch {
    // already disconnected
  }
}

function hashName(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Transparent below 0.8, soft knee to 1: a last guard after the limiter. */
function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 2048;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    c[i] = a < 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2));
  }
  return c;
}
