/** Crafting recipes of all outposts. */

import { CURRENCY_NAMES, ONE_CIPHER_KEY } from '../../items/currencyNames';
import type {
  CurrencyCost,
  OutpostRecipeId,
  OutpostServiceHubId,
  OutpostServiceId,
  StandingTier,
} from './ids';

export type OutpostRecipeKind = 'conversion' | 'upgrade' | 'socket' | 'synthesis' | 'paradox';

export interface OutpostRecipeSpec {
  readonly id: OutpostRecipeId;
  readonly hubId: OutpostServiceHubId;
  readonly serviceId: OutpostServiceId;
  readonly kind: OutpostRecipeKind;
  readonly label: string;
  readonly description: string;
  readonly minSector: 2 | 3 | 4 | 5;
  readonly minStandingTier: StandingTier;
  readonly minFriction: number;
  readonly baseCost: CurrencyCost;
}

/** What one Cipher Key gives back. A key costs 60 Scrip and 4 Alloy to make. */
export const DECLASSIFY_GAIN: CurrencyCost = Object.freeze({ scrip: 45, tape: 3, redactions: 0 });

export const OUTPOST_RECIPE_CATALOG: Readonly<Record<OutpostRecipeId, OutpostRecipeSpec>> = Object.freeze({
  foundry_smelt_gear: Object.freeze({
    id: 'foundry_smelt_gear',
    hubId: 'hub_foundry',
    serviceId: 'foundry_smelt_reforge',
    kind: 'conversion',
    label: 'Smelt Surplus Gear',
    description: `Smelts an unlocked bag item into ${CURRENCY_NAMES.tape} plus reclaimed scrip.`,
    minSector: 2,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 0, tape: 0, redactions: 0 }),
  }),
  foundry_scrip_to_tape: Object.freeze({
    id: 'foundry_scrip_to_tape',
    hubId: 'hub_foundry',
    serviceId: 'foundry_smelt_reforge',
    kind: 'conversion',
    label: `Press Scrip into ${CURRENCY_NAMES.tape}`,
    description: `Converts 60 Scrip into 6 ${CURRENCY_NAMES.tape} at the Foundry press.`,
    minSector: 2,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 60, tape: 0, redactions: 0 }),
  }),
  foundry_smelt_reforge: Object.freeze({
    id: 'foundry_smelt_reforge',
    hubId: 'hub_foundry',
    serviceId: 'foundry_smelt_reforge',
    kind: 'upgrade',
    label: 'Smelt-Reforge Armament',
    description:
      'Reforges an unlocked item, upgrading Tier 1–2 up to Tier 3 and adding +1 calibration (cap 5).',
    minSector: 2,
    minStandingTier: 2,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 75, tape: 6, redactions: 0 }),
  }),
  gallery_synthesize_lens: Object.freeze({
    id: 'gallery_synthesize_lens',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'synthesis',
    label: 'Synthesize Optic Lens',
    description: 'Grinds a fresh Optic Lens calibrated to sector level and Gallery standing.',
    minSector: 3,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 90, tape: 5, redactions: 0 }),
  }),
  gallery_synthesize_cue: Object.freeze({
    id: 'gallery_synthesize_cue',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'synthesis',
    label: 'Synthesize Cue Core',
    description: 'Encodes a fresh Cue Core for Rig Frame socketing.',
    minSector: 3,
    minStandingTier: 2,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 110, tape: 6, redactions: 1 }),
  }),
  gallery_socket_assemble: Object.freeze({
    id: 'gallery_socket_assemble',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'socket',
    label: 'Optics Bench Socket Assembly',
    description: 'Aligns and inserts an Optic Lens or Cue Core into a Tier 5–6 Rig Frame.',
    minSector: 3,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 25, tape: 3, redactions: 0 }),
  }),
  gallery_socket_extract: Object.freeze({
    id: 'gallery_socket_extract',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'socket',
    label: 'Optics Bench Module Extraction',
    description: 'Safely unseats a socketed Optic Lens or Cue Core back to inventory.',
    minSector: 3,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 35, tape: 4, redactions: 0 }),
  }),
  gallery_optics_tune: Object.freeze({
    id: 'gallery_optics_tune',
    hubId: 'hub_gallery',
    serviceId: 'gallery_optics_bench',
    kind: 'upgrade',
    label: 'Optics Polish & Tier Tune',
    description: 'Promotes an Optic Lens or Cue Core by +1 tier (up to Tier 5) and sharpens its stat bonus.',
    minSector: 3,
    minStandingTier: 3,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 130, tape: 8, redactions: 1 }),
  }),
  bleach_mint_redaction: Object.freeze({
    id: 'bleach_mint_redaction',
    hubId: 'hub_bleach',
    serviceId: 'bleach_redaction_vault',
    kind: 'conversion',
    label: `Certify ${CURRENCY_NAMES.redactions}`,
    description: `Converts 120 Scrip and 8 ${CURRENCY_NAMES.tape} into 2 ${CURRENCY_NAMES.redactions}.`,
    minSector: 4,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 120, tape: 8, redactions: 0 }),
  }),
  bleach_declassify_redaction: Object.freeze({
    id: 'bleach_declassify_redaction',
    hubId: 'hub_bleach',
    serviceId: 'bleach_redaction_vault',
    kind: 'conversion',
    label: `Declassify ${ONE_CIPHER_KEY}`,
    description: `Converts 1 ${ONE_CIPHER_KEY} into ${DECLASSIFY_GAIN.scrip} Scrip and ${DECLASSIFY_GAIN.tape} ${CURRENCY_NAMES.tape}.`,
    minSector: 4,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 0, tape: 0, redactions: 1 }),
  }),
  bleach_affix_scrub: Object.freeze({
    id: 'bleach_affix_scrub',
    hubId: 'hub_bleach',
    serviceId: 'bleach_redaction_vault',
    kind: 'upgrade',
    label: 'Redaction Affix Scrub',
    description: 'Deterministically scrubs and rerolls one affix slot on an unlocked gear piece.',
    minSector: 4,
    minStandingTier: 1,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 80, tape: 0, redactions: 1 }),
  }),
  bleach_frame_ascend: Object.freeze({
    id: 'bleach_frame_ascend',
    hubId: 'hub_bleach',
    serviceId: 'bleach_redaction_vault',
    kind: 'upgrade',
    label: 'Rig Frame Ascension (Tier 5)',
    description:
      'Elevates a Tier 3–4 gear piece into a Tier 5 Socketed Rig Frame with dual Lens/Cue sockets.',
    minSector: 4,
    minStandingTier: 2,
    minFriction: 0,
    baseCost: Object.freeze({ scrip: 220, tape: 14, redactions: 3 }),
  }),
  collapse_paradox_imbue: Object.freeze({
    id: 'collapse_paradox_imbue',
    hubId: 'hub_collapse',
    serviceId: 'collapse_paradox_forge',
    kind: 'paradox',
    label: 'Paradox Frame Overclock (Tier 6)',
    description:
      'Recompiles a Tier 5 Rig Frame into a Tier 6 Unredacted Paradox item (requires Friction > 0).',
    minSector: 5,
    minStandingTier: 1,
    minFriction: 1,
    baseCost: Object.freeze({ scrip: 320, tape: 18, redactions: 5 }),
  }),
  collapse_paradox_forge: Object.freeze({
    id: 'collapse_paradox_forge',
    hubId: 'hub_collapse',
    serviceId: 'collapse_paradox_forge',
    kind: 'paradox',
    label: 'Fabricate Unredacted Paradox',
    description: 'Manifests a fresh Tier 6 Unredacted Paradox item gated on active Friction.',
    minSector: 5,
    minStandingTier: 2,
    minFriction: 10,
    baseCost: Object.freeze({ scrip: 380, tape: 22, redactions: 6 }),
  }),
  collapse_paradox_reforge: Object.freeze({
    id: 'collapse_paradox_reforge',
    hubId: 'hub_collapse',
    serviceId: 'collapse_paradox_forge',
    kind: 'paradox',
    label: 'Reforge Paradox Affixes',
    description: `Rewrites Paradox affixes on a Tier 6 item using active Friction and ${CURRENCY_NAMES.redactions}.`,
    minSector: 5,
    minStandingTier: 1,
    minFriction: 1,
    baseCost: Object.freeze({ scrip: 180, tape: 10, redactions: 3 }),
  }),
});
