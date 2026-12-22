/** Sector III: how enemies die, per archetype and rare variant. */

import type { EnemyKind } from '../../level';
import type { Act3EnemyKind } from '../act3GalleryRoster';
import type { Sector3ZoneId } from './zones.data';

export type Sector3BossDeathArchetype = 'chrome_dreadnought';

export type Sector3RareDeathVariant =
  | 'sheared_scanline_collapse'
  | 'filigree_ink_unravel'
  | 'capacitor_arc_shortout'
  | 'prism_refraction_shatter';

export type Sector3FloorResiduePaint = 'CRIMSON' | 'AMBER' | 'CYAN' | 'FOAM';

export interface Sector3DeathChoreographySpec {
  readonly bossArchetype: Sector3BossDeathArchetype;
  readonly bossDurationSeconds: 2.35;
  readonly bossEmissiveHex: 0x7a3cff;
  readonly bossFoleyPrefix: 'boss_death_chrome';
  readonly bossShockwaveMaxM: 5.2;
  readonly bossStainMaxM: 3.1;
  readonly rareVariantByBaseKind: Readonly<Record<Exclude<EnemyKind, 'understudy'>, Sector3RareDeathVariant>>;
  readonly rareVariantByGalleryArchetype: Readonly<Record<Act3EnemyKind, Sector3RareDeathVariant>>;
  readonly rareDurationSeconds: Readonly<Record<Sector3RareDeathVariant, number>>;
  readonly commonDissolveFoamSteps: 300;
  readonly commonResiduePaintByZone: Readonly<Record<Sector3ZoneId, Sector3FloorResiduePaint>>;
}

export const SECTOR3_DEATH_CHOREOGRAPHY: Sector3DeathChoreographySpec = {
  bossArchetype: 'chrome_dreadnought',
  bossDurationSeconds: 2.35,
  bossEmissiveHex: 0x7a3cff,
  bossFoleyPrefix: 'boss_death_chrome',
  bossShockwaveMaxM: 5.2,
  bossStainMaxM: 3.1,
  rareVariantByBaseKind: {
    runner: 'sheared_scanline_collapse',
    heretic: 'prism_refraction_shatter',
    drone: 'capacitor_arc_shortout',
    enforcer: 'filigree_ink_unravel',
    standin: 'prism_refraction_shatter',
  },
  rareVariantByGalleryArchetype: {
    refractive_sentinel: 'prism_refraction_shatter',
    prism_caster: 'capacitor_arc_shortout',
    optic_stalker: 'sheared_scanline_collapse',
    monolith_warden: 'filigree_ink_unravel',
  },
  rareDurationSeconds: {
    sheared_scanline_collapse: 0.56,
    filigree_ink_unravel: 0.66,
    capacitor_arc_shortout: 0.52,
    prism_refraction_shatter: 0.68,
  },
  commonDissolveFoamSteps: 300,
  commonResiduePaintByZone: {
    bloom_gallery: 'CYAN',
    triptych_monolith: 'FOAM',
    polarized_prism: 'CRIMSON',
  },
};
