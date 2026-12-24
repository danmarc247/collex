/** Ids of Lens and Cue effects. */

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
