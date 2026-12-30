/** Colours of the K-04 preview and the armor slots it shows. */

import { PLAYER_GLOW_COLORS } from '../../../view/actors/playerGlow';

/** Bloom threshold is 0.94 in look.ts; keep preview emissive accent safely below blowout. */
export const RIG_PREVIEW_MAX_EMISSIVE = 0.92;

export const K04_COUTURE_PALETTE = {
  baselineCyan: PLAYER_GLOW_COLORS.baselineCyan,
} as const;

export const ARMOR_PREVIEW_SLOTS = ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
