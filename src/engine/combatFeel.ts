/**
 * Combat Feel, Deterministic Hitstop & Critically Damped Camera Trauma Engine.
 *
 * Pure TypeScript module (zero `three`, zero DOM, deterministic) driving:
 * 1. Two-channel action response dispatching (`<= 2` frames latency across animation,
 *    foley, particles, camera, and HUD channels).
 * 2. Deterministic hitstop render-frame pausing (`2` frames light/heavy melee or parry,
 *    `3` frames crit, `4` frames stagger break, `0` when `reducedMotion` is active) without
 *    mutating fixed-step simulation ticks or accumulators.
 * 3. Critically damped spring camera trauma (`0.08–0.2 s` smoothing) with directional kick
 *    and strict zero-offset compliance under `reducedMotion`.
 */

export const MAX_ACTION_LATENCY_FRAMES = 2;
export const MIN_ACTION_CHANNELS = 2;

export const MIN_HITSTOP_FRAMES = 2;
export const MAX_HITSTOP_FRAMES = 4;

export const CAMERA_TRAUMA_MIN_SMOOTH_TIME_S = 0.08;
export const CAMERA_TRAUMA_MAX_SMOOTH_TIME_S = 0.2;
export const CAMERA_TRAUMA_DEFAULT_SMOOTH_TIME_S = 0.12;
export const CAMERA_TRAUMA_DEFAULT_MAX_OFFSET_M = 0.38;

export type FeedbackChannel = 'animation' | 'foley' | 'particles' | 'camera' | 'hud';

export type CombatActionKind = 'attack' | 'crit' | 'dodge' | 'skill' | 'stim' | 'parry' | 'stagger_break';

export type HitstopKind = 'light_melee' | 'heavy_melee' | 'parry' | 'crit' | 'stagger_break';

export interface ActionFeedbackOptions {
  /** When true, camera impulse and hitstop are suppressed while preserving >= 2 active channels. */
  reducedMotion?: boolean;
  /** True when an attack connected with an enemy hitbox (defaults to true). */
  hitConnected?: boolean;
  /** Requested trigger delay in frames; clamped to [0, MAX_ACTION_LATENCY_FRAMES] (2). */
  latencyFrames?: number;
}

export interface ChannelCue {
  readonly channel: FeedbackChannel;
  readonly cue: string;
  readonly latencyFrames: number;
  readonly intensity: number;
}

export interface ActionFeedbackDispatch {
  readonly actionKind: CombatActionKind;
  readonly channels: readonly FeedbackChannel[];
  readonly cues: readonly ChannelCue[];
  readonly latencyFrames: number;
  readonly hitstopKind: HitstopKind | null;
  readonly cameraTrauma: number;
  readonly reducedMotion: boolean;
}

interface CueTemplate {
  readonly channel: FeedbackChannel;
  readonly cue: string;
  readonly intensity: number;
}

interface ActionFeedbackSpec {
  readonly cues: readonly CueTemplate[];
  readonly whiffCues?: readonly CueTemplate[];
  readonly hitstopKind: HitstopKind | null;
  readonly cameraTrauma: number;
}

const ACTION_FEEDBACK_SPECS: Readonly<Record<CombatActionKind, ActionFeedbackSpec>> = {
  attack: {
    cues: [
      { channel: 'animation', cue: 'melee_swing', intensity: 0.7 },
      { channel: 'foley', cue: 'weapon_swing_hit', intensity: 0.75 },
      { channel: 'particles', cue: 'impact_spark', intensity: 0.8 },
      { channel: 'camera', cue: 'impulse_light', intensity: 0.14 },
    ],
    whiffCues: [
      { channel: 'animation', cue: 'melee_swing', intensity: 0.65 },
      { channel: 'foley', cue: 'weapon_swing_whoosh', intensity: 0.55 },
      { channel: 'particles', cue: 'swing_arc', intensity: 0.4 },
    ],
    hitstopKind: 'light_melee',
    cameraTrauma: 0.14,
  },
  crit: {
    cues: [
      { channel: 'animation', cue: 'crit_strike', intensity: 1.0 },
      { channel: 'foley', cue: 'crit_impact', intensity: 1.0 },
      { channel: 'particles', cue: 'crit_spark_burst', intensity: 1.0 },
      { channel: 'camera', cue: 'impulse_crit', intensity: 0.42 },
      { channel: 'hud', cue: 'crit_callout', intensity: 0.9 },
    ],
    hitstopKind: 'crit',
    cameraTrauma: 0.42,
  },
  dodge: {
    cues: [
      { channel: 'animation', cue: 'dodge_dash_blend', intensity: 0.8 },
      { channel: 'foley', cue: 'dodge_whoosh', intensity: 0.65 },
      { channel: 'particles', cue: 'dust_burst', intensity: 0.75 },
      { channel: 'camera', cue: 'impulse_dodge', intensity: 0.08 },
    ],
    hitstopKind: null,
    cameraTrauma: 0.08,
  },
  skill: {
    cues: [
      { channel: 'animation', cue: 'skill_cast', intensity: 0.9 },
      { channel: 'foley', cue: 'skill_cast_sfx', intensity: 0.85 },
      { channel: 'particles', cue: 'skill_burst', intensity: 0.9 },
      { channel: 'camera', cue: 'impulse_skill', intensity: 0.24 },
      { channel: 'hud', cue: 'skill_trigger_chip', intensity: 0.75 },
    ],
    hitstopKind: null,
    cameraTrauma: 0.24,
  },
  stim: {
    cues: [
      { channel: 'animation', cue: 'stim_inject', intensity: 0.7 },
      { channel: 'foley', cue: 'stim_hiss', intensity: 0.8 },
      { channel: 'particles', cue: 'stim_aerosol', intensity: 0.7 },
      { channel: 'hud', cue: 'stim_heal_chip', intensity: 0.85 },
    ],
    hitstopKind: null,
    cameraTrauma: 0,
  },
  parry: {
    cues: [
      { channel: 'animation', cue: 'parry_deflect', intensity: 0.95 },
      { channel: 'foley', cue: 'parry_clang', intensity: 0.95 },
      { channel: 'particles', cue: 'parry_sparks', intensity: 0.95 },
      { channel: 'camera', cue: 'impulse_parry', intensity: 0.3 },
      { channel: 'hud', cue: 'parry_flash_chip', intensity: 0.85 },
    ],
    hitstopKind: 'parry',
    cameraTrauma: 0.3,
  },
  stagger_break: {
    cues: [
      { channel: 'animation', cue: 'stagger_break_followthrough', intensity: 1.0 },
      { channel: 'foley', cue: 'stagger_shatter', intensity: 1.0 },
      { channel: 'particles', cue: 'stagger_shockwave', intensity: 1.0 },
      { channel: 'camera', cue: 'impulse_stagger', intensity: 0.65 },
      { channel: 'hud', cue: 'stagger_break_banner', intensity: 1.0 },
    ],
    hitstopKind: 'stagger_break',
    cameraTrauma: 0.65,
  },
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * Resolves a player or combat action into at least two distinct feedback channels
 * with guaranteed `<= 2` frame trigger latency.
 */
export function resolveActionFeedback(
  actionKind: CombatActionKind,
  opts?: ActionFeedbackOptions,
): ActionFeedbackDispatch {
  const reducedMotion = opts?.reducedMotion ?? false;
  const hitConnected = opts?.hitConnected ?? true;
  const latencyFrames = Math.floor(clamp(opts?.latencyFrames ?? 0, 0, MAX_ACTION_LATENCY_FRAMES));
  const spec = ACTION_FEEDBACK_SPECS[actionKind];
  const templates = !hitConnected && spec.whiffCues ? spec.whiffCues : spec.cues;

  const cues: ChannelCue[] = [];
  const channels: FeedbackChannel[] = [];
  const seen = new Set<FeedbackChannel>();

  for (const template of templates) {
    if (reducedMotion && template.channel === 'camera') continue;
    if (seen.has(template.channel)) continue;
    seen.add(template.channel);
    channels.push(template.channel);
    cues.push({
      channel: template.channel,
      cue: template.cue,
      latencyFrames,
      intensity: template.intensity,
    });
  }

  return {
    actionKind,
    channels,
    cues,
    latencyFrames,
    hitstopKind: reducedMotion || !hitConnected ? null : spec.hitstopKind,
    cameraTrauma: reducedMotion || !hitConnected ? 0 : spec.cameraTrauma,
    reducedMotion,
  };
}

export const HITSTOP_FRAME_COUNTS: Readonly<Record<HitstopKind, number>> = {
  light_melee: 2,
  heavy_melee: 2,
  parry: 2,
  crit: 3,
  stagger_break: 4,
};

export interface HitstopState {
  remainingFrames: number;
  totalPausedFrames: number;
  reducedMotion: boolean;
}

export interface HitstopOptions {
  reducedMotion?: boolean;
}

/**
 * Creates a deterministic render-only hitstop controller.
 */
export function createHitstopState(opts?: HitstopOptions): HitstopState {
  return {
    remainingFrames: 0,
    totalPausedFrames: 0,
    reducedMotion: opts?.reducedMotion ?? false,
  };
}

/**
 * Requests a deterministic hitstop freeze (`2` frames light/heavy melee/parry,
 * `3` frames crit, `4` frames stagger break, `0` when `reducedMotion` is active).
 * Multiple triggers in the same frame combine by maximum.
 */
export function triggerHitstop(
  state: HitstopState,
  kind: HitstopKind,
  reducedMotion = state.reducedMotion,
): number {
  if (reducedMotion) {
    state.remainingFrames = 0;
    return 0;
  }
  const requested = clamp(HITSTOP_FRAME_COUNTS[kind], MIN_HITSTOP_FRAMES, MAX_HITSTOP_FRAMES);
  state.remainingFrames = Math.max(state.remainingFrames, requested);
  return requested;
}

/**
 * Consumes one render frame of hitstop pause.
 * Returns `true` when this render frame is paused (caller skips simulation stepping
 * without mutating fixed-step ticks or accumulators), or `false` when simulation runs.
 */
export function consumeHitstopFrame(state: HitstopState): boolean {
  if (state.reducedMotion) {
    state.remainingFrames = 0;
    return false;
  }
  if (state.remainingFrames <= 0) {
    state.remainingFrames = 0;
    return false;
  }
  state.remainingFrames -= 1;
  state.totalPausedFrames += 1;
  return true;
}

export function isHitstopActive(state: HitstopState): boolean {
  return !state.reducedMotion && state.remainingFrames > 0;
}

export function setHitstopReducedMotion(state: HitstopState, reducedMotion: boolean): void {
  state.reducedMotion = reducedMotion;
  if (reducedMotion) {
    state.remainingFrames = 0;
  }
}

export interface CameraTraumaOptions {
  smoothTime?: number;
  maxOffsetMetres?: number;
  reducedMotion?: boolean;
}

export interface CameraTraumaState {
  trauma: number;
  offsetX: number;
  offsetZ: number;
  velX: number;
  velZ: number;
  smoothTime: number;
  maxOffsetMetres: number;
  reducedMotion: boolean;
}

export interface CameraTraumaSample {
  x: number;
  z: number;
  trauma: number;
}

/**
 * Creates a critically damped camera trauma state (`0.08–0.2 s` smoothing).
 */
export function createCameraTrauma(opts?: CameraTraumaOptions): CameraTraumaState {
  const smoothTime = clamp(
    opts?.smoothTime ?? CAMERA_TRAUMA_DEFAULT_SMOOTH_TIME_S,
    CAMERA_TRAUMA_MIN_SMOOTH_TIME_S,
    CAMERA_TRAUMA_MAX_SMOOTH_TIME_S,
  );
  const rawMax = opts?.maxOffsetMetres ?? CAMERA_TRAUMA_DEFAULT_MAX_OFFSET_M;
  const maxOffsetMetres = Number.isFinite(rawMax) && rawMax >= 0 ? rawMax : 0;

  return {
    trauma: 0,
    offsetX: 0,
    offsetZ: 0,
    velX: 0,
    velZ: 0,
    smoothTime,
    maxOffsetMetres,
    reducedMotion: opts?.reducedMotion ?? false,
  };
}

function resetCameraTraumaMotion(state: CameraTraumaState): void {
  state.trauma = 0;
  state.offsetX = 0;
  state.offsetZ = 0;
  state.velX = 0;
  state.velZ = 0;
}

/**
 * Adds directional trauma impulse along `(dirX, dirZ)`.
 * Completely suppressed (offset and trauma stay strictly zero) when `reducedMotion` is true.
 */
export function addTrauma(
  state: CameraTraumaState,
  amount: number,
  dirX: number,
  dirZ: number,
  reducedMotion = state.reducedMotion,
): void {
  if (reducedMotion) {
    resetCameraTraumaMotion(state);
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) return;

  const clampedAmount = clamp(amount, 0, 1);
  state.trauma = clamp(state.trauma + clampedAmount, 0, 1);

  const fx = Number.isFinite(dirX) ? dirX : 0;
  const fz = Number.isFinite(dirZ) ? dirZ : 0;
  const len = Math.hypot(fx, fz);
  if (len <= 1e-6) return;

  const nx = fx / len;
  const nz = fz / len;
  const impulse = state.maxOffsetMetres * state.trauma * clampedAmount;

  let nextX = state.offsetX + nx * impulse;
  let nextZ = state.offsetZ + nz * impulse;

  const mag = Math.hypot(nextX, nextZ);
  if (mag > state.maxOffsetMetres && mag > 1e-6) {
    const scale = state.maxOffsetMetres / mag;
    nextX *= scale;
    nextZ *= scale;
  }

  state.offsetX = normalizeZero(nextX);
  state.offsetZ = normalizeZero(nextZ);
}

/**
 * Advances the critically damped spring and trauma decay by `dtS` seconds.
 * When `reducedMotion` is true, immediately zeroes all offsets and returns `{ x: 0, z: 0, trauma: 0 }`.
 */
export function stepCameraTrauma(
  state: CameraTraumaState,
  dtS: number,
  reducedMotion = state.reducedMotion,
  out?: CameraTraumaSample,
): CameraTraumaSample {
  const sample = out ?? { x: 0, z: 0, trauma: 0 };

  if (reducedMotion) {
    resetCameraTraumaMotion(state);
    sample.x = 0;
    sample.z = 0;
    sample.trauma = 0;
    return sample;
  }

  const dt = Number.isFinite(dtS) && dtS > 0 ? dtS : 0;
  if (dt > 0) {
    state.trauma *= Math.exp(-dt / state.smoothTime);
    if (state.trauma < 1e-3) {
      state.trauma = 0;
    }

    // Exact closed-form integration of critically damped spring (omega = 2 / smoothTime) toward 0.
    const omega = 2 / state.smoothTime;
    const exp = Math.exp(-omega * dt);

    const tempX = state.velX + omega * state.offsetX;
    state.offsetX = (state.offsetX + tempX * dt) * exp;
    state.velX = (state.velX - omega * tempX * dt) * exp;

    const tempZ = state.velZ + omega * state.offsetZ;
    state.offsetZ = (state.offsetZ + tempZ * dt) * exp;
    state.velZ = (state.velZ - omega * tempZ * dt) * exp;

    if (Math.abs(state.offsetX) < 1e-5 && Math.abs(state.velX) < 1e-4) {
      state.offsetX = 0;
      state.velX = 0;
    }
    if (Math.abs(state.offsetZ) < 1e-5 && Math.abs(state.velZ) < 1e-4) {
      state.offsetZ = 0;
      state.velZ = 0;
    }
  }

  sample.x = normalizeZero(state.offsetX);
  sample.z = normalizeZero(state.offsetZ);
  sample.trauma = normalizeZero(state.trauma);
  return sample;
}
