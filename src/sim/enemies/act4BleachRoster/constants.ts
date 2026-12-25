/** Ids, enemy kinds and timing constants of the Sector IV Bleached Space roster. */

export const ACT4_ENEMY_KINDS = [
  'drafting_drone',
  'cryo_lock_warden',
  'vellum_phantom',
  'monochrome_auditor',
] as const;
export type Act4EnemyKind = (typeof ACT4_ENEMY_KINDS)[number];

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

export const ACT4_DRAFTING_FIRE_INTERVAL_STEPS = 60;
export const ACT4_OVEREXPOSURE_TELEGRAPH_STEPS = 90;
export const ACT4_OVEREXPOSURE_BEAM_COUNT = 4;
