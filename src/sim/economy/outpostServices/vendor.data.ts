/** What the vendor of each outpost offers. */

import type { Item, Tier, WeaponClass } from '../../items';
import type { StockEntry } from '../../world/traits';
import type { OutpostServiceHubId, StandingTier } from './ids';

export interface OfferBlueprint {
  readonly minStandingTier: StandingTier;
  readonly tier: Tier;
  readonly kind?: Item['kind'];
  readonly weaponClass?: WeaponClass;
  readonly base?: string;
  readonly currency: StockEntry['currency'];
  readonly specialtyTag: string;
  readonly paradox?: boolean;
}

export const HUB_VENDOR_BLUEPRINTS: Readonly<Record<OutpostServiceHubId, readonly OfferBlueprint[]>> = {
  hub_foundry: [
    {
      minStandingTier: 1,
      tier: 2,
      kind: 'weapon',
      weaponClass: 'halberd',
      currency: 'scrip',
      specialtyTag: 'foundry_heavy_armament',
    },
    {
      minStandingTier: 1,
      tier: 2,
      kind: 'chest',
      currency: 'tape',
      specialtyTag: 'foundry_plate_rig',
    },
    {
      minStandingTier: 2,
      tier: 3,
      kind: 'weapon',
      weaponClass: 'shotgun',
      currency: 'scrip',
      specialtyTag: 'foundry_contraband_bore',
    },
    {
      minStandingTier: 3,
      tier: 3,
      kind: 'boots',
      currency: 'tape',
      specialtyTag: 'foundry_slag_treads',
    },
    {
      minStandingTier: 4,
      tier: 4,
      kind: 'weapon',
      currency: 'scrip',
      specialtyTag: 'foundry_apex_relic',
    },
  ],
  hub_gallery: [
    {
      minStandingTier: 1,
      tier: 3,
      kind: 'lens',
      currency: 'scrip',
      specialtyTag: 'gallery_lens_stock',
    },
    {
      minStandingTier: 1,
      tier: 3,
      kind: 'head',
      currency: 'scrip',
      specialtyTag: 'gallery_optic_visor',
    },
    {
      minStandingTier: 2,
      tier: 3,
      kind: 'cue',
      currency: 'redactions',
      specialtyTag: 'gallery_cue_core',
    },
    {
      minStandingTier: 3,
      tier: 4,
      kind: 'weapon',
      weaponClass: 'rifle',
      currency: 'scrip',
      specialtyTag: 'gallery_longlens_relic',
    },
    {
      minStandingTier: 4,
      tier: 5,
      kind: 'gloves',
      currency: 'scrip',
      specialtyTag: 'gallery_rig_frame',
    },
  ],
  hub_bleach: [
    {
      minStandingTier: 1,
      tier: 3,
      kind: 'lanyard',
      currency: 'scrip',
      specialtyTag: 'bleach_clearance_pass',
    },
    {
      minStandingTier: 1,
      tier: 4,
      kind: 'lens',
      base: 'lens_monochrome_bleach',
      currency: 'redactions',
      specialtyTag: 'bleach_monochrome_lens',
    },
    {
      minStandingTier: 2,
      tier: 4,
      kind: 'chest',
      currency: 'redactions',
      specialtyTag: 'bleach_archival_relic',
    },
    {
      minStandingTier: 3,
      tier: 5,
      kind: 'weapon',
      weaponClass: 'baton',
      currency: 'scrip',
      specialtyTag: 'bleach_socketed_frame',
    },
    {
      minStandingTier: 4,
      tier: 5,
      kind: 'head',
      currency: 'redactions',
      specialtyTag: 'bleach_apex_frame',
    },
  ],
  hub_collapse: [
    {
      minStandingTier: 1,
      tier: 4,
      kind: 'weapon',
      currency: 'scrip',
      specialtyTag: 'collapse_relic_armament',
    },
    {
      minStandingTier: 1,
      tier: 4,
      kind: 'cue',
      currency: 'redactions',
      specialtyTag: 'collapse_cue_stock',
    },
    {
      minStandingTier: 2,
      tier: 5,
      kind: 'chest',
      currency: 'scrip',
      specialtyTag: 'collapse_rig_frame',
    },
    {
      minStandingTier: 3,
      tier: 6,
      kind: 'weapon',
      currency: 'redactions',
      specialtyTag: 'collapse_paradox_weapon',
      paradox: true,
    },
    {
      minStandingTier: 4,
      tier: 6,
      kind: 'head',
      currency: 'redactions',
      specialtyTag: 'collapse_paradox_crown',
      paradox: true,
    },
  ],
};
