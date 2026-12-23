/** The sound of a level-up. Pure data, merged into `SOUNDS`. */
import { hp, n, type SectorSoundDef, z } from './soundSetKit';

export const LEVEL_UP_SOUNDS: Record<string, SectorSoundDef> = {
  // A low D and two quick steps up (A4, D5): short enough to sit under the longer rarity chord.
  level_up: {
    layers: [
      z({ freq: 73.4, attack: 0.005, sustain: 0.1, release: 0.45, shape: 0, volume: 0.8 }),
      z({ freq: 440, attack: 0.005, release: 0.3, shape: 0, volume: 0.45 }, 0.03),
      z({ freq: 587.3, attack: 0.005, release: 0.55, shape: 0, volume: 0.45 }, 0.13),
      n('pink', 0.4, hp(4200), { attack: 0.08, gain: 0.1 }),
    ],
    gain: 0.55,
    pitchVar: 0,
    reverb: 0.3,
    delay: 0.1,
  },
};

export const LEVEL_UP_EVENT_SOUNDS: Record<string, string> = { levelUp: 'level_up' };
