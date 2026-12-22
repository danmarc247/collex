/** Reverb character of every zone and the zone a theme falls back to. */

import type { Theme, Zone } from '../../../shared/worldVocab';

/** Per-zone reverb character, cross-faded by zone weight. */
export interface ZoneCharacter {
  /** Wet level into the long dark hall. */
  hall: number;
  /** Wet level into the short boxy room. */
  room: number;
  /** Hall pre-delay, seconds. */
  preDelay: number;
  /** dB of metallic resonance (peaking boost) ahead of the hall. */
  metal: number;
  /** Delay return level. */
  delay: number;
  /** Pitch multiplier for drips and small plinks. */
  plink: number;
}

export const ZONE_CHARACTER: Record<Zone, ZoneCharacter> = {
  street: { hall: 1, room: 0.08, preDelay: 0.045, metal: 0, delay: 0.55, plink: 1 },
  alley: { hall: 0.8, room: 0.3, preDelay: 0.02, metal: 2, delay: 0.6, plink: 1.1 },
  tenement: { hall: 0.35, room: 0.65, preDelay: 0.012, metal: 0, delay: 0.3, plink: 0.9 },
  foundry: { hall: 0.9, room: 0.2, preDelay: 0.03, metal: 4, delay: 0.4, plink: 0.8 },
  vault: { hall: 1, room: 0, preDelay: 0.065, metal: 9, delay: 0.5, plink: 1.35 },
  flooded: { hall: 1, room: 0.1, preDelay: 0.05, metal: 3, delay: 0.9, plink: 0.75 },
  breakroom: { hall: 0.1, room: 1, preDelay: 0.004, metal: 0, delay: 0.12, plink: 1.2 },
  shaft: { hall: 1, room: 0, preDelay: 0.085, metal: 7, delay: 0.7, plink: 1.25 },
};

/** Zone heard when the mix carries no zone weights (before the first room is known). */
export const THEME_ZONE: Record<Theme, Zone> = {
  reference: 'street',
  hub: 'breakroom',
  tenement: 'tenement',
  foundry: 'foundry',
  stacks: 'vault',
};
