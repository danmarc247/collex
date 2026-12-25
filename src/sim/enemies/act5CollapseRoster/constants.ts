/** Ids, enemy kinds, timing constants and rounding helpers of the Sector V Collapse roster. */

export const ACT5_ENEMY_KINDS = ['synaptic_weaver', 'astrolabe_arbiter', 'void_fracture_hound'] as const;
export type Act5EnemyKind = (typeof ACT5_ENEMY_KINDS)[number];

export const ACT5_AFFIX_IDS = [
  'paradox_tethered',
  'astrolabe_bastion',
  'temporal_fracture',
  'synaptic_overload',
  'void_echo',
  'collapse_catalyst',
] as const;
export type Act5AffixId = (typeof ACT5_AFFIX_IDS)[number];

export const ACT5_ZONE_BOSS_IDS = ['splintered_weaver', 'celestial_parallax', 'cortex_node_zero'] as const;
export type Act5ZoneBossId = (typeof ACT5_ZONE_BOSS_IDS)[number];

export const ACT5_FINALE_BOSS_ID = 'wet_room_interlocutor' as const;
export type Act5FinaleBossId = typeof ACT5_FINALE_BOSS_ID;

export type Act5RewardProfileId = 'act5_common' | 'act5_elite' | 'act5_zone_boss' | 'act5_finale_boss';

export const ACT5_TEMPORAL_DISTORTION_DURATION_STEPS = 60;
export const ACT5_SINGULARITY_COUNTDOWN_STEPS = 300;

/** Rounding of the values the Sector V mechanics report. */
export function round4(value: number): number {
  return Number(value.toFixed(4));
}
