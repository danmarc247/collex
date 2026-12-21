/** Sector II: the ids and names each boss is known by. */

import type { Sector2ZoneId } from './zones.data';

export type Sector2ZoneBossId = 'monolith_arbiter' | 'copper_oxide_prime' | 'amber_manifold';
export type Sector2BossCanonicalId = Sector2ZoneBossId | 'cobalt_leviathan';
export type Sector2BossProgressId =
  'monolith_arbiter' | 'copper_oxide_king' | 'amber_hydra' | 'cobalt_leviathan';

export interface Sector2BossAliasEntry {
  readonly zoneId: Sector2ZoneId;
  readonly progressBossId: Sector2BossProgressId;
  readonly canonicalBossId: Sector2BossCanonicalId;
  readonly displayName: string;
  readonly aliases: readonly string[];
  readonly isCapstone: boolean;
  readonly glbPath: string;
}

export const SECTOR2_BOSS_ALIAS_TABLE: readonly Sector2BossAliasEntry[] = [
  {
    zoneId: 'sodium_lightbox',
    progressBossId: 'monolith_arbiter',
    canonicalBossId: 'monolith_arbiter',
    displayName: 'MONOLITH ARBITER',
    aliases: ['monolith_arbiter'],
    isCapstone: false,
    glbPath: '/assets/bosses/boss_02_cobalt_leviathan.glb',
  },
  {
    zoneId: 'ferrofluid_forge',
    progressBossId: 'copper_oxide_king',
    canonicalBossId: 'copper_oxide_prime',
    displayName: 'COPPER-OXIDE PRIME',
    aliases: ['copper_oxide_king', 'copper_oxide_prime'],
    isCapstone: false,
    glbPath: '/assets/bosses/boss_02_cobalt_leviathan.glb',
  },
  {
    zoneId: 'amber_dew',
    progressBossId: 'amber_hydra',
    canonicalBossId: 'amber_manifold',
    displayName: 'AMBER MANIFOLD',
    aliases: ['amber_hydra', 'amber_manifold'],
    isCapstone: false,
    glbPath: '/assets/bosses/boss_02_cobalt_leviathan.glb',
  },
  {
    zoneId: 'amber_dew',
    progressBossId: 'cobalt_leviathan',
    canonicalBossId: 'cobalt_leviathan',
    displayName: 'COBALT LEVIATHAN',
    aliases: ['cobalt_leviathan'],
    isCapstone: true,
    glbPath: '/assets/bosses/boss_02_cobalt_leviathan.glb',
  },
] as const;
