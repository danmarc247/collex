/** Ids of the Sector IV enemies, affixes, bosses and reward profiles. */

export { ACT4_ENEMY_KINDS, type Act4EnemyKind } from './enemyKinds';

export const ACT4_AFFIX_IDS = [
  'refracted',
  'volatile',
  'reinforced',
  'silencing',
  'overexposed',
  'bleached_stasis',
] as const;
export type Act4AffixId = (typeof ACT4_AFFIX_IDS)[number];

export const ACT4_ZONE_BOSS_IDS = ['alabaster_coral', 'compass_vector', 'gold_veined_titan'] as const;
export type Act4ZoneBossId = (typeof ACT4_ZONE_BOSS_IDS)[number];

export const ACT4_CAPSTONE_BOSS_ID = 'ink_colossus' as const;
export type Act4CapstoneBossId = typeof ACT4_CAPSTONE_BOSS_ID;

export type Act4RewardProfileId = 'act4_common' | 'act4_elite' | 'act4_zone_boss' | 'act4_capstone_boss';
