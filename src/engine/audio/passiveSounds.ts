/**
 * The two survival passives that change what a hit does to the hero. Pure data, merged into `SOUNDS`.
 * The passives that act on every hit or kill stay silent, and an automatic stim uses the stim's own sound.
 */
import { hp, n, type SectorSoundDef, z } from './soundSetKit';

export const PASSIVE_SOUNDS: Record<string, SectorSoundDef> = {
  // A short metal glance: the projectile leaves, the hero is unhurt.
  passive_deflect: {
    layers: [
      z({ freq: 1320, attack: 0.001, release: 0.12, shape: 1, volume: 0.4 }),
      z({ freq: 1980, attack: 0.001, release: 0.2, shape: 0, volume: 0.3 }, 0.015),
      n('white', 0.09, hp(3000), { attack: 0.001, gain: 0.2 }),
    ],
    gain: 0.5,
    pitchVar: 0.04,
    reverb: 0.15,
    delay: 0,
  },
  // A discharge from below, then a held tone for the shield that has just opened.
  passive_last_stand: {
    layers: [
      z({ freq: 55, attack: 0.003, sustain: 0.12, release: 0.5, shape: 0, volume: 0.9 }),
      z({ freq: 220, attack: 0.02, sustain: 0.25, release: 0.6, shape: 1, volume: 0.35 }, 0.05),
      n('pink', 0.5, hp(2400), { attack: 0.004, gain: 0.25 }),
    ],
    gain: 0.65,
    pitchVar: 0,
    reverb: 0.3,
    delay: 0.1,
  },
};

export const PASSIVE_EVENT_SOUNDS: Record<string, string> = {
  'passiveProc:evade_phase:deflect': 'passive_deflect',
  'passiveProc:emergency_capacitor:cheatDeath': 'passive_last_stand',
};
