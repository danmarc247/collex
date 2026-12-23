/**
 * Small authoring helpers shared by the per-sector procedural sound sets (`sector4SoundSets`,
 * `sector5SoundSets`). Pure data builders: no audio context, no randomness, no wall clock.
 */
import type { FilterDef } from './layers';

export interface ZzfxSpecPart {
  volume?: number;
  freq?: number;
  attack?: number;
  sustain?: number;
  release?: number;
  /** 0 sine, 1 triangle, 2 saw, 3 tan, 4 noise, 5 square. */
  shape?: number;
  shapeCurve?: number;
  slide?: number;
  deltaSlide?: number;
  pitchJump?: number;
  pitchJumpTime?: number;
  repeatTime?: number;
  noise?: number;
  modulation?: number;
  bitCrush?: number;
  delay?: number;
  sustainVolume?: number;
  decay?: number;
  tremolo?: number;
  /** Hz, positive for high-pass and negative for low-pass. */
  filter?: number;
}

export interface NoiseSpecPart {
  color: 'white' | 'pink' | 'brown';
  dur: number;
  attack: number;
  release: number;
  filter: FilterDef;
  sweep?: number;
  tremolo?: number;
}

export type SoundLayerPart =
  { zzfx: ZzfxSpecPart; at?: number; gain?: number } | { noise: NoiseSpecPart; at?: number; gain?: number };

export interface SectorSoundDef {
  layers: SoundLayerPart[];
  gain: number;
  pitchVar: number;
  reverb: number;
  delay: number;
  maxPerFrame?: number;
  minGapTicks?: number;
  maxDist?: number;
}

/** First 8 ZzFX slots as written in the design tables. Slot 1 (randomness) becomes `pitchVar`. */
export type ZzfxDesignTuple = readonly [
  volume: number,
  randomness: number,
  freq: number,
  attack: number,
  sustain: number,
  release: number,
  shape: number,
  shapeCurve: number,
];

/** Turns a design tuple into a ZzFX layer spec; `extra` adds slides, bit crush and tremolo. */
export function fromTuple(tuple: ZzfxDesignTuple, extra: ZzfxSpecPart = {}): ZzfxSpecPart {
  const [volume, , freq, attack, sustain, release, shape, shapeCurve] = tuple;
  return { volume, freq, attack, sustain, release, shape, shapeCurve, ...extra };
}

export const z = (zzfx: ZzfxSpecPart, at = 0, gain = 1): SoundLayerPart => ({ zzfx, at, gain });

export const noiseLayer = (noise: NoiseSpecPart, at = 0, gain = 1): SoundLayerPart => ({ noise, at, gain });

/** Filtered noise burst. The release fills whatever the attack leaves. */
export const n = (
  color: NoiseSpecPart['color'],
  dur: number,
  filter: FilterDef,
  opts: { attack?: number; sweep?: number; tremolo?: number; at?: number; gain?: number } = {},
): SoundLayerPart => {
  const attack = opts.attack ?? 0.005;
  const noise: NoiseSpecPart = { color, dur, attack, release: Math.max(0.01, dur - attack), filter };
  if (opts.sweep !== undefined) noise.sweep = opts.sweep;
  if (opts.tremolo !== undefined) noise.tremolo = opts.tremolo;
  return noiseLayer(noise, opts.at, opts.gain);
};

export const bp = (freq: number, q = 1): FilterDef => ({ type: 'bandpass', freq, q });
export const lp = (freq: number, q = 0.7): FilterDef => ({ type: 'lowpass', freq, q });
export const hp = (freq: number, q = 0.7): FilterDef => ({ type: 'highpass', freq, q });

export const ENEMY_SOUND_ACTIONS = ['aggro', 'telegraph', 'attack', 'hurt', 'move', 'death'] as const;
export type EnemySoundAction = (typeof ENEMY_SOUND_ACTIONS)[number];

export const BOSS_SOUND_ACTIONS = ['telegraph', 'attack', 'phase', 'death'] as const;
export type BossSoundAction = (typeof BOSS_SOUND_ACTIONS)[number];

/** `<action>:<enemyId>` for all six enemy actions. */
export function enemyEvents(
  enemyId: string,
  sounds: Readonly<Record<EnemySoundAction, string>>,
): Record<string, string> {
  return Object.fromEntries(ENEMY_SOUND_ACTIONS.map((a) => [`${a}:${enemyId}`, sounds[a]]));
}

/** `<action>:<bossId>` and `boss:<action>:<bossId>` for all four boss actions. */
export function bossEvents(
  bossId: string,
  sounds: Readonly<Record<BossSoundAction, string>>,
): Record<string, string> {
  return Object.fromEntries(
    BOSS_SOUND_ACTIONS.flatMap((a) => [
      [`${a}:${bossId}`, sounds[a]],
      [`boss:${a}:${bossId}`, sounds[a]],
    ]),
  );
}
