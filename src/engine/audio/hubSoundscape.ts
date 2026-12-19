/**
 * Outpost-04 (`projection_sanctuary`) spatial hub soundscape, flicker-audio coupling,
 * mechanical/UI foley synthesis, and conversation/overlay ducking controller.
 *
 * Pure WebAudio procedural/foley synthesis only — zero music, zero `tone`, zero `zzfx`.
 * All pure math and offline buffer synthesis run safely in Node without `AudioContext`.
 */
import { type Flicker, flickerLevel } from '../flicker';
import { clamp01, mulberry32, panFor } from './spatial';

/** The 5 Outpost-04 (`projection_sanctuary`) acoustic zones. */
export const HUB_ZONE_IDS = [
  'rotunda_hum',
  'skylight_rain',
  'conduit_water',
  'gaffer_buzz',
  'gate_resonance',
] as const;

export type HubZoneId = (typeof HUB_ZONE_IDS)[number];

export type HubZoneWeights = Record<HubZoneId, number>;

export interface HubAcousticZoneSpec {
  readonly id: HubZoneId;
  /** World-space anchor X in Outpost-04 (`projection_sanctuary`, 48x36). */
  readonly x: number;
  /** World-space anchor Z in Outpost-04 (`projection_sanctuary`, 48x36). */
  readonly z: number;
  /** Radius inside which the zone reaches full raw presence. */
  readonly coreRadius: number;
  /** Distance at which the zone smoothly attenuates to 0. */
  readonly maxRadius: number;
  /** Shared reverb send level (0..1). */
  readonly reverbSend: number;
  /** Shared delay send level (0..1). */
  readonly delaySend: number;
  /** Dominant emitter recipe kind (no musical notes/chords). */
  readonly kind: 'hum' | 'rain' | 'water' | 'buzz' | 'resonance';
  /** Base frequencies (Hz) for tonal/resonant components, if any. */
  readonly freqs: readonly number[];
  /** Filter center frequency (Hz) for noise-bed components. */
  readonly filterFreq: number;
  /** Filter Q for noise-bed components. */
  readonly filterQ: number;
}

/**
 * Spatial acoustic anchors aligned with `PROJECTION_SANCTUARY` (`src/sim/level/hubs/projection_sanctuary.ts`):
 * - `rotunda_hum`: Central rotunda generator / projection ring (`@` at 23.5, 17.5)
 * - `skylight_rain`: Northern atrium skylight above vending concourse (23.5, 5.5)
 * - `conduit_water`: Flooded cyan conduit channel west of rotunda (10.5, 17.5)
 * - `gaffer_buzz`: Gaffer bench & optics cart in south arm (`2` at 23.5, 32.5)
 * - `gate_resonance`: Eastern Warp Gate causeway (`7` at 44.5, 17.5)
 */
export const HUB_ACOUSTIC_ZONES: Readonly<Record<HubZoneId, HubAcousticZoneSpec>> = {
  rotunda_hum: {
    id: 'rotunda_hum',
    x: 23.5,
    z: 17.5,
    coreRadius: 1.5,
    maxRadius: 16,
    reverbSend: 0.35,
    delaySend: 0.1,
    kind: 'hum',
    freqs: [55, 110],
    filterFreq: 160,
    filterQ: 0.9,
  },
  skylight_rain: {
    id: 'skylight_rain',
    x: 23.5,
    z: 5.5,
    coreRadius: 2.0,
    maxRadius: 11.5,
    reverbSend: 0.72,
    delaySend: 0.18,
    kind: 'rain',
    freqs: [],
    filterFreq: 2100,
    filterQ: 0.75,
  },
  conduit_water: {
    id: 'conduit_water',
    x: 10.5,
    z: 17.5,
    coreRadius: 2.0,
    maxRadius: 11,
    reverbSend: 0.55,
    delaySend: 0.32,
    kind: 'water',
    freqs: [],
    filterFreq: 1150,
    filterQ: 1.4,
  },
  gaffer_buzz: {
    id: 'gaffer_buzz',
    x: 23.5,
    z: 32.5,
    coreRadius: 2.0,
    maxRadius: 11.5,
    reverbSend: 0.25,
    delaySend: 0.12,
    kind: 'buzz',
    freqs: [60, 180],
    filterFreq: 680,
    filterQ: 1.8,
  },
  gate_resonance: {
    id: 'gate_resonance',
    x: 44.5,
    z: 17.5,
    coreRadius: 2.5,
    maxRadius: 16,
    reverbSend: 0.65,
    delaySend: 0.45,
    kind: 'resonance',
    freqs: [42, 84],
    filterFreq: 210,
    filterQ: 1.2,
  },
};

/** Target loudness headroom from GAME.md: -18 LUFS integrated, true peak <= -1.5 dB. */
export const HUB_TARGET_LUFS = -18;
export const HUB_TRUE_PEAK_DB = -1.5;
export const HUB_GAIN_CEILING_LINEAR = 10 ** (HUB_TARGET_LUFS / 20);

/** Ducking constants: -6 dB over 200 ms. */
export const HUB_DUCK_DB = -6;
export const HUB_DUCK_GAIN = 10 ** (HUB_DUCK_DB / 20);
export const HUB_DUCK_RAMP_MS = 200;

/** Maximum continuous ballast buzz linear weight relative to flicker intensity. */
export const HUB_BALLAST_BUZZ_SCALE = 0.35;

/** Smooth cubic falloff in [0, 1]: 1 inside `coreRadius`, 0 at/beyond `maxRadius`. */
function smoothDistanceWeight(distance: number, coreRadius: number, maxRadius: number): number {
  if (!Number.isFinite(distance) || distance < 0) return 0;
  if (distance >= maxRadius) return 0;
  if (distance <= coreRadius) return 1;
  const span = Math.max(1e-6, maxRadius - coreRadius);
  const t = clamp01((maxRadius - distance) / span);
  return t * t * (3 - 2 * t);
}

/**
 * Pure deterministic zone-weight mixer for Outpost-04's 5 acoustic zones.
 *
 * Returns smooth distance-weighted gains in [0, 1] normalized so the total sum
 * never exceeds 1.0 (guaranteeing bounded headroom when combined with `HUB_GAIN_CEILING_LINEAR`).
 */
export function computeHubZoneWeights(x: number, z: number): HubZoneWeights {
  const weights: HubZoneWeights = {
    rotunda_hum: 0,
    skylight_rain: 0,
    conduit_water: 0,
    gaffer_buzz: 0,
    gate_resonance: 0,
  };
  if (!Number.isFinite(x) || !Number.isFinite(z)) return weights;

  let sum = 0;
  for (const id of HUB_ZONE_IDS) {
    const zone = HUB_ACOUSTIC_ZONES[id];
    const d = Math.hypot(x - zone.x, z - zone.z);
    const w = smoothDistanceWeight(d, zone.coreRadius, zone.maxRadius);
    weights[id] = w;
    sum += w;
  }

  if (sum > 1) {
    for (const id of HUB_ZONE_IDS) {
      weights[id] /= sum;
    }
  }

  return weights;
}

/**
 * Scales normalized zone weights by the `-18 LUFS` linear gain ceiling so stacked
 * emitters preserve target headroom.
 */
export function computeHubEmitterGains(x: number, z: number, duckGain = 1): HubZoneWeights {
  const weights = computeHubZoneWeights(x, z);
  const safeDuck = Number.isFinite(duckGain) ? clamp01(duckGain) : 1;
  const scale = HUB_GAIN_CEILING_LINEAR * safeDuck;
  return {
    rotunda_hum: weights.rotunda_hum * scale,
    skylight_rain: weights.skylight_rain * scale,
    conduit_water: weights.conduit_water * scale,
    gaffer_buzz: weights.gaffer_buzz * scale,
    gate_resonance: weights.gate_resonance * scale,
  };
}

export type BallastCueKind = 'none' | 'ignition' | 'dropout' | 'dip';

export interface BallastCue {
  /** True on a sharp flicker ignition, dropout, or dip that should play a ballast click. */
  readonly triggerClick: boolean;
  /** Transition classification for the click cue. */
  readonly kind: BallastCueKind;
  /** Ballast click transient gain (0..1). */
  readonly clickGain: number;
  /** Continuous electrical ballast buzz gain (0..1), proportional to `nextIntensity`. */
  readonly buzzGain: number;
  /** Micro-arc crackle gain (0..1) during jittering/transitional flicker states. */
  readonly crackleGain: number;
}

const sanitizeUnit = (v: number): number => (Number.isFinite(v) ? clamp01(v) : 0);

/**
 * Couples `flicker.ts` intensity transitions to synchronized ballast click and
 * continuous micro-buzz audio cues.
 */
export function flickerToBallastCue(prevIntensity: number, nextIntensity: number): BallastCue {
  const prev = sanitizeUnit(prevIntensity);
  const next = sanitizeUnit(nextIntensity);
  const delta = next - prev;
  const absDelta = Math.abs(delta);

  let kind: BallastCueKind = 'none';
  let triggerClick = false;

  // Threshold 0.6 mirrors `flickerStruck` in `src/engine/flicker.ts`; require >= 0.15 step
  // so smooth `pulse` sine waves do not falsely fire ballast clicks.
  if (prev <= 0.6 && next > 0.6 && absDelta >= 0.15) {
    kind = 'ignition';
    triggerClick = true;
  } else if (prev > 0.6 && next <= 0.6 && absDelta >= 0.15) {
    kind = 'dropout';
    triggerClick = true;
  } else if (absDelta >= 0.25) {
    kind = 'dip';
    triggerClick = true;
  }

  const clickGain = triggerClick ? clamp01(0.45 + 0.55 * absDelta) : 0;
  const buzzGain = clamp01(next * HUB_BALLAST_BUZZ_SCALE);
  const instability = next > 0 && next < 0.95 ? (1 - next) * 0.25 : 0;
  const crackleGain = clamp01(absDelta * 0.8 + instability);

  return {
    triggerClick,
    kind,
    clickGain,
    buzzGain,
    crackleGain,
  };
}

/** Detects `?test=1` safely across browser and headless Node environments. */
export function detectTestMode(explicit?: boolean): boolean {
  if (explicit !== undefined) return explicit;
  const search = (globalThis as { location?: { search?: string } }).location?.search;
  if (typeof search !== 'string' || search.length === 0) return false;
  return new URLSearchParams(search).get('test') === '1';
}

export interface DuckingOptions {
  currentGain?: number;
  testMode?: boolean;
}

/**
 * Conversation & modal overlay ducking controller.
 *
 * Smoothly ramps between `1.0` and `-6 dB` (`HUB_DUCK_GAIN ≈ 0.5012`) over `200 ms`.
 * - 2-argument call `(overlayOpen, dtMs)`: computes the gain after `dtMs` elapsed since state change.
 * - 3/4-argument call `(overlayOpen, dtMs, currentGain, testMode)` or options object: steps from `currentGain`.
 * - In `?test=1` mute mode (`testMode === true`), snaps instantaneously to the target gain.
 */
export function computeDuckingGain(
  overlayOpen: boolean,
  dtMs: number,
  currentOrOpts?: number | DuckingOptions,
  testModeArg?: boolean,
): number {
  const opts: DuckingOptions =
    typeof currentOrOpts === 'object' && currentOrOpts !== null
      ? currentOrOpts
      : { currentGain: currentOrOpts, testMode: testModeArg };

  const target = overlayOpen ? HUB_DUCK_GAIN : 1;
  const isTest = detectTestMode(opts.testMode);
  if (isTest) return target;

  const safeDt = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  if (opts.currentGain === undefined) {
    const t = clamp01(safeDt / HUB_DUCK_RAMP_MS);
    return overlayOpen ? 1 + (HUB_DUCK_GAIN - 1) * t : HUB_DUCK_GAIN + (1 - HUB_DUCK_GAIN) * t;
  }

  const current = Number.isFinite(opts.currentGain)
    ? clamp01(opts.currentGain)
    : overlayOpen
      ? 1
      : HUB_DUCK_GAIN;
  const maxStep = ((1 - HUB_DUCK_GAIN) * safeDt) / HUB_DUCK_RAMP_MS;
  const diff = target - current;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

export type HubFoleyKind =
  'terminal_click' | 'mechanical_relay' | 'locker_latch' | 'calibration_servo' | 'ballast_click';

export interface HubFoleySpec {
  readonly id: HubFoleyKind;
  readonly durSec: number;
  readonly attackSec: number;
  readonly releaseSec: number;
  readonly filterType: 'bandpass' | 'highpass' | 'lowpass';
  readonly filterFreq: number;
  readonly sweepRatio: number;
  readonly q: number;
  readonly gain: number;
  readonly secondImpulseAtSec?: number;
  readonly reverbSend: number;
  readonly delaySend: number;
}

/**
 * Pure filtered-noise / foley definitions for Outpost-04 stations and UI.
 * Zero musical notes, zero harsh raw oscillator blips.
 */
export const HUB_FOLEY_SPECS: Readonly<Record<HubFoleyKind, HubFoleySpec>> = {
  terminal_click: {
    id: 'terminal_click',
    durSec: 0.032,
    attackSec: 0.001,
    releaseSec: 0.028,
    filterType: 'bandpass',
    filterFreq: 2400,
    sweepRatio: 0.65,
    q: 2.2,
    gain: 0.55,
    reverbSend: 0.08,
    delaySend: 0.02,
  },
  mechanical_relay: {
    id: 'mechanical_relay',
    durSec: 0.065,
    attackSec: 0.001,
    releaseSec: 0.035,
    filterType: 'bandpass',
    filterFreq: 1650,
    sweepRatio: 0.75,
    q: 2.6,
    gain: 0.62,
    secondImpulseAtSec: 0.018,
    reverbSend: 0.14,
    delaySend: 0.04,
  },
  locker_latch: {
    id: 'locker_latch',
    durSec: 0.14,
    attackSec: 0.002,
    releaseSec: 0.095,
    filterType: 'bandpass',
    filterFreq: 980,
    sweepRatio: 1.45,
    q: 1.9,
    gain: 0.68,
    secondImpulseAtSec: 0.038,
    reverbSend: 0.24,
    delaySend: 0.08,
  },
  calibration_servo: {
    id: 'calibration_servo',
    durSec: 0.18,
    attackSec: 0.004,
    releaseSec: 0.12,
    filterType: 'bandpass',
    filterFreq: 1320,
    sweepRatio: 1.35,
    q: 3.1,
    gain: 0.5,
    secondImpulseAtSec: 0.11,
    reverbSend: 0.2,
    delaySend: 0.06,
  },
  ballast_click: {
    id: 'ballast_click',
    durSec: 0.042,
    attackSec: 0.0008,
    releaseSec: 0.036,
    filterType: 'highpass',
    filterFreq: 2800,
    sweepRatio: 0.6,
    q: 1.4,
    gain: 0.45,
    reverbSend: 0.35,
    delaySend: 0.12,
  },
};

function biquadCoeffs(
  type: 'bandpass' | 'highpass' | 'lowpass',
  freq: number,
  q: number,
  sampleRate: number,
): [number, number, number, number, number] {
  const clampedFreq = Math.max(20, Math.min(freq, sampleRate * 0.45));
  const w = (2 * Math.PI * clampedFreq) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * Math.max(0.1, q));
  const a0 = 1 + alpha;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = b0;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = b0;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * cos) / a0, (1 - alpha) / a0];
}

/**
 * Renders a deterministic filtered-noise foley impulse buffer in pure JS (Node-safe).
 * Peak-normalized to `<= 0.9` to avoid clipping before the master ceiling.
 */
export function renderFoleyBuffer(kind: HubFoleyKind, sampleRate = 44100, seed = 0x4f04): Float32Array {
  const spec = HUB_FOLEY_SPECS[kind];
  const len = Math.max(1, Math.floor(spec.durSec * sampleRate));
  const out = new Float32Array(len);
  const rnd = mulberry32(seed ^ (kind.length * 7919));

  // Pink-weighted deterministic noise base.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  const src = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.06;
    b1 = 0.985 * b1 + w * 0.12;
    b2 = 0.93 * b2 + w * 0.24;
    src[i] = b0 + b1 + b2 + w * 0.45;
  }

  const attackSamples = Math.max(1, Math.floor(spec.attackSec * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(spec.releaseSec * sampleRate));
  const secondAt = spec.secondImpulseAtSec ? Math.floor(spec.secondImpulseAtSec * sampleRate) : -1;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let c = biquadCoeffs(spec.filterType, spec.filterFreq, spec.q, sampleRate);

  for (let i = 0; i < len; i++) {
    if ((i & 15) === 0 && spec.sweepRatio !== 1) {
      const f = spec.filterFreq * spec.sweepRatio ** (i / len);
      c = biquadCoeffs(spec.filterType, f, spec.q, sampleRate);
    }
    const x = src[i] ?? 0;
    const y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;

    let env = i < attackSamples ? i / attackSamples : 1;
    const rem = len - i;
    if (rem < releaseSamples) env *= (rem / releaseSamples) ** 2;
    if (secondAt > 0 && i >= secondAt && i < secondAt + attackSamples * 3) {
      env = Math.max(env, 0.85 * (1 - (i - secondAt) / (attackSamples * 3)));
    }
    out[i] = y * env;
  }

  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i] ?? 0));
  if (peak > 0) {
    const norm = 0.9 / peak;
    for (let i = 0; i < len; i++) out[i] = (out[i] ?? 0) * norm;
  }
  return out;
}

export interface HubFlickerLight {
  readonly id: number;
  readonly flicker: Flicker;
  readonly x: number;
  readonly z: number;
}

export interface HubListenerPose {
  readonly x: number;
  readonly z: number;
  readonly azimuth?: number;
  readonly tick?: number;
}

export interface HubSoundscapeOptions {
  /** Optional injected BaseAudioContext (AudioContext / OfflineAudioContext). */
  readonly context?: BaseAudioContext | null;
  /** Explicit `?test=1` mute parity override. Defaults to URL query detection. */
  readonly testMode?: boolean;
  /** Seed for deterministic procedural buffers. */
  readonly seed?: number;
}

export interface HubFoleyEventRecord {
  readonly kind: HubFoleyKind;
  readonly gain: number;
  readonly pan: number;
}

export interface HubSoundscapeSnapshot {
  readonly weights: HubZoneWeights;
  readonly emitterGains: HubZoneWeights;
  readonly duckGain: number;
  readonly overlayOpen: boolean;
  readonly testMode: boolean;
  readonly unlocked: boolean;
  readonly audioAvailable: boolean;
  readonly masterGain: number;
  readonly lightCues: Readonly<Record<number, BallastCue>>;
  readonly recentFoley: readonly HubFoleyEventRecord[];
}

interface EmitterGraph {
  readonly gain: GainNode;
  readonly panner: StereoPannerNode;
  readonly sources: AudioScheduledSourceNode[];
  readonly nodes: AudioNode[];
}

/**
 * Spatial soundscape, flicker-audio coupling, foley, and ducking controller for Outpost-04.
 * Operates cleanly in headless Node environments or `?test=1` mode with zero WebAudio errors.
 */
export class HubSoundscapeController {
  readonly testMode: boolean;
  readonly audioAvailable: boolean;
  private readonly ctx: BaseAudioContext | null;
  private readonly seed: number;
  private readonly emitters = new Map<HubZoneId, EmitterGraph>();
  private readonly foleyBuffers = new Map<HubFoleyKind, AudioBuffer>();
  private readonly persistentNodes: AudioNode[] = [];
  private readonly persistentSources: AudioScheduledSourceNode[] = [];
  private readonly prevLightIntensity = new Map<number, number>();
  private readonly latestLightCues = new Map<number, BallastCue>();
  private readonly foleyLog: HubFoleyEventRecord[] = [];
  private masterGainNode: GainNode | null = null;
  private duckGainNode: GainNode | null = null;
  private foleyBusNode: GainNode | null = null;
  private reverbSendNode: GainNode | null = null;
  private delaySendNode: GainNode | null = null;
  private _unlocked = false;
  private _disposed = false;
  private _overlayOpen = false;
  private _duckGain = 1;
  private _lastTick = -1;
  private _listener: HubListenerPose = { x: 23.5, z: 17.5, azimuth: 0, tick: 0 };
  private _weights: HubZoneWeights = computeHubZoneWeights(23.5, 17.5);
  private _emitterGains: HubZoneWeights = computeHubEmitterGains(23.5, 17.5, 1);

  constructor(options: HubSoundscapeOptions = {}) {
    this.testMode = detectTestMode(options.testMode);
    this.seed = options.seed ?? 0x0404;

    const resolvedCtx = resolveAudioContext(options.context, this.testMode);
    this.ctx = resolvedCtx;
    this.audioAvailable = resolvedCtx !== null;

    if (this.ctx) {
      this.buildGraph(this.ctx);
    }
  }

  get unlocked(): boolean {
    return this._unlocked;
  }

  /** Safely unlocks/resumes a real WebAudio context. Never throws in headless/`?test=1`. */
  async unlock(): Promise<boolean> {
    if (this._disposed) return false;
    if (this.testMode || !this.ctx) {
      this._unlocked = true;
      return true;
    }
    try {
      if (isRealtimeAudioContext(this.ctx) && this.ctx.state !== 'running') {
        await this.ctx.resume();
      }
      this._unlocked = true;
      this.syncMasterOutput();
      return true;
    } catch {
      return false;
    }
  }

  /** Sets conversation/modal overlay state (smooth `-6 dB` duck over `200 ms`, instant in `?test=1`). */
  setOverlayOpen(open: boolean): void {
    this._overlayOpen = open;
    if (this.testMode) {
      this._duckGain = computeDuckingGain(open, 0, this._duckGain, true);
      this.applyDuckGain(0);
    }
  }

  /**
   * Advances spatial zone crossfading, overlay ducking, and `flicker.ts` light-audio coupling.
   */
  update(
    listener: HubListenerPose,
    dtMs: number,
    lights: readonly HubFlickerLight[] = [],
  ): HubSoundscapeSnapshot {
    if (this._disposed) return this.getSnapshot();

    const safeX = Number.isFinite(listener.x) ? listener.x : this._listener.x;
    const safeZ = Number.isFinite(listener.z) ? listener.z : this._listener.z;
    const azimuth = Number.isFinite(listener.azimuth) ? (listener.azimuth as number) : 0;
    const tick = Number.isFinite(listener.tick) ? Math.floor(listener.tick as number) : 0;
    this._listener = { x: safeX, z: safeZ, azimuth, tick };

    this._duckGain = computeDuckingGain(this._overlayOpen, dtMs, this._duckGain, this.testMode);
    this._weights = computeHubZoneWeights(safeX, safeZ);
    this._emitterGains = computeHubEmitterGains(safeX, safeZ, this._duckGain);

    this.applyDuckGain(dtMs);
    this.applyEmitterStates(safeX, safeZ, azimuth);

    if (tick !== this._lastTick) {
      this._lastTick = tick;
      this.updateFlickerLights(lights, tick, safeX, safeZ, azimuth);
    }

    return this.getSnapshot();
  }

  /** Direct transition helper coupling any `prevIntensity -> nextIntensity` into ballast audio. */
  triggerFlicker(
    lightId: number,
    prevIntensity: number,
    nextIntensity: number,
    lightX?: number,
    lightZ?: number,
  ): BallastCue {
    const cue = flickerToBallastCue(prevIntensity, nextIntensity);
    this.prevLightIntensity.set(lightId, sanitizeUnit(nextIntensity));
    this.latestLightCues.set(lightId, cue);
    if (cue.triggerClick && !this._disposed) {
      this.playFoley('ballast_click', lightX, lightZ, cue.clickGain);
    }
    return cue;
  }

  /** Triggers a procedural tactile mechanical/UI foley cue. */
  playFoley(kind: HubFoleyKind, x?: number, z?: number, gainScale = 1): HubFoleyEventRecord {
    const spec = HUB_FOLEY_SPECS[kind];
    const safeScale = Number.isFinite(gainScale) ? clamp01(gainScale) : 1;
    const dx = x !== undefined && Number.isFinite(x) ? x - this._listener.x : 0;
    const dz = z !== undefined && Number.isFinite(z) ? z - this._listener.z : 0;
    const azimuth = this._listener.azimuth ?? 0;
    const pan = x !== undefined && z !== undefined ? panFor(dx, dz, azimuth) : 0;
    const gain = this.testMode ? 0 : spec.gain * safeScale * HUB_GAIN_CEILING_LINEAR;
    const record: HubFoleyEventRecord = { kind, gain, pan };

    this.foleyLog.push(record);
    if (this.foleyLog.length > 32) this.foleyLog.shift();

    if (this.ctx && this.foleyBusNode && !this.testMode && this._unlocked && !this._disposed) {
      this.playWebAudioFoley(this.ctx, kind, gain, pan, spec);
    }
    return record;
  }

  /** Returns an immutable state snapshot for deterministic assertions and HUD inspection. */
  getSnapshot(): HubSoundscapeSnapshot {
    const lightCues: Record<number, BallastCue> = {};
    for (const [id, cue] of this.latestLightCues) lightCues[id] = cue;
    return {
      weights: { ...this._weights },
      emitterGains: { ...this._emitterGains },
      duckGain: this._duckGain,
      overlayOpen: this._overlayOpen,
      testMode: this.testMode,
      unlocked: this._unlocked,
      audioAvailable: this.audioAvailable,
      masterGain: this.masterGainValue(),
      lightCues,
      recentFoley: [...this.foleyLog],
    };
  }

  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this._unlocked = false;
    for (const em of this.emitters.values()) {
      for (const s of em.sources) stopAudioSource(s);
      for (const n of em.nodes) disconnectSafely(n);
    }
    this.emitters.clear();
    for (const s of this.persistentSources) stopAudioSource(s);
    this.persistentSources.length = 0;
    for (const n of this.persistentNodes) disconnectSafely(n);
    this.persistentNodes.length = 0;
    this.foleyBuffers.clear();
  }

  private masterGainValue(): number {
    if (this.testMode || !this._unlocked || this._disposed) return 0;
    return this.masterGainNode ? this.masterGainNode.gain.value : HUB_GAIN_CEILING_LINEAR;
  }

  private syncMasterOutput(): void {
    if (!this.masterGainNode || !this.ctx) return;
    const target = this.testMode || !this._unlocked || this._disposed ? 0 : HUB_GAIN_CEILING_LINEAR;
    this.masterGainNode.gain.setValueAtTime(target, this.ctx.currentTime);
  }

  private applyDuckGain(dtMs: number): void {
    if (!this.duckGainNode || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.testMode || dtMs <= 0) {
      this.duckGainNode.gain.setValueAtTime(this._duckGain, now);
    } else {
      this.duckGainNode.gain.setTargetAtTime(this._duckGain, now, 0.04);
    }
  }

  private applyEmitterStates(x: number, z: number, azimuth: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const id of HUB_ZONE_IDS) {
      const em = this.emitters.get(id);
      if (!em) continue;
      const zone = HUB_ACOUSTIC_ZONES[id];
      const w = this.testMode ? 0 : this._weights[id];
      const pan = panFor(zone.x - x, zone.z - z, azimuth);
      em.gain.gain.setTargetAtTime(w, now, 0.08);
      em.panner.pan.setTargetAtTime(pan, now, 0.06);
    }
  }

  private updateFlickerLights(
    lights: readonly HubFlickerLight[],
    tick: number,
    listenerX: number,
    listenerZ: number,
    azimuth: number,
  ): void {
    for (const light of lights) {
      const prev = this.prevLightIntensity.get(light.id) ?? 1;
      const next = flickerLevel(light.flicker, light.id, tick);
      const cue = flickerToBallastCue(prev, next);
      this.prevLightIntensity.set(light.id, next);
      this.latestLightCues.set(light.id, cue);

      if (cue.triggerClick) {
        const dist = Math.hypot(light.x - listenerX, light.z - listenerZ);
        if (dist <= 18) {
          const att = clamp01(1 - dist / 18);
          this.playFoley('ballast_click', light.x, light.z, cue.clickGain * att);
        }
      }
      void azimuth;
    }
  }

  private buildGraph(ctx: BaseAudioContext): void {
    const keep = <T extends AudioNode>(node: T): T => {
      this.persistentNodes.push(node);
      return node;
    };

    // Master bus: ducking -> master ceiling (-18 LUFS) -> peak limiter (-1.5 dBTP) -> destination.
    const limiter = keep(
      new DynamicsCompressorNode(ctx, {
        threshold: HUB_TRUE_PEAK_DB,
        ratio: 20,
        attack: 0.002,
        release: 0.15,
        knee: 0,
      }),
    );
    const master = keep(
      new GainNode(ctx, {
        gain: this.testMode || !this._unlocked ? 0 : HUB_GAIN_CEILING_LINEAR,
      }),
    );
    const duck = keep(new GainNode(ctx, { gain: this._duckGain }));
    const foleyBus = keep(new GainNode(ctx, { gain: 1 }));

    duck.connect(master);
    foleyBus.connect(master);
    master.connect(limiter);
    limiter.connect(ctx.destination);

    // Shared delay & feedback echo for hub concrete acoustics.
    const delay = keep(new DelayNode(ctx, { delayTime: 0.37, maxDelayTime: 1.0 }));
    const delayLp = keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2200, Q: 0.7 }));
    const delayFb = keep(new GainNode(ctx, { gain: 0.32 }));
    const delayWet = keep(new GainNode(ctx, { gain: 0.28 }));
    const delayIn = keep(new GainNode(ctx, { gain: 1 }));
    delayIn.connect(delay).connect(delayLp).connect(delayWet).connect(duck);
    delayLp.connect(delayFb).connect(delay);

    // Shared reverb bus (synthetic damped noise tail via ConvolverNode when supported).
    const reverbIn = keep(new GainNode(ctx, { gain: 1 }));
    const reverbWet = keep(new GainNode(ctx, { gain: 0.3 }));
    if (typeof ConvolverNode === 'function') {
      const ir = createHallImpulseBuffer(ctx, 2.6, this.seed);
      const convolver = keep(new ConvolverNode(ctx, { buffer: ir }));
      reverbIn.connect(convolver).connect(reverbWet).connect(duck);
    } else {
      reverbIn.connect(reverbWet).connect(duck);
    }

    this.masterGainNode = master;
    this.duckGainNode = duck;
    this.foleyBusNode = foleyBus;
    this.reverbSendNode = reverbIn;
    this.delaySendNode = delayIn;

    const noiseBuf = createLoopNoiseBuffer(ctx, this.seed);
    for (const id of HUB_ZONE_IDS) {
      const zone = HUB_ACOUSTIC_ZONES[id];
      const em = this.buildEmitter(ctx, zone, noiseBuf, duck, reverbIn, delayIn);
      this.emitters.set(id, em);
    }
  }

  private buildEmitter(
    ctx: BaseAudioContext,
    zone: HubAcousticZoneSpec,
    noiseBuf: AudioBuffer,
    duckOut: AudioNode,
    reverbIn: AudioNode,
    delayIn: AudioNode,
  ): EmitterGraph {
    const nodes: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];

    const out = new GainNode(ctx, { gain: 0 });
    const panner = new StereoPannerNode(ctx, { pan: 0 });
    const filter = new BiquadFilterNode(ctx, {
      type: zone.kind === 'rain' ? 'bandpass' : 'lowpass',
      frequency: zone.filterFreq,
      Q: zone.filterQ,
    });
    const revSend = new GainNode(ctx, { gain: zone.reverbSend });
    const delSend = new GainNode(ctx, { gain: zone.delaySend });
    nodes.push(out, panner, filter, revSend, delSend);

    filter.connect(out).connect(panner);
    panner.connect(duckOut);
    panner.connect(revSend).connect(reverbIn);
    panner.connect(delSend).connect(delayIn);

    const noiseSrc = new AudioBufferSourceNode(ctx, { buffer: noiseBuf, loop: true });
    const noiseGain = new GainNode(ctx, { gain: zone.freqs.length > 0 ? 0.35 : 0.85 });
    noiseSrc.connect(noiseGain).connect(filter);
    noiseSrc.start(0);
    nodes.push(noiseSrc, noiseGain);
    sources.push(noiseSrc);

    for (let i = 0; i < zone.freqs.length; i++) {
      const freq = zone.freqs[i] ?? 60;
      const osc = new OscillatorNode(ctx, {
        type: zone.kind === 'buzz' ? 'sawtooth' : 'sine',
        frequency: freq,
      });
      const oscGain = new GainNode(ctx, { gain: 0.4 / (1 + i) });
      osc.connect(oscGain).connect(filter);
      osc.start(0);
      nodes.push(osc, oscGain);
      sources.push(osc);
    }

    return { gain: out, panner, sources, nodes };
  }

  private playWebAudioFoley(
    ctx: BaseAudioContext,
    kind: HubFoleyKind,
    gain: number,
    pan: number,
    spec: HubFoleySpec,
  ): void {
    try {
      let buffer = this.foleyBuffers.get(kind);
      if (!buffer) {
        const samples = renderFoleyBuffer(kind, ctx.sampleRate, this.seed);
        buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        buffer.getChannelData(0).set(samples);
        this.foleyBuffers.set(kind, buffer);
      }

      const now = ctx.currentTime;
      const tempNodes: AudioNode[] = [];
      const src = new AudioBufferSourceNode(ctx, { buffer });
      const g = new GainNode(ctx, { gain });
      const p = new StereoPannerNode(ctx, { pan });
      tempNodes.push(src, g, p);
      src.connect(g).connect(p);
      if (this.foleyBusNode) p.connect(this.foleyBusNode);
      if (this.reverbSendNode && spec.reverbSend > 0) {
        const r = new GainNode(ctx, { gain: spec.reverbSend });
        p.connect(r).connect(this.reverbSendNode);
        tempNodes.push(r);
      }
      if (this.delaySendNode && spec.delaySend > 0) {
        const d = new GainNode(ctx, { gain: spec.delaySend });
        p.connect(d).connect(this.delaySendNode);
        tempNodes.push(d);
      }
      src.onended = () => {
        for (const node of tempNodes) disconnectSafely(node);
      };
      src.start(now);
    } catch {
      // Headless or mock contexts without full WebAudio node constructors remain safe.
    }
  }
}

/** Factory helper for creating the Outpost-04 spatial soundscape controller. */
export function createHubSoundscape(options: HubSoundscapeOptions = {}): HubSoundscapeController {
  return new HubSoundscapeController(options);
}

function resolveAudioContext(
  explicit: BaseAudioContext | null | undefined,
  testMode: boolean,
): BaseAudioContext | null {
  if (explicit !== undefined) return explicit;
  if (testMode) return null;
  const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (typeof Ctor !== 'function') return null;
  try {
    return new Ctor({ latencyHint: 'interactive' });
  } catch {
    return null;
  }
}

function isRealtimeAudioContext(ctx: BaseAudioContext): ctx is AudioContext {
  return typeof (ctx as AudioContext).resume === 'function' && !('startRendering' in ctx);
}

function createLoopNoiseBuffer(ctx: BaseAudioContext, seed: number): AudioBuffer {
  const sr = ctx.sampleRate || 44100;
  const len = Math.floor(sr * 2);
  const data = new Float32Array(len);
  const rnd = mulberry32(seed ^ 0x9e37);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = rnd() * 2 - 1;
    last = (last + 0.04 * w) / 1.04;
    data[i] = last * 2.2;
  }
  const fade = Math.min(256, len >> 2);
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    const head = data[i] ?? 0;
    const tail = data[len - fade + i] ?? 0;
    data[len - fade + i] = tail * (1 - t) + head * t;
  }
  const buf = ctx.createBuffer(1, len, sr);
  buf.getChannelData(0).set(data);
  return buf;
}

function createHallImpulseBuffer(ctx: BaseAudioContext, seconds: number, seed: number): AudioBuffer {
  const sr = ctx.sampleRate || 44100;
  const len = Math.max(1, Math.floor(sr * seconds));
  const buf = ctx.createBuffer(2, len, sr);
  const rnd = mulberry32(seed ^ 0x517cc);
  const decay = 6.9 / seconds;
  for (let ch = 0; ch < 2; ch++) {
    const arr = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      lp += 0.25 * (rnd() * 2 - 1 - lp);
      arr[i] = lp * Math.exp(-decay * t) * 0.25;
    }
  }
  return buf;
}

function stopAudioSource(s: AudioScheduledSourceNode): void {
  try {
    s.stop();
  } catch {
    // Already stopped or never started.
  }
  disconnectSafely(s);
}

function disconnectSafely(n: AudioNode): void {
  try {
    n.disconnect();
  } catch {
    // Already disconnected.
  }
}
