/** Ids of the Sector II enemies, affixes, bosses and reward profiles. */

export const ACT2_ENEMY_KINDS = [
  'foundry_smelter',
  'ferrofluid_hound',
  'sodium_arc_drone',
  'slag_brute',
] as const;
export type Act2EnemyKind = (typeof ACT2_ENEMY_KINDS)[number];

export const ACT2_AFFIX_IDS = [
  'volatile',
  'vampiric',
  'shielded',
  'phased',
  'ferrofluid_surge',
  'thermal_crucible',
] as const;
export type Act2AffixId = (typeof ACT2_AFFIX_IDS)[number];

export const ACT2_ZONE_BOSS_IDS = ['monolith_arbiter', 'copper_oxide_king', 'amber_hydra'] as const;
export type Act2ZoneBossId = (typeof ACT2_ZONE_BOSS_IDS)[number];

export const ACT2_CAPSTONE_BOSS_ID = 'cobalt_leviathan' as const;
export type Act2CapstoneBossId = typeof ACT2_CAPSTONE_BOSS_ID;

export type Act2ZoneBossCanonicalAlias = 'copper_oxide_prime' | 'amber_manifold';
export type Act2AnyBossId = Act2ZoneBossId | Act2ZoneBossCanonicalAlias | Act2CapstoneBossId;

export type Act2RewardProfileId = 'act2_common' | 'act2_elite' | 'act2_zone_boss' | 'act2_capstone_boss';
