export const ACT3_ENEMY_KINDS = [
  'refractive_sentinel',
  'prism_caster',
  'optic_stalker',
  'monolith_warden',
] as const;
export type Act3EnemyKind = (typeof ACT3_ENEMY_KINDS)[number];
