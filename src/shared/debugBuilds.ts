export const DEBUG_LEVELS = [1, 5, 10, 15, 20, 27, 30] as const;
export type DebugLevel = (typeof DEBUG_LEVELS)[number];
export const DEBUG_WEAPONS = {
  vanguard_breacher: 'halberd',
  arc_technician: 'shotgun',
  optic_marksman: 'rifle',
} as const;
