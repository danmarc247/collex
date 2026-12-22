/** Inputs, options and snapshot of the controller. */

import type { Flicker } from '../../flicker';
import type { BallastCue } from './ballastCue';
import type { HubFoleyKind } from './foley.data';
import type { HubZoneWeights } from './zones.data';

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
