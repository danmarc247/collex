/** Follows the listener, the lights and the open menus, and drives the audio graph. */

import { flickerLevel } from '../../flicker';
import { clamp01, panFor } from '../spatial';
import { detectTestMode, isRealtimeAudioContext, resolveAudioContext } from './audioContext';
import { type BallastCue, type BallastCueKind, sanitizeUnit } from './ballastCue';
import { computeDuckingGain } from './ducking';
import { HUB_FOLEY_SPECS, type HubFoleyKind } from './foley.data';
import { FoleyPlayer } from './foleyPlayer';
import {
  applyDuckGain,
  applyEmitterStates,
  buildSoundscapeGraph,
  disposeGraph,
  type SoundscapeGraph,
} from './graph';
import { HUB_BALLAST_BUZZ_SCALE, HUB_GAIN_CEILING_LINEAR } from './loudness.data';
import type {
  HubFlickerLight,
  HubFoleyEventRecord,
  HubListenerPose,
  HubSoundscapeOptions,
  HubSoundscapeSnapshot,
} from './types';
import type { HubZoneWeights } from './zones.data';
import {
  computeHubZoneWeights,
  computeHubZoneWeightsInto,
  createHubZoneWeights,
  scaleHubEmitterGainsInto,
} from './zoneWeights';

interface MutableBallastCue {
  triggerClick: boolean;
  kind: BallastCueKind;
  clickGain: number;
  buzzGain: number;
  crackleGain: number;
}

/** Writes `flickerToBallastCue` results directly into a reusable `MutableBallastCue`. */
function writeBallastCue(
  prevIntensity: number,
  nextIntensity: number,
  out: MutableBallastCue,
): MutableBallastCue {
  const prev = sanitizeUnit(prevIntensity);
  const next = sanitizeUnit(nextIntensity);
  const absDelta = Math.abs(next - prev);

  let kind: BallastCueKind = 'none';
  let triggerClick = false;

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

  out.triggerClick = triggerClick;
  out.kind = kind;
  out.clickGain = triggerClick ? clamp01(0.45 + 0.55 * absDelta) : 0;
  out.buzzGain = clamp01(next * HUB_BALLAST_BUZZ_SCALE);
  const instability = next > 0 && next < 0.95 ? (1 - next) * 0.25 : 0;
  out.crackleGain = clamp01(absDelta * 0.8 + instability);
  return out;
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
  private readonly graph: SoundscapeGraph | null;
  private readonly foley: FoleyPlayer;
  private readonly prevLightIntensity = new Map<number, number>();
  private readonly latestLightCues = new Map<number, MutableBallastCue>();
  private readonly foleyLog: HubFoleyEventRecord[] = [];
  private _unlocked = false;
  private _disposed = false;
  private _overlayOpen = false;
  private _duckGain = 1;
  private level = 1;
  private _lastTick = -1;
  private readonly _listener = { x: 23.5, z: 17.5, azimuth: 0, tick: 0 };
  private readonly _weights: HubZoneWeights = computeHubZoneWeights(23.5, 17.5);
  private readonly _emitterGains: HubZoneWeights = scaleHubEmitterGainsInto(
    this._weights,
    1,
    createHubZoneWeights(),
  );

  constructor(options: HubSoundscapeOptions = {}) {
    this.testMode = detectTestMode(options.testMode);
    this.seed = options.seed ?? 0x0404;

    const resolvedCtx = resolveAudioContext(options.context, this.testMode);
    this.ctx = resolvedCtx;
    this.audioAvailable = resolvedCtx !== null;
    this.foley = new FoleyPlayer(this.seed);

    this.graph = this.ctx
      ? buildSoundscapeGraph(
          this.ctx,
          this.seed,
          this.testMode || !this._unlocked ? 0 : HUB_GAIN_CEILING_LINEAR,
          this._duckGain,
        )
      : null;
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
      if (this._disposed) return false;
      this._unlocked = true;
      this.syncMasterOutput();
      return true;
    } catch {
      return false;
    }
  }

  /** Volume sliders as a factor on the loudness ceiling; 1 at their default positions. */
  setLevel(level: number): void {
    this.level = Number.isFinite(level) && level > 0 ? level : 0;
    this.syncMasterOutput();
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
   * Zero-allocation per-frame step: advances spatial zone crossfading, overlay ducking,
   * and `flicker.ts` light-audio coupling without cloning snapshot objects.
   */
  tick(listener: HubListenerPose, dtMs: number, lights: readonly HubFlickerLight[] = []): void {
    if (this._disposed) return;

    const safeX = Number.isFinite(listener.x) ? listener.x : this._listener.x;
    const safeZ = Number.isFinite(listener.z) ? listener.z : this._listener.z;
    const azimuth = Number.isFinite(listener.azimuth) ? (listener.azimuth as number) : 0;
    const tick = Number.isFinite(listener.tick) ? Math.floor(listener.tick as number) : 0;
    this._listener.x = safeX;
    this._listener.z = safeZ;
    this._listener.azimuth = azimuth;
    this._listener.tick = tick;

    this._duckGain = computeDuckingGain(this._overlayOpen, dtMs, this._duckGain, this.testMode);
    computeHubZoneWeightsInto(safeX, safeZ, this._weights);
    scaleHubEmitterGainsInto(this._weights, this._duckGain, this._emitterGains);

    this.applyDuckGain(dtMs);
    if (this.graph) applyEmitterStates(this.graph, this._weights, this.testMode, safeX, safeZ, azimuth);

    if (tick !== this._lastTick) {
      this._lastTick = tick;
      this.updateFlickerLights(lights, tick, safeX, safeZ);
    }
  }

  /**
   * Advances spatial zone crossfading, overlay ducking, and `flicker.ts` light-audio coupling,
   * returning an immutable state snapshot (for tests and HUD inspection).
   */
  update(
    listener: HubListenerPose,
    dtMs: number,
    lights: readonly HubFlickerLight[] = [],
  ): HubSoundscapeSnapshot {
    this.tick(listener, dtMs, lights);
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
    const cue = writeBallastCue(prevIntensity, nextIntensity, this.acquireLightCue(lightId));
    this.prevLightIntensity.set(lightId, sanitizeUnit(nextIntensity));
    if (cue.triggerClick && !this._disposed) {
      this.playFoley('ballast_click', lightX, lightZ, cue.clickGain);
    }
    return { ...cue };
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

    if (this.graph && !this.testMode && this._unlocked && !this._disposed) {
      this.foley.play(this.graph, kind, gain, pan, spec);
    }
    return record;
  }

  /** Returns an immutable state snapshot for deterministic assertions and HUD inspection. */
  getSnapshot(): HubSoundscapeSnapshot {
    const lightCues: Record<number, BallastCue> = {};
    for (const [id, cue] of this.latestLightCues) lightCues[id] = { ...cue };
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
    if (this.graph) disposeGraph(this.graph);
    this.foley.clear();
  }

  private masterGainValue(): number {
    if (this.testMode || !this._unlocked || this._disposed) return 0;
    return this.graph ? this.graph.master.gain.value : HUB_GAIN_CEILING_LINEAR * this.level;
  }

  private syncMasterOutput(): void {
    if (!this.graph) return;
    const silent = this.testMode || !this._unlocked || this._disposed;
    const target = silent ? 0 : HUB_GAIN_CEILING_LINEAR * this.level;
    this.graph.master.gain.setValueAtTime(target, this.graph.ctx.currentTime);
  }

  private applyDuckGain(dtMs: number): void {
    if (this.graph) applyDuckGain(this.graph, this._duckGain, this.testMode || dtMs <= 0);
  }

  private acquireLightCue(lightId: number): MutableBallastCue {
    let cue = this.latestLightCues.get(lightId);
    if (!cue) {
      cue = { triggerClick: false, kind: 'none', clickGain: 0, buzzGain: 0, crackleGain: 0 };
      this.latestLightCues.set(lightId, cue);
    }
    return cue;
  }

  private updateFlickerLights(
    lights: readonly HubFlickerLight[],
    tick: number,
    listenerX: number,
    listenerZ: number,
  ): void {
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      if (!light) continue;
      const prev = this.prevLightIntensity.get(light.id) ?? 1;
      const next = flickerLevel(light.flicker, light.id, tick);
      const cue = writeBallastCue(prev, next, this.acquireLightCue(light.id));
      this.prevLightIntensity.set(light.id, next);

      if (cue.triggerClick) {
        const dist = Math.hypot(light.x - listenerX, light.z - listenerZ);
        if (dist <= 18) {
          const att = clamp01(1 - dist / 18);
          this.playFoley('ballast_click', light.x, light.z, cue.clickGain * att);
        }
      }
    }
  }
}

/** Factory helper for creating the Outpost-04 spatial soundscape controller. */
export function createHubSoundscape(options: HubSoundscapeOptions = {}): HubSoundscapeController {
  return new HubSoundscapeController(options);
}
