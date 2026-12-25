/** What the boss bar shows. `hudSync/boss.ts` fills it from the living boss. */

/** Used while a boss has no archetype of its own. */
export const UNNAMED_BOSS_ID = 'vulc9_slag_construct';
export const UNNAMED_BOSS_NAME = 'VULC-9 SLAG CONSTRUCT';
/** The stagger gauge runs from 0 to this value. */
export const BOSS_STAGGER_MAX = 100;

export type BossHudStatus =
  'dormant' | 'intro' | 'idle' | 'windup' | 'active' | 'recovery' | 'staggered' | 'defeated';

export interface BossHudState {
  readonly id: string;
  readonly name: string;
  readonly level: number;
  readonly active: boolean;
  readonly defeated: boolean;
  readonly hp: number;
  readonly maxHp: number;
  /** 0 before the fight, then the phase the fight itself is in. */
  readonly phase: 0 | 1 | 2 | 3;
  readonly status: BossHudStatus;
  readonly staggerGauge: number;
  readonly staggered: boolean;
  readonly enraged: boolean;
}
