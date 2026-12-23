export const ACT4_ENEMY_KINDS = [
  'drafting_drone',
  'cryo_lock_warden',
  'vellum_phantom',
  'monochrome_auditor',
] as const;
export type Act4EnemyKind = (typeof ACT4_ENEMY_KINDS)[number];
