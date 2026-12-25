/** Ids, enemy kinds and timing constants of the Sector III Gallery roster. */

export const ACT3_ENEMY_KINDS = [
  'refractive_sentinel',
  'prism_caster',
  'optic_stalker',
  'monolith_warden',
] as const;
export type Act3EnemyKind = (typeof ACT3_ENEMY_KINDS)[number];

export const ACT3_AFFIX_IDS = [
  'prism_shielded',
  'refractive_mirror',
  'chromatic_split',
  'optic_mirage',
  'ultraviolet_flare',
  'monolith_bastion',
] as const;
export type Act3AffixId = (typeof ACT3_AFFIX_IDS)[number];

export const ACT3_ZONE_BOSS_IDS = [
  'ultraviolet_choreographer',
  'three_panel_warden',
  'ruby_chevron_prime',
] as const;
export type Act3ZoneBossId = (typeof ACT3_ZONE_BOSS_IDS)[number];

export const ACT3_CAPSTONE_BOSS_ID = 'chrome_dreadnought' as const;
export type Act3CapstoneBossId = typeof ACT3_CAPSTONE_BOSS_ID;

export type Act3RewardProfileId = 'act3_common' | 'act3_elite' | 'act3_zone_boss' | 'act3_capstone_boss';

export const ACT3_BEAM_SPLIT_TELEGRAPH_STEPS = 90;
export const ACT3_BEAM_SPLIT_CONVERGING_COUNT = 3;
