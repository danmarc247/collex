/** One graph for live and offline audio. boot.ts supplies Tone and ZzFX. */
import type { SimEvent } from '../../shared/protocol';
import type { BossPhase, LevelLight, TensionBand, Theme } from '../../shared/worldVocab';
import type { TierName } from '../quality';
import { AmbienceVoices } from './ambienceVoices';
import type { AudioEngine, AudioMix, AudioVolumes, ListenerState } from './api';
import { AudioGraph, type LimiterPort } from './audioGraph';
import { createDialogueVoice } from './dialogueVoice';
import { EffectDirector } from './effects/director';
import { type Bus, busFor, effectLevelFor, staysDry, wetFor } from './effects/state';
import { warningBand, warningLift } from './effects/warningBands.data';
import { createHeavyCue } from './heavyCue';
import { LayerMixer } from './layerMixer';
import * as L from './layers';
import { createMixScratch, smoothCharacter } from './layers/mix';
import { LightVoices } from './lightVoices';
import { HUB_PLACES } from './placeBeds';
import { buildPrewarmQueue, sectorFor } from './prewarmQueue';
import { readySounds } from './ready';
import type { SampleBank, SampleTake } from './samples/bank';
import { renderPlaceSound, travelBuffers } from './sectorAcoustics';
import * as S from './sounds';
import { pickEventSound, recordingFor } from './sounds/routing';
import { createUiCues, type UiSoundName } from './sounds/uiAndCues';
import { attenuation, clamp01, mulberry32, panFor } from './spatial';
import { isRealtime, resumeSafely, stopSafely } from './stopSafely';
import type { BuildSamples } from './synth';

const T = L.AUDIO_TUNING;

export type { LimiterPort } from './audioGraph';
export interface EngineDeps {
  ctx: BaseAudioContext;
  limiter: LimiterPort;
  /** ZZFX.buildSamples (browser only) and its sample rate (ZZFX.sampleRate). */
  build?: BuildSamples;
  buildRate?: number;
  seed?: number;
  /** Recorded sounds. Whatever it cannot give is played as a generated sound. */
  samples?: SampleBank;
  onDispose?: () => void;
}

const SOUND_RATE_DEFAULT = 44100;
const MIX_INTERVAL_S = 0.05;
const MAX_BURST_PLAYS = 10;
const WARM_CUES_PER_FRAME = 1;
const WARM_BUDGET_MS = 4;

export class AudioEngineCore implements AudioEngine {
  readonly context: BaseAudioContext;
  /** Errors caught inside update/handle/ui (never thrown). */
  errors = 0;
  private _unlocked = false;
  private unlocking: Promise<void> | null = null;
  private disposed = false;
  private paused = false;
  private readonly rnd: () => number;
  private readonly graph: AudioGraph;
  private readonly effects: EffectDirector;
  private heavyCue = createHeavyCue();
  private readonly lights: LightVoices;
  private readonly layers: LayerMixer;
  private readonly scratch = createMixScratch();
  private mixAccum = 0;
  private mixPrimed = false;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly lastTick = new Map<string, number>();
  private readonly frameCount = new Map<string, number>();
  private lastFrameCountTick: number | null = null;
  private sector = 1;
  private prewarm = buildPrewarmQueue(1);
  private volumes: AudioVolumes = { master: 1, effects: 1, ambience: 1 };
  private theme: Theme = 'reference';
  private place: string | undefined;
  private depth = 0;
  private menu = false;
  private entering = false;
  private readonly char: L.ZoneCharacter;
  private lastTensionBand: TensionBand | null = null;
  private lastBossPhase: BossPhase = 1;

  constructor(private readonly deps: EngineDeps) {
    const ctx = deps.ctx;
    this.context = ctx;
    this.rnd = mulberry32(deps.seed ?? 0x5ec7);
    this.char = L.blendCharacter(
      L.zoneWeights({ zones: {}, combat: 0, compliance: 0, friction: 0, menu: false }),
    );
    this.graph = new AudioGraph(ctx, deps.limiter, this.char);
    this.effects = new EffectDirector(this.graph, this.char);
    this.lights = new LightVoices(ctx, this.graph.lightVoices, (l, x, z) =>
      this.play('ballast_tink', l, x, z),
    );
    const { noise, ambBus, ambRevIn, ambDelIn } = this.graph;
    const ambience = new AmbienceVoices({
      context: ctx,
      rnd: this.rnd,
      noise,
      char: this.char,
      ambBus,
      ambRevIn,
      ambDelIn,
    });
    this.layers = new LayerMixer(ambience);
  }

  get musicInput(): AudioNode {
    return this.graph.master;
  }
  get unlocked(): boolean {
    return this._unlocked;
  }
  masterGain(): number {
    return this.graph.master.gain.value;
  }

  async unlock(): Promise<void> {
    if (this.disposed || this._unlocked) return;
    if (this.unlocking) return this.unlocking;
    if (this.paused && isRealtime(this.context) && this.context.state !== 'running') return;
    const awake = isRealtime(this.context) ? resumeSafely(this.context) : Promise.resolve(true);
    this.unlocking = awake.then((ok) => {
      this.unlocking = null;
      if (!ok || this.disposed) return;
      this._unlocked = true;
      this.deps?.samples?.open();
      if (this.paused && isRealtime(this.context) && this.context.state === 'running') {
        return this.context.suspend().catch(() => {
          this.errors++;
        });
      }
    });
    return this.unlocking;
  }

  setVolumes(v: AudioVolumes): void {
    const c = (val: number) => (Number.isFinite(val) ? clamp01(val) : 0);
    this.volumes = { master: c(v.master), effects: c(v.effects), ambience: c(v.ambience) };
    this.graph.master.gain.value = Math.min(1.0, this.volumes.master);
    this.graph.setEffects(T.effectsLevel * this.volumes.effects);
    this.applyAmbienceLevel(true);
  }
  setScene(theme: Theme, depth: number, lights: readonly LevelLight[], place?: string): void {
    this.theme = theme;
    const next = theme === 'hub' ? (HUB_PLACES[Math.min(depth, 4)] ?? 'projection_sanctuary') : place;
    const nextSector = sectorFor(theme, depth, next);
    if (next !== this.place) travelBuffers(this.buffers, this.prewarm);
    if (nextSector !== this.sector) {
      this.sector = nextSector;
      this.prewarm = buildPrewarmQueue(nextSector, this.buffers);
    }
    this.deps.samples?.enter(nextSector, next);
    this.place = next;
    this.effects.setPlace(next);
    this.depth = depth;
    this.lastTensionBand = null;
    this.lastBossPhase = 1;
    this.frameCount.clear();
    this.lastFrameCountTick = null;
    this.lastTick.clear();
    this.mixAccum = 0;
    this.mixPrimed = false;
    this.lights.setScene(lights);
  }
  /** Makes and loads every sound of the scene set last. Call behind the loading screen. */
  ready(): Promise<void> {
    const make = () => {
      this.warmBuffers(1);
      return this.prewarm.length > 0;
    };
    const parts = { echo: this.graph.warmSteps(), make, samples: this.deps.samples };
    return readySounds(parts, () => this.disposed).catch(() => {
      this.errors++;
    });
  }
  update(listener: ListenerState, mix: AudioMix, dt: number): void {
    this.tick(listener, mix, Math.min(Math.max(dt, 0), 0.25));
  }
  /** Jumps every layer to its target gain (tests and offline measurement). */
  settle(listener: ListenerState, mix: AudioMix): void {
    this.tick(listener, mix, 1000);
  }
  private inactive(): boolean {
    return this.disposed || !this._unlocked || this.paused;
  }
  private tick(listener: ListenerState, mix: AudioMix, dt: number): void {
    if (this.inactive()) return;
    try {
      const now = this.context.currentTime;
      const entering = Boolean(mix.entrance);
      if (this.menu !== mix.menu || this.entering !== entering) {
        if (this.entering !== entering) this.graph.fadeVoices(entering ? T.entrance.voices : 0, now);
        this.menu = mix.menu;
        this.entering = entering;
        this.applyAmbienceLevel(false);
      }
      this.frameCount.delete(S.TENSION_SOUNDS.escalate);
      this.frameCount.delete(S.TENSION_SOUNDS.boss_klaxon);
      this.frameCount.delete('ballast_tink');
      const lightsOff = Boolean(mix.finaleSilence?.emitterOff || mix.storyMood === 'void');
      this.lights.update(listener, dt, now, lightsOff);
      if (mix.combat <= 0.25) {
        if (this.prewarm.length) this.warmBuffers(WARM_CUES_PER_FRAME);
        else this.deps.samples?.warm();
      }

      const force = dt > 10;
      this.mixAccum += dt;
      if (!force && this.mixPrimed && this.mixAccum < MIX_INTERVAL_S) return;
      const stepDt = force ? dt : this.mixAccum;
      this.mixAccum = 0;
      this.mixPrimed = true;
      this.stepAmbience(listener, mix, stepDt, now, force);
    } catch {
      this.errors++;
    }
  }

  private stepAmbience(listener: ListenerState, mix: AudioMix, stepDt: number, now: number, force: boolean) {
    const s = this.scratch;
    const zone = L.THEME_ZONE[this.theme] ?? 'street';
    const targets = L.layerGains(mix, this.depth, zone, this.place, s.targets, s.weights);
    smoothCharacter(this.char, L.blendCharacter(s.weights, s.char), 1 - Math.exp(-stepDt / T.zoneTau));
    this.effects.step(listener, mix, now, force);

    this.layers.step(targets, s.chosen, listener.azimuth, stepDt, now, force);
  }

  handle(events: readonly SimEvent[], listener: ListenerState): void {
    if (this.inactive()) return;
    try {
      if (this.lastFrameCountTick !== listener.tick) {
        this.frameCount.clear();
        this.lastFrameCountTick = listener.tick;
      }
      let plays = 0;
      let bestDrop = 0;
      for (const e of events)
        if (e.type === 'drop' && e.what === 'item') bestDrop = Math.max(bestDrop, e.tier);
      const cap = Math.min(MAX_BURST_PLAYS, T.maxPlaysPerHandle);
      for (const e of events) {
        this.effects.hear(e);
        this.breakUp(e, listener);
        const grade = e.type === 'drop' && e.what === 'item' && e.gear ? e.tier : 0;
        if (grade && bestDrop >= 5 && grade < bestDrop) continue;
        if (plays >= cap && grade < 4 && !((e.type === 'hit' && e.player) || e.type === 'playerDeath'))
          continue;
        const name = pickEventSound(e, S.EVENT_SOUNDS, this.scratch.keys, this.rnd);
        if (!name) continue;
        const pos = grade >= 5 ? undefined : S.eventPosition(e);
        if (this.play(name, listener, pos?.x, pos?.z, S.throwFor(e), S.pitchFor(e), recordingFor(e, name)))
          plays++;
      }
    } catch {
      this.errors++;
    }
  }

  /** A critical hit on the player: its own cue over the plain hit, and the notches run through the mix. */
  private breakUp(e: SimEvent, listener: ListenerState): void {
    const calm = Boolean(listener.reduceFlashing || listener.reducedMotion);
    const cue = this.heavyCue(e, listener.tick, calm);
    if (!cue) return;
    this.effects.sweep(cue.length, this.context.currentTime);
    const take = this.deps.samples?.pick(cue.name);
    if (take) this.start(cue.name, S.SOUNDS[cue.name] as S.SoundDef, take, cue.level, 0, 1, 1);
  }
  setTier(tier: TierName): void {
    this.effects.use(effectLevelFor(tier), this.context.currentTime);
  }
  spot(name: string, x: number, z: number, listener: ListenerState): void {
    if (!this.inactive()) this.play(name, listener, x, z);
  }

  private speech?: ReturnType<typeof createDialogueVoice>;
  dialogueVoice(name: string | null, glyph?: string): void {
    if (!name) {
      this.speech?.(null);
      return;
    }
    if (this.inactive() || !this.volumes.effects || !this.volumes.master) return;
    this.speech ??= createDialogueVoice(this.graph.fxBus);
    this.speech(name, glyph);
  }
  storySfx(name: string): void {
    const id = !this.inactive() ? S.STORY_SFX[name] : undefined;
    if (id) this.play(id, null);
  }
  entrance(name: string): void {
    if (!this.inactive()) this.play(name, null);
  }
  private readonly uiCue = createUiCues();
  ui(name: UiSoundName): void {
    if (this.inactive()) return;
    try {
      const cue = this.uiCue(name, this.context.currentTime, this.frameCount);
      if (cue) this.play(cue, null);
    } catch {
      this.errors++;
    }
  }
  playTensionCue(cue: S.TensionCue, listener: ListenerState | null = null): boolean {
    if (this.inactive() || this.volumes.master <= 0 || this.volumes.effects <= 0) return false;
    const soundName = S.TENSION_SOUNDS[cue];
    if (!soundName) return false;
    try {
      return this.play(soundName, listener, undefined, undefined, cue === 'boss_klaxon' ? 1.5 : 1);
    } catch {
      this.errors++;
      return false;
    }
  }
  notifyTensionState(band: TensionBand, bossPhase: BossPhase = 1, listener: ListenerState | null = null) {
    const cue = S.tensionCueForTransition(this.lastTensionBand, band, this.lastBossPhase, bossPhase);
    this.lastTensionBand = band;
    this.lastBossPhase = bossPhase;
    return cue ? this.playTensionCue(cue, listener) : false;
  }
  setPaused(paused: boolean): void {
    if (this.disposed) return;
    this.paused = paused;
    if (paused) this.speech?.(null);
    const ctx = this.context;
    if (!isRealtime(ctx)) return;
    if (paused) void ctx.suspend().catch(() => this.errors++);
    else if (this._unlocked) void ctx.resume().catch(() => this.errors++);
  }
  debug(): { layers: number; audible: string[]; context: string } {
    return {
      layers: this.layers.size,
      audible: this.layers.audible(),
      context: `${this.context.state} ${this.context.sampleRate}Hz`,
    };
  }
  /** Live node bookkeeping for leak tests. */
  stats(): { layers: number; grains: number; oneShotsBusy: number; buffers: number; persistent: number } {
    const now = this.context.currentTime;
    const oneShotsBusy = this.graph.oneShots.filter((v) => v.busyUntil > now).length;
    return {
      layers: this.layers.size,
      grains: this.layers.grains(),
      oneShotsBusy,
      buffers: this.buffers.size,
      persistent: this.graph.nodeCount,
    };
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._unlocked = false;
    this.speech?.(null);
    this.lastTensionBand = null;
    this.lastBossPhase = 1;
    this.layers.dispose();
    this.graph.dispose();
    this.buffers.clear();
    this.deps.samples?.dispose();
    try {
      this.deps.limiter.dispose();
    } catch {
      this.errors++;
    }
    this.deps.onDispose?.();
  }

  /** Plays a named sound. Returns false when rate-limited, out of range or unknown. */
  play(
    name: string,
    listener: ListenerState | null,
    x?: number,
    z?: number,
    delayThrow = 1,
    pitch = 1,
    recording = name,
  ) {
    const def = S.SOUNDS[name];
    if (!def) return false;
    const tick = listener?.tick ?? 0;
    if (listener !== null && this.lastFrameCountTick !== tick) {
      this.frameCount.clear();
      this.lastFrameCountTick = tick;
    }
    const count = this.frameCount.get(name) ?? 0;
    if (count >= (def.maxPerFrame ?? 4)) return false;
    const last = this.lastTick.get(name);
    const minGap = def.minGapTicks ?? (name === 'splat' || name.startsWith('drop_') ? 2 : 0);
    if (minGap > 0 && last !== undefined && tick >= last && tick - last < minGap) return false;

    let att = 1;
    let pan = 0;
    let bus = busFor(name, false, false, this.graph.effects.level);
    if (listener && x !== undefined && z !== undefined) {
      const dx = x - listener.x;
      const dz = z - listener.z;
      att = attenuation(Math.hypot(dx, dz), 3, def.maxDist ?? T.maxDistance);
      pan = panFor(dx, dz, listener.azimuth);
      if (att > 0.002) bus = busFor(name, true, Boolean(listener.blocked?.(x, z)), this.graph.effects.level);
    }
    if (att <= 0.002) return false;
    const mg = this.graph.master.gain;
    if (mg.value > 1.0 || !Number.isFinite(mg.value)) mg.value = Math.min(1.0, this.volumes.master);
    const take = this.deps.samples?.pick(recording);
    this.start(name, def, take, att, pan, delayThrow, pitch, bus, staysDry(name, listener === null));
    this.frameCount.set(name, count + 1);
    this.lastTick.set(name, tick);
    return true;
  }

  /** For the review place: the generated sound, or one variant of the recording. */
  audition(name: string, variant: number | null): boolean {
    const def = S.SOUNDS[name];
    this.deps.samples?.preview(name);
    const take = variant === null ? undefined : this.deps.samples?.variant(name, variant);
    if (!def || this.inactive() || (variant !== null && !take)) return false;
    this.start(name, def, take, 1, 0, 1, 1);
    return true;
  }

  private start(
    name: string,
    def: S.SoundDef,
    take: SampleTake | undefined,
    att: number,
    pan: number,
    delayThrow: number,
    pitch: number,
    bus: Bus = busFor(name, false, false, this.graph.effects.level),
    dry = staysDry(name),
  ): void {
    const buffer = take?.buffer ?? this.buffer(name, def);
    const level = def.gain * (take?.gain ?? 1);
    const now = this.context.currentTime;
    const voice = this.graph.freeVoice(now);
    stopSafely(voice.src);
    const rate = pitch + (this.rnd() * 2 - 1) * (take?.pitchVar ?? def.pitchVar);
    const src = new AudioBufferSourceNode(this.context, { buffer, playbackRate: rate });
    src.connect(voice.gain);
    this.graph.route(voice, bus);
    const wet = wetFor(att);
    const over = name.startsWith('entrance_') ? T.entrance.level : warningLift(name);
    voice.gain.gain.value = clamp01(Number.isFinite(level) ? level : 0) * clamp01(att) * over;
    voice.pan.pan.value = pan;
    voice.rev.gain.value = dry ? 0 : Math.min(1, def.reverb * wet);
    voice.del.gain.value = dry ? 0 : Math.min(1, def.delay * delayThrow * wet);
    src.onended = () => src.disconnect();
    const band = warningBand(name, take !== undefined);
    const heard = Math.min(1.6, buffer.duration / rate);
    if (band) this.graph.effects.makeRoom(band, heard, this.graph.crowd(now), clamp01(att), now);
    src.start(now);
    voice.src = src;
    voice.busyUntil = now + buffer.duration / rate + 0.02;
  }

  private buffer(name: string, def: S.SoundDef): AudioBuffer {
    let b = this.buffers.get(name);
    if (b) return b;
    const rate = this.deps.buildRate ?? SOUND_RATE_DEFAULT;
    const data = renderPlaceSound(def, rate, name, this.deps.build, this.place);
    b = this.context.createBuffer(1, data.length, rate);
    b.getChannelData(0).set(data);
    this.buffers.set(name, b);
    return b;
  }
  private warmBuffers(maxCues: number, budgetMs = WARM_BUDGET_MS): void {
    if (this.prewarm.length === 0) return;
    const start = performance.now();
    let warmed = 0;
    while (warmed < maxCues && this.prewarm.length > 0) {
      const name = this.prewarm.pop() as string;
      const def = !this.buffers.has(name) ? S.SOUNDS[name] : undefined;
      if (!def) continue;
      this.buffer(name, def);
      if (++warmed >= maxCues || performance.now() - start >= budgetMs) break;
    }
  }
  private applyAmbienceLevel(immediate: boolean): void {
    const duck = Math.min(this.menu ? T.menuDuck : 1, this.entering ? T.entrance.ambience : 1);
    this.graph.setAmbience(T.ambienceLevel * this.volumes.ambience * duck, immediate);
  }
}
