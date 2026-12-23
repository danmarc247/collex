export const ACT2_ENEMY_KINDS = [
  'foundry_smelter',
  'ferrofluid_hound',
  'sodium_arc_drone',
  'slag_brute',
] as const;
export type Act2EnemyKind = (typeof ACT2_ENEMY_KINDS)[number];
