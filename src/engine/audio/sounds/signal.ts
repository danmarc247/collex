/** Mix values of the broken-signal sounds and their generated stand-ins. Pure data. */
import { BREAK_KINDS } from '../../pictureBreak';
import { bp, hp, lp, n, type SectorSoundDef, z } from '../soundSetKit';

/** Only the review plays this one: in a fight a missing recording leaves the plain hit alone. */
const jolt: SectorSoundDef = {
  layers: [z({ freq: 90, release: 0.3, shape: 2, slide: -2 }), n('brown', 0.4, lp(700), { attack: 0.002 })],
  gain: 0.85,
  pitchVar: 0,
  reverb: 0.12,
  // The broken echo of the effects repeats it instead.
  delay: 0,
  maxPerFrame: 1,
};

export const SIGNAL_SOUNDS: Readonly<Record<string, SectorSoundDef>> = {
  ...Object.fromEntries(BREAK_KINDS.map((kind) => [`break_${kind}`, jolt])),
  // Quiet and near: they belong to a wall, not to the fight.
  fault_fire: {
    layers: [n('brown', 1.8, bp(320), { attack: 0.35 })],
    gain: 0.11,
    pitchVar: 0.09,
    reverb: 0.09,
    delay: 0,
    maxPerFrame: 1,
    maxDist: 8,
  },
  fault_sump: {
    layers: [n('pink', 0.36, bp(270), { attack: 0.05 })],
    gain: 0.12,
    pitchVar: 0.11,
    reverb: 0.12,
    delay: 0,
    maxPerFrame: 1,
    maxDist: 8,
  },
  fault_arc: {
    layers: [
      n('white', 0.12, bp(2800, 1.2), { attack: 0.001, tremolo: 90, gain: 0.8 }),
      z({ freq: 100, release: 0.2, shape: 2, volume: 0.5 }),
    ],
    ...{ gain: 0.14, pitchVar: 0.08, reverb: 0.25, delay: 0, maxPerFrame: 1, maxDist: 7 },
  },
  fault_sparks: {
    layers: [
      n('white', 0.3, hp(3600), { attack: 0.001, tremolo: 38 }),
      n('pink', 0.08, bp(900), { gain: 0.5 }),
    ],
    ...{ gain: 0.105, pitchVar: 0.1, reverb: 0.2, delay: 0, maxPerFrame: 1, maxDist: 7 },
  },
  fault_steam: {
    layers: [n('pink', 1.8, hp(1400), { attack: 0.5, sweep: 0.6 })],
    ...{ gain: 0.085, pitchVar: 0.1, reverb: 0.3, delay: 0, maxPerFrame: 1, maxDist: 7 },
  },
};
