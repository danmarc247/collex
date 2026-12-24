/**
 * Outpost-04 (`projection_sanctuary`) spatial hub soundscape, flicker-audio coupling,
 * mechanical/UI foley synthesis, and conversation/overlay ducking controller.
 *
 * Pure WebAudio procedural/foley synthesis only — no music (that is the owner's loop), zero `tone`, zero `zzfx`.
 * All pure math and offline buffer synthesis run safely in Node without `AudioContext`.
 *
 * The parts are in `hubSoundscape/`; this file keeps the import path and the exports.
 */

export { detectTestMode } from './hubSoundscape/audioContext';
export { type BallastCue, type BallastCueKind, flickerToBallastCue } from './hubSoundscape/ballastCue';
export { createHubSoundscape, HubSoundscapeController } from './hubSoundscape/controller';
export { computeDuckingGain, type DuckingOptions } from './hubSoundscape/ducking';
export { HUB_FOLEY_SPECS, type HubFoleyKind, type HubFoleySpec } from './hubSoundscape/foley.data';
export { renderFoleyBuffer } from './hubSoundscape/foleyBuffer';
export {
  HUB_BALLAST_BUZZ_SCALE,
  HUB_DUCK_DB,
  HUB_DUCK_GAIN,
  HUB_DUCK_RAMP_MS,
  HUB_GAIN_CEILING_LINEAR,
  HUB_REFERENCE_VOLUMES,
  HUB_TARGET_LUFS,
  HUB_TRUE_PEAK_DB,
} from './hubSoundscape/loudness.data';
export type {
  HubFlickerLight,
  HubFoleyEventRecord,
  HubListenerPose,
  HubSoundscapeOptions,
  HubSoundscapeSnapshot,
} from './hubSoundscape/types';
export {
  HUB_ACOUSTIC_ZONES,
  HUB_ZONE_IDS,
  type HubAcousticZoneSpec,
  type HubZoneId,
  type HubZoneWeights,
} from './hubSoundscape/zones.data';
export { computeHubEmitterGains, computeHubZoneWeights } from './hubSoundscape/zoneWeights';
