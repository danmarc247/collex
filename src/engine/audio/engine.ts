/** One graph for live and offline audio. boot.ts supplies Tone and ZzFX. */
import type { SimEvent } from '../../shared/protocol';
import type { BossPhase, LevelLight, TensionBand, Theme, Zone } from '../../shared/worldVocab';
import type { AudioEngine, AudioMix, AudioVolumes, ListenerState } from './api';
import { AudioGraph, type LimiterPort, type OneShotVoice } from './audioGraph';
import { createDialogueVoice } from './dialogueVoice';
import type { ZoneCharacter } from './layers';
import {
  blendCharacter,
  chooseRunning,
  LAYERS,
  layerGains,
  AUDIO_TUNING as T,
  THEME_ZONE,
  zoneWeights,
} from './layers';
import { LightVoices } from './lightVoices';
import { HUB_PLACES } from './placeAmbience';
import { renderPlaceSound, travelBuffers } from './sectorAcoustics';
import type { SoundDef, TensionCue } from './sounds';
import {
  EVENT_SOUNDS,
  eventKeys,
  eventPosition,
  pitchFor,
  SOUNDS,
  TENSION_SOUNDS,
  tensionCueForTransition,
  throwFor,
} from './sounds';
import { attenuation, clamp01, mulberry32, panFor } from './spatial';
import type { BuildSamples } from './synth';
import { createUiCues, type UiSoundName } from './uiCues';

export type { LimiterPort } from './audioGraph';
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

import { AmbienceVoices, type LayerVoice } from './ambienceVoices';
import { stopSafely } from './stopSafely';

const SOUND_RATE_DEFAULT = 44100;

export class AudioEngineCore implements AudioEngine {
  readonly context: BaseAudioContext;
  /** Errors caught inside update/handle/ui (never thrown). */
  errors = 0;
  private _unlocked = false;
  private unlocking: Promise<void> | null = null;
  private disposed = false;
  private paused = false;
  private readonly deps: EngineDeps;
  private readonly rnd: () => number;

  private readonly graph: AudioGraph;
  private readonly lights: LightVoices;
  private readonly ambience: AmbienceVoices;
  private readonly voices = new Map<string, LayerVoice>();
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
  private menu = false;
  private readonly char: ZoneCharacter;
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

    this.graph = new AudioGraph(ctx, deps.limiter, this.char);
    this.lights = new LightVoices(ctx, this.graph.lightVoices, (listener, x, z) =>
      this.play('ballast_tink', listener, x, z),
    );
    this.ambience = new AmbienceVoices({
      context: ctx,
      rnd: this.rnd,
      noise: this.graph.noise,
      char: this.char,
      ambBus: this.graph.ambBus,
      ambRevIn: this.graph.ambRevIn,
      ambDelIn: this.graph.ambDelIn,
    });
    this.prewarm = Object.keys(SOUNDS);
  }

  get musicInput(): AudioNode {
    return this.graph.master;
  }

  get unlocked(): boolean {
    return this._unlocked;
  }

  async unlock(): Promise<void> {
    if (this.disposed || this._unlocked) return;
    if (this.unlocking) return this.unlocking;
    const ctx = this.context;
    if (!isRealtime(ctx) || ctx.state === 'running') {
      this._unlocked = true;
      return;
    }
    if (this.paused) return;
    this.unlocking = ctx
      .resume()
      .then(() => {
        if (!this.disposed && ctx.state === 'running') this._unlocked = true;
      })
      .catch(() => {
        // Autoplay policy or faulted audio device: stay locked and retry on next gesture.
      })
      .finally(() => {
        this.unlocking = null;
      });
    return this.unlocking;
  }

  setVolumes(v: AudioVolumes): void {
    const clampGain = (val: number) => (Number.isFinite(val) ? clamp01(val) : 0);
    this.volumes = {
      master: clampGain(v.master),
      effects: clampGain(v.effects),
      ambience: clampGain(v.ambience),
    };
    this.graph.master.gain.value = Math.min(1.0, this.volumes.master);
    const fx = T.effectsLevel * this.volumes.effects;
    this.graph.fxBus.gain.value = fx;
    this.graph.fxRevIn.gain.value = fx;
    this.graph.fxDelIn.gain.value = fx;
    this.applyAmbienceLevel(true);
  }

  /** Current master gain value (for tests and the settings screen). */
  masterGain(): number {
    return this.graph.master.gain.value;
  }

  setScene(theme: Theme, depth: number, lights: readonly LevelLight[], place?: string): void {
    this.theme = theme;
    const next = theme === 'hub' ? (HUB_PLACES[Math.min(depth, 4)] ?? 'projection_sanctuary') : place;
    if (next !== this.place) travelBuffers(this.buffers, this.prewarm);
    this.place = next;
    this.depth = depth;
    this.lastTensionBand = null;
    this.lastBossPhase = 1;
    this.frameCount.clear();
    this.lastFrameCountTick = null;
    this.lastTick.clear();
    this.lights.setScene(lights);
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
      this.graph.hallWet.gain.setTargetAtTime(c.hall, now, 0.1);
      this.graph.roomWet.gain.setTargetAtTime(c.room, now, 0.1);
      this.graph.hallPre.delayTime.setTargetAtTime(c.preDelay, now, 0.2);
      this.graph.hallMetal.gain.setTargetAtTime(c.metal, now, 0.2);
      this.graph.delayOut.gain.setTargetAtTime(c.delay * 0.6, now, 0.1);
      for (const fb of this.graph.delayFb)
        fb.gain.setTargetAtTime(T.delay.feedback + 0.12 * c.delay, now, 0.2);

      if (this.menu !== mix.menu) {
        this.menu = mix.menu;
        this.applyAmbienceLevel(false);
      }

      for (const def of LAYERS) {
        const target = chosen.has(def.id) ? (targets[def.id] ?? 0) : 0;
        let v = this.voices.get(def.id);
        if (!v) {
          if (target <= 0) continue;
          v = this.ambience.startLayer(def, now);
          this.voices.set(def.id, v);
        }
        v.current += (target - v.current) * k;
        if (target === 0 && v.current < T.silent) {
          this.ambience.stopLayer(v);
          this.voices.delete(def.id);
          continue;
        }
        if (Math.abs(v.current - v.applied) > 1e-4 || dt > 10) {
          v.applied = v.current;
          v.out.gain.setTargetAtTime(v.current * def.recipe.level, now, dt > 10 ? 0.001 : 0.05);
        }
        if (v.panner && def.bearing !== undefined) {
          v.panner.pan.setTargetAtTime(
            panFor(Math.cos(def.bearing) * 10, Math.sin(def.bearing) * 10, listener.azimuth),
            now,
            0.1,
          );
        }
        if (def.recipe.kind === 'grains') this.ambience.scheduleGrains(v, def.recipe, now);
      }
      // Hard cap while layers fade out.
      if (this.voices.size > T.maxLayers + 6) {
        const extra = [...this.voices.values()]
          .filter((v) => !chosen.has(v.def.id))
          .sort((a, b) => a.current - b.current)
          .slice(0, this.voices.size - T.maxLayers - 6);
        for (const v of extra) {
          this.ambience.stopLayer(v);
          this.voices.delete(v.def.id);
        }
      }

      this.frameCount.delete(TENSION_SOUNDS.escalate);
      this.frameCount.delete(TENSION_SOUNDS.boss_klaxon);
      // Tinks are limited per update, independently of handle()'s per-frame counter.
      this.frameCount.delete('ballast_tink');
      this.lights.update(listener, dt, now);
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
        if (this.play(name, listener, pos?.x, pos?.z, throwFor(e), pitchFor(e))) plays++;
      }
    } catch {
      this.errors++;
    }
  }

  private speech?: ReturnType<typeof createDialogueVoice>;
  dialogueVoice(name: string | null, glyph?: string): void {
    if (!name) {
      this.speech?.(null);
      return;
    }
    if (this.disposed || !this._unlocked || this.paused || !this.volumes.effects || !this.volumes.master)
      return;
    this.speech ??= createDialogueVoice(this.graph.fxBus);
    this.speech(name, glyph);
  }

  private readonly uiCue = createUiCues();
  ui(name: UiSoundName): void {
    if (this.disposed || !this._unlocked || this.paused) return;
    try {
      const cue = this.uiCue(name, this.context.currentTime, this.frameCount);
      if (cue) this.play(cue, null);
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
    if (paused) this.speech?.(null);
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
      oneShotsBusy: this.graph.oneShots.filter((v) => v.busyUntil > now).length,
      buffers: this.buffers.size,
      persistent: this.graph.nodeCount,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.speech?.(null);
    this._unlocked = false;
    this.lastTensionBand = null;
    this.lastBossPhase = 1;
    for (const v of this.voices.values()) this.ambience.stopLayer(v);
    this.voices.clear();
    this.graph.dispose();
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
  play(
    name: string,
    listener: ListenerState | null,
    x?: number,
    z?: number,
    delayThrow = 1,
    pitch = 1,
  ): boolean {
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
    if (this.graph.master.gain.value > 1.0 || !Number.isFinite(this.graph.master.gain.value)) {
      this.graph.master.gain.value = Math.min(1.0, this.volumes.master);
    }
    const buffer = this.buffer(name, def);
    const now = this.context.currentTime;
    const voice = this.freeVoice(now);
    stopSafely(voice.src);
    const rate = pitch + (this.rnd() * 2 - 1) * def.pitchVar;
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
    let best = this.graph.oneShots[0] as OneShotVoice;
    for (const v of this.graph.oneShots) {
      if (v.busyUntil <= now) return v;
      if (v.busyUntil < best.busyUntil) best = v;
    }
    return best;
  }

  private buffer(name: string, def: SoundDef): AudioBuffer {
    let b = this.buffers.get(name);
    if (b) return b;
    const rate = this.deps.buildRate ?? SOUND_RATE_DEFAULT;
    const data = renderPlaceSound(def, rate, name, this.deps.build, this.place);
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

  // --- helpers ----------------------------------------------------------------------------------

  private applyAmbienceLevel(immediate: boolean): void {
    const level = T.ambienceLevel * this.volumes.ambience * (this.menu ? T.menuDuck : 1);
    for (const g of [this.graph.ambBus, this.graph.ambRevIn, this.graph.ambDelIn]) {
      if (immediate) g.gain.value = level;
      else g.gain.setTargetAtTime(level, this.context.currentTime, 0.3);
    }
  }
}

function isRealtime(ctx: BaseAudioContext): ctx is AudioContext {
  return typeof (ctx as AudioContext).suspend === 'function' && !('startRendering' in ctx);
}
