import { DEG, TAU } from './patterns';

/* -------------------------------------------------------------------------- */
/*  Sector 01 Capstone Boss Encounter: VULC-9 SLAG CONSTRUCT                  */
/* -------------------------------------------------------------------------- */

export const SECTOR1_BOSS_ID = 'vulc9_slag_construct' as const;
export const SECTOR1_BOSS_NAME = 'VULC-9 SLAG CONSTRUCT' as const;
export const SECTOR1_BOSS_MAX_HP = 1000;
export const SECTOR1_BOSS_INTRO_STEPS = 120;
export const SECTOR1_BOSS_SLAM_WINDUP_STEPS = 60;
export const SECTOR1_BOSS_STAGGER_MAX = 100;
export const SECTOR1_BOSS_STAGGER_DURATION_STEPS = 180;
export const SECTOR1_BOSS_VULNERABILITY_MULT = 1.5;
export const SECTOR1_BOSS_PHASE3_CADENCE_SCALE = 0.7;
export const SECTOR1_BOSS_PHASE3_ADD_COUNT = 3;
export const SECTOR1_BOSS_OUTPOST_DEBRIEF = 'outpost-04' as const;

export const SECTOR1_BOSS_PHASE_THRESHOLDS = {
  /** Phase 1 spans 100%-65% HP; strictly below 0.65 transitions to Phase 2. */
  phase2BelowRatio: 0.65,
  /** Phase 2 spans <65%-30% HP; strictly below 0.30 transitions to Phase 3. */
  phase3BelowRatio: 0.3,
} as const;

export const SECTOR1_BOSS_STAGGER_GAIN = {
  parrySlam: 25,
  dodgeSlam: 15,
} as const;

export const SECTOR1_BOSS_PAYOUT = {
  scrip: 250,
  tape: 12,
  redactions: 3,
} as const;

export type Sector1BossPhase = 0 | 1 | 2 | 3;

export type Sector1BossCombatPhase = 1 | 2 | 3;

export type Sector1BossPatternId = 'heavy_slag_slam' | 'sweeping_beam' | 'arc_barrage' | 'slag_barrage';

export type Sector1BossStatus =
  'dormant' | 'intro' | 'idle' | 'windup' | 'active' | 'recovery' | 'cooldown' | 'staggered' | 'defeated';

export interface Sector1BossPatternSpec {
  readonly id: Sector1BossPatternId;
  readonly callout: string;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly rangeMeters: number;
  readonly arcRad: number;
  readonly widthMeters: number;
  readonly baseDamage: number;
  readonly isHeavySlam: boolean;
}

export const SECTOR1_BOSS_PATTERN_SPECS: Readonly<Record<Sector1BossPatternId, Sector1BossPatternSpec>> = {
  heavy_slag_slam: {
    id: 'heavy_slag_slam',
    callout: 'VULC-9 HEAVY SLAG SLAM',
    windupSteps: SECTOR1_BOSS_SLAM_WINDUP_STEPS,
    activeSteps: 8,
    recoverySteps: 30,
    cooldownSteps: 36,
    rangeMeters: 5.5,
    arcRad: TAU,
    widthMeters: 1.4,
    baseDamage: 34,
    isHeavySlam: true,
  },
  sweeping_beam: {
    id: 'sweeping_beam',
    callout: 'THERMAL SWEEPING BEAM',
    windupSteps: 48,
    activeSteps: 10,
    recoverySteps: 24,
    cooldownSteps: 32,
    rangeMeters: 14.0,
    arcRad: 150 * DEG,
    widthMeters: 0.9,
    baseDamage: 24,
    isHeavySlam: false,
  },
  arc_barrage: {
    id: 'arc_barrage',
    callout: 'SLAG ARC BARRAGE',
    windupSteps: 44,
    activeSteps: 12,
    recoverySteps: 24,
    cooldownSteps: 26,
    rangeMeters: 11.0,
    arcRad: 120 * DEG,
    widthMeters: 0.85,
    baseDamage: 22,
    isHeavySlam: false,
  },
  slag_barrage: {
    id: 'slag_barrage',
    callout: 'MOLTEN SLAG BARRAGE',
    windupSteps: 40,
    activeSteps: 10,
    recoverySteps: 22,
    cooldownSteps: 24,
    rangeMeters: 9.5,
    arcRad: 90 * DEG,
    widthMeters: 1.1,
    baseDamage: 26,
    isHeavySlam: false,
  },
};

export const SECTOR1_PHASE_PATTERNS: Readonly<
  Record<Sector1BossCombatPhase, readonly Sector1BossPatternId[]>
> = {
  1: ['heavy_slag_slam', 'sweeping_beam'],
  2: ['heavy_slag_slam', 'arc_barrage', 'slag_barrage', 'sweeping_beam'],
  3: ['heavy_slag_slam', 'slag_barrage', 'arc_barrage', 'sweeping_beam'],
};

/** Resolves Sector 01 combat phase (1, 2, or 3) from current and maximum HP. */
export function resolveSector1BossPhase(hp: number, maxHp = SECTOR1_BOSS_MAX_HP): Sector1BossCombatPhase {
  if (!Number.isFinite(maxHp) || maxHp <= 0) return 3;
  if (!Number.isFinite(hp)) return 1;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio < SECTOR1_BOSS_PHASE_THRESHOLDS.phase3BelowRatio) return 3;
  if (ratio < SECTOR1_BOSS_PHASE_THRESHOLDS.phase2BelowRatio) return 2;
  return 1;
}

/** Resolves Sector 01 pattern timings for a given combat phase (Phase 3 is 30% faster). */
export function resolveSector1BossPatternTiming(
  pattern: Sector1BossPatternId,
  phase: Sector1BossCombatPhase,
): { windupSteps: number; activeSteps: number; recoverySteps: number; cooldownSteps: number } {
  const spec = SECTOR1_BOSS_PATTERN_SPECS[pattern];
  const scale = phase === 3 ? SECTOR1_BOSS_PHASE3_CADENCE_SCALE : 1;
  return {
    windupSteps: Math.max(1, Math.round(spec.windupSteps * scale)),
    activeSteps: Math.max(1, Math.round(spec.activeSteps * scale)),
    recoverySteps: Math.max(1, Math.round(spec.recoverySteps * scale)),
    cooldownSteps: Math.max(1, Math.round(spec.cooldownSteps * scale)),
  };
}
