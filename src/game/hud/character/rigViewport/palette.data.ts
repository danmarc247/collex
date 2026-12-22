/** Colours of the K-04 preview and the armor slots it shows. */

import { PLAYER_GLOW_COLORS } from '../../../view/actors/playerGlow';

/** Bloom threshold is 0.94 in look.ts; keep preview emissive accent safely below blowout. */
export const RIG_PREVIEW_MAX_EMISSIVE = 0.92;

export const K04_COUTURE_PALETTE = {
  ceramicHelmet: 0xf5f5f7,
  bubbleVisor: 0x040507,
  charcoalCarapace: 0x1c1c1e,
  crimsonPauldron: 0xff2442,
  coatLining: 0x7d0c1f,
  brushedTitanium: 0x8c8c94,
  baselineCyan: PLAYER_GLOW_COLORS.baselineCyan,
} as const;

export const ARMOR_PREVIEW_SLOTS = ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
export type ArmorPreviewSlot = (typeof ARMOR_PREVIEW_SLOTS)[number];
