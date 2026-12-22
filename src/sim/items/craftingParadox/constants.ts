/** Ids of Lens and Cue effects, stat caps and what a calibration level adds. */

export const LENS_EFFECT_IDS = [
  'sodium_overdrive',
  'chromatic_shearing',
  'industrial_cyan',
  'monochrome_bleach',
] as const;
export type LensEffectId = (typeof LENS_EFFECT_IDS)[number];

export const CUE_EFFECT_IDS = ['missed_mark', 'budget_cut', 'second_take', 'cut_to_black'] as const;
export type CueEffectId = (typeof CUE_EFFECT_IDS)[number];

export const SOCKET_SLOT_KINDS = ['lens', 'cue'] as const;
export type SocketSlotKind = (typeof SOCKET_SLOT_KINDS)[number];

export const NORMAL_CRIT_CHANCE_CAP_PCT = 100;
export const PARADOX_CRIT_CHANCE_CAP_PCT = 300;
export const NORMAL_COOLDOWN_CAP_PCT = 60;
export const PARADOX_COOLDOWN_CAP_PCT = 85;
export const NORMAL_RESIST_CAP_PCT = 75;
export const PARADOX_RESIST_CAP_PCT = 90;

export const RIG_CALIBRATION_ARMOR_PER_LEVEL = 10;
export const RIG_CALIBRATION_SHIELD_PER_LEVEL = 20;
