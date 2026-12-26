/** One graph for live and offline audio. boot.ts supplies Tone and ZzFX. */
import type { SimEvent } from '../../shared/protocol';
import type { BossPhase, LevelLight, TensionBand, Theme } from '../../shared/worldVocab';
import { AmbienceVoices, type LayerVoice } from './ambienceVoices';
import type { AudioEngine, AudioMix, AudioVolumes, ListenerState } from './api';
import { AudioGraph, type LimiterPort, type OneShotVoice } from './audioGraph';
import { createDialogueVoice } from './dialogueVoice';
import * as L from './layers';
import { createMixScratch, smoothCharacter } from './layers/mix';
import { LightVoices } from './lightVoices';
import { HUB_PLACES } from './placeAmbience';
import { SECTOR1_BOSS_SOUNDS } from './sector1BossSounds';
import { SECTOR1_ENEMY_SOUNDS } from './sector1EnemySounds';
import { SECTOR2_SOUNDS } from './sector2SoundSets';
import { SECTOR3_SOUNDS } from './sector3SoundSets';
import { SECTOR4_SOUNDS } from './sector4SoundSets';
import { SECTOR5_SOUNDS } from './sector5SoundSets';
import { renderPlaceSound, travelBuffers } from './sectorAcoustics';
import * as S from './sounds';
import { FINALE_SILENCE_SOUNDS } from './sounds/finaleSilence';
import { pickEventSound } from './sounds/routing';
import { createUiCues, type UiSoundName } from './sounds/uiAndCues';
import { attenuation, clamp01, mulberry32, panFor } from './spatial';
import { resumeSafely, stopSafely } from './stopSafely';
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
  onDispose?: () => void;
}

const SOUND_RATE_DEFAULT = 44100;
const MIX_INTERVAL_S = 0.05;
const MAX_BURST_PLAYS = 10;
const WARM_CUES_PER_FRAME = 1;
const WARM_BUDGET_MS = 4;

const SOUND_SECTOR = new Map<string, number>();
for (const [sec, tables] of [
  [1, [SECTOR1_ENEMY_SOUNDS, SECTOR1_BOSS_SOUNDS]],
  [2, [SECTOR2_SOUNDS]],
  [3, [SECTOR3_SOUNDS]],
  [4, [SECTOR4_SOUNDS]],
  [5, [SECTOR5_SOUNDS, FINALE_SILENCE_SOUNDS]],
] as const) {
  for (const tbl of tables) for (const k of Object.keys(tbl)) SOUND_SECTOR.set(k, sec);
}
const SECTOR_PLACES: readonly (readonly string[])[] = [
  ['projection_sanctuary', 'corroded_noir', 'subdeck_media', 'cyanotype_vault'],
  ['hub_foundry', 'sodium_lightbox', 'ferrofluid_forge', 'amber_dew'],
  ['hub_gallery', 'bloom_gallery', 'triptych_monolith', 'polarized_prism'],
  ['hub_bleach', 'white_void', 'schematic_vellum', 'frost_monolith'],
  ['hub_collapse', 'splintered_web', 'astrolabe_abyss', 'synaptic_cortex', 'wet_room_finale'],
];
function sectorFor(theme: Theme, depth: number, place?: string): number {
  const idx = place ? SECTOR_PLACES.findIndex((p) => p.includes(place)) : -1;
  if (idx >= 0) return idx + 1;
  return theme === 'hub' ? Math.min(5, Math.max(1, depth + 1)) : theme === 'foundry' ? 2 : 1;
}
function buildPrewarmQueue(sector: number, cached?: ReadonlyMap<string, AudioBuffer>): string[] {
  const out: string[] = [];
  for (const name of Object.keys(S.SOUNDS)) {
    if (cached?.has(name)) continue;
    const s = SOUND_SECTOR.get(name) ?? (name[0] === 's' && name[2] === '_' ? Number(name[1]) : undefined);
    if (s === undefined || Number.isNaN(s) || s === sector) out.push(name);
  }
  return out;
}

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
  private readonly lights: LightVoices;
  private readonly ambience: AmbienceVoices;
  private readonly voices = new Map<string, LayerVoice>();
  private readonly lastPan = new Map<string, number>();
  private readonly chosen = new Set<string>();
  private readonly scratch = createMixScratch();
  private mixAccum = 0;
  private mixPrimed = false;
  private readonly lastChar = new Float64Array(6).fill(Number.NaN);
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
    this.lights = new LightVoices(ctx, this.graph.lightVoices, (l, x, z) =>
      this.play('ballast_tink', l, x, z),
    );
    const { noise, ambBus, ambRevIn, ambDelIn } = this.graph;
    this.ambience = new AmbienceVoices({
      context: ctx,
      rnd: this.rnd,
      noise,
      char: this.char,
      ambBus,
      ambRevIn,
      ambDelIn,
    });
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
    if (this.paused && isRealtime(this.context) && this.context.state !== 'running') return;
    const awake = isRealtime(this.context) ? resumeSafely(this.context) : Promise.resolve(true);
    this.unlocking ??= awake.then((ok) => {
      if (ok && !this.disposed) this._unlocked = true;
      this.unlocking = null;
    });
    return this.unlocking;
  }

  setVolumes(v: AudioVolumes): void {
    const c = (val: number) => (Number.isFinite(val) ? clamp01(val) : 0);
    this.volumes = { master: c(v.master), effects: c(v.effects), ambience: c(v.ambience) };
    this.graph.master.gain.value = Math.min(1.0, this.volumes.master);
    const fx = T.effectsLevel * this.volumes.effects;
    this.graph.fxBus.gain.value = this.graph.fxRevIn.gain.value = this.graph.fxDelIn.gain.value = fx;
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
    this.place = next;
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
      if (this.menu !== mix.menu) {
        this.menu = mix.menu;
        this.applyAmbienceLevel(false);
      }
      this.frameCount.delete(S.TENSION_SOUNDS.escalate);
      this.frameCount.delete(S.TENSION_SOUNDS.boss_klaxon);
      this.frameCount.delete('ballast_tink');
      const lightsOff = Boolean(mix.finaleSilence?.emitterOff || mix.storyMood === 'void');
      this.lights.update(listener, dt, now, lightsOff);
      if (mix.combat <= 0.25) this.warmBuffers(WARM_CUES_PER_FRAME);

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

  private dropVoice(id: string, v: LayerVoice): void {
    this.ambience.stopLayer(v);
    this.voices.delete(id);
    this.lastPan.delete(id);
  }

  private stepAmbience(listener: ListenerState, mix: AudioMix, stepDt: number, now: number, force: boolean) {
    const s = this.scratch;
    const zone = L.THEME_ZONE[this.theme] ?? 'street';
    const targets = L.layerGains(mix, this.depth, zone, this.place, s.targets, s.weights);
    const chosen = this.chosen;
    chosen.clear();
    const top = L.chooseRunning(targets, T.maxLayers, s.chosen);
    for (let i = 0; i < top.length; i++) chosen.add(top[i] as string);
    const k = 1 - Math.exp(-stepDt / T.layerTau);

    smoothCharacter(this.char, L.blendCharacter(s.weights, s.char), 1 - Math.exp(-stepDt / T.zoneTau));
    const c = this.char;
    this.setChar(0, this.graph.hallWet.gain, c.hall, now, 0.1, force);
    this.setChar(1, this.graph.roomWet.gain, c.room, now, 0.1, force);
    this.setChar(2, this.graph.hallPre.delayTime, c.preDelay, now, 0.2, force);
    this.setChar(3, this.graph.hallMetal.gain, c.metal, now, 0.2, force);
    this.setChar(4, this.graph.delayOut.gain, c.delay * 0.6, now, 0.1, force);
    const fbWant = T.delay.feedback + 0.12 * c.delay;
    if (force || !(Math.abs(fbWant - (this.lastChar[5] as number)) <= 1e-4)) {
      this.lastChar[5] = fbWant;
      for (const fb of this.graph.delayFb) fb.gain.setTargetAtTime(fbWant, now, 0.2);
    }

    for (const def of L.LAYERS) {
      const target = chosen.has(def.id) ? (targets[def.id] ?? 0) : 0;
      let v = this.voices.get(def.id);
      if (!v) {
        if (target <= 0) continue;
        v = this.ambience.startLayer(def, now);
        this.voices.set(def.id, v);
      }
      v.current += (target - v.current) * k;
      if (target === 0 && v.current < T.silent) {
        this.dropVoice(def.id, v);
        continue;
      }
      if (Math.abs(v.current - v.applied) > 1e-4 || force) {
        v.applied = v.current;
        v.out.gain.setTargetAtTime(v.current * def.recipe.level, now, force ? 0.001 : 0.05);
      }
      if (v.panner && def.bearing !== undefined) {
        const pan = panFor(Math.cos(def.bearing) * 10, Math.sin(def.bearing) * 10, listener.azimuth);
        const lp = this.lastPan.get(def.id);
        if (force || lp === undefined || Math.abs(pan - lp) > 1e-4) {
          this.lastPan.set(def.id, pan);
          v.panner.pan.setTargetAtTime(pan, now, 0.1);
        }
      }
      if (def.recipe.kind === 'grains') this.ambience.scheduleGrains(v, def.recipe, now);
    }
    if (this.voices.size > T.maxLayers + 6) {
      const drop = [...this.voices.values()]
        .filter((v) => !chosen.has(v.def.id))
        .sort((a, b) => a.current - b.current);
      for (let i = 0; i < Math.min(drop.length, this.voices.size - T.maxLayers - 6); i++) {
        const v = drop[i];
        if (v) this.dropVoice(v.def.id, v);
      }
    }
  }

  handle(events: readonly SimEvent[], listener: ListenerState): void {
    if (this.inactive()) return;
    try {
      if (this.lastFrameCountTick !== listener.tick) {
        this.frameCount.clear();
        this.lastFrameCountTick = listener.tick;
      }
      let plays = 0;
      const cap = Math.min(MAX_BURST_PLAYS, T.maxPlaysPerHandle);
      for (const e of events) {
        if (plays >= cap && !((e.type === 'hit' && e.player) || e.type === 'playerDeath')) continue;
        const name = pickEventSound(e, S.EVENT_SOUNDS, this.scratch.keys, this.rnd);
        if (!name) continue;
        const pos = S.eventPosition(e);
        if (this.play(name, listener, pos?.x, pos?.z, S.throwFor(e), S.pitchFor(e))) plays++;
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
    if (this.inactive() || !this.volumes.effects || !this.volumes.master) return;
    this.speech ??= createDialogueVoice(this.graph.fxBus);
    this.speech(name, glyph);
  }
  storySfx(name: string): void {
    const id = !this.inactive() ? S.STORY_SFX[name] : undefined;
    if (id) this.play(id, null);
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
    const oneShotsBusy = this.graph.oneShots.filter((v) => v.busyUntil > now).length;
    return {
      layers: this.voices.size,
      grains,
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
    for (const v of this.voices.values()) this.ambience.stopLayer(v);
    this.voices.clear();
    this.lastPan.clear();
    this.graph.dispose();
    this.buffers.clear();
    try {
      this.deps.limiter.dispose();
    } catch {
      this.errors++;
    }
    this.deps.onDispose?.();
  }

  /** Plays a named sound. Returns false when rate-limited, out of range or unknown. */
  play(name: string, listener: ListenerState | null, x?: number, z?: number, delayThrow = 1, pitch = 1) {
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
    if (listener && x !== undefined && z !== undefined) {
      const dx = x - listener.x;
      const dz = z - listener.z;
      att = attenuation(Math.hypot(dx, dz), 3, def.maxDist ?? T.maxDistance);
      pan = panFor(dx, dz, listener.azimuth);
    }
    if (att <= 0.002) return false;
    const mg = this.graph.master.gain;
    if (mg.value > 1.0 || !Number.isFinite(mg.value)) mg.value = Math.min(1.0, this.volumes.master);
    const buffer = this.buffer(name, def);
    const now = this.context.currentTime;
    const voice = this.freeVoice(now);
    stopSafely(voice.src);
    const rate = pitch + (this.rnd() * 2 - 1) * def.pitchVar;
    const src = new AudioBufferSourceNode(this.context, { buffer, playbackRate: rate });
    src.connect(voice.gain);
    const wet = 1 + (1 - att) * 0.6;
    voice.gain.gain.value =
      Math.min(1.0, Math.max(0, Number.isFinite(def.gain) ? def.gain : 0)) * clamp01(att);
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
  private setChar(i: number, param: AudioParam, want: number, now: number, tau: number, force: boolean) {
    if (!force && Math.abs(want - (this.lastChar[i] as number)) <= 1e-4) return;
    this.lastChar[i] = want;
    param.setTargetAtTime(want, now, tau);
  }
  private applyAmbienceLevel(immediate: boolean): void {
    const level = T.ambienceLevel * this.volumes.ambience * (this.menu ? T.menuDuck : 1);
    for (const g of [this.graph.ambBus, this.graph.ambRevIn, this.graph.ambDelIn]) {
      if (immediate) g.gain.value = level;
      else g.gain.setTargetAtTime(level, this.context.currentTime, 0.3);
    }
  }
}

const isRealtime = (ctx: BaseAudioContext): ctx is AudioContext =>
  typeof (ctx as AudioContext).suspend === 'function' && !('startRendering' in ctx);
