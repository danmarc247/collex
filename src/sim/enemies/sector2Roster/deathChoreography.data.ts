/** Sector II: how enemies die, per archetype and rare variant. */

import type { EnemyKind } from '../../level';
import type { Act2EnemyKind } from '../act2FoundryRoster';
import type { Sector2ZoneId } from './zones.data';

export type Sector2BossDeathArchetype = 'cobalt_leviathan';

export type Sector2RareDeathVariant =
  'sheared_scanline_collapse' | 'filigree_ink_unravel' | 'capacitor_arc_shortout' | 'thermal_slag_meltdown';

export type Sector2FloorResiduePaint = 'CRIMSON' | 'AMBER' | 'CYAN' | 'FOAM';

export interface Sector2DeathChoreographySpec {
  readonly bossArchetype: Sector2BossDeathArchetype;
  readonly bossDurationSeconds: 2.25;
  readonly bossEmissiveHex: 0x18e0d0;
  readonly bossFoleyPrefix: 'boss_death_cobalt';
  readonly bossShockwaveMaxM: 4.8;
  readonly bossStainMaxM: 2.9;
  readonly rareVariantByBaseKind: Readonly<Record<Exclude<EnemyKind, 'understudy'>, Sector2RareDeathVariant>>;
  readonly rareVariantByFoundryArchetype: Readonly<Record<Act2EnemyKind, Sector2RareDeathVariant>>;
  readonly rareDurationSeconds: Readonly<Record<Sector2RareDeathVariant, number>>;
  readonly commonDissolveFoamSteps: 300;
  readonly commonResiduePaintByZone: Readonly<Record<Sector2ZoneId, Sector2FloorResiduePaint>>;
}

export const SECTOR2_DEATH_CHOREOGRAPHY: Sector2DeathChoreographySpec = {
  bossArchetype: 'cobalt_leviathan',
  bossDurationSeconds: 2.25,
  bossEmissiveHex: 0x18e0d0,
  bossFoleyPrefix: 'boss_death_cobalt',
  bossShockwaveMaxM: 4.8,
  bossStainMaxM: 2.9,
  rareVariantByBaseKind: {
    runner: 'sheared_scanline_collapse',
    heretic: 'filigree_ink_unravel',
    drone: 'capacitor_arc_shortout',
    enforcer: 'thermal_slag_meltdown',
    standin: 'sheared_scanline_collapse',
  },
  rareVariantByFoundryArchetype: {
    foundry_smelter: 'thermal_slag_meltdown',
    ferrofluid_hound: 'sheared_scanline_collapse',
    sodium_arc_drone: 'capacitor_arc_shortout',
    slag_brute: 'thermal_slag_meltdown',
  },
  rareDurationSeconds: {
    sheared_scanline_collapse: 0.56,
    filigree_ink_unravel: 0.66,
    capacitor_arc_shortout: 0.52,
    thermal_slag_meltdown: 0.7,
  },
  commonDissolveFoamSteps: 300,
  commonResiduePaintByZone: {
    sodium_lightbox: 'AMBER',
    ferrofluid_forge: 'CYAN',
    amber_dew: 'CRIMSON',
  },
};
