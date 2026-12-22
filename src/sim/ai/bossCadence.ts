/** How the boss speeds up from phase to phase. */
export type BossPhase = 1 | 2 | 3;

/** Every boss attack is heavy, so its marker shows at least this long (spec combat-fairness). */
const MIN_WINDUP_TICKS = 30;

export interface BossPhaseCadence {
  readonly phase: BossPhase;
  readonly designation: string;
  readonly windupScale: number;
  readonly activeScale: number;
  readonly recoveryScale: number;
  readonly cooldownTicks: number;
  readonly damageScale: number;
  readonly rangeScale: number;
  readonly extraSubCount: number;
  readonly moveSpeedScale: number;
}

export const BOSS_PHASE_CADENCE: Readonly<Record<BossPhase, BossPhaseCadence>> = {
  1: {
    phase: 1,
    designation: 'CALIBRATION PROTOCOL',
    windupScale: 1.0,
    activeScale: 1.0,
    recoveryScale: 1.0,
    cooldownTicks: 36,
    damageScale: 1.0,
    rangeScale: 1.0,
    extraSubCount: 0,
    moveSpeedScale: 1.0,
  },
  2: {
    phase: 2,
    designation: 'OVERCLOCK ESCALATION',
    windupScale: 0.85,
    activeScale: 1.0,
    recoveryScale: 0.82,
    cooldownTicks: 24,
    damageScale: 1.2,
    rangeScale: 1.08,
    extraSubCount: 1,
    moveSpeedScale: 1.15,
  },
  3: {
    phase: 3,
    designation: 'CORE CRITICALITY',
    windupScale: 0.7,
    activeScale: 1.0,
    recoveryScale: 0.65,
    cooldownTicks: 14,
    damageScale: 1.45,
    rangeScale: 1.18,
    extraSubCount: 2,
    moveSpeedScale: 1.32,
  },
};

/** Wind-up steps of a pattern in a phase. */
export function phaseWindupTicks(baseTicks: number, phase: BossPhase): number {
  return Math.max(MIN_WINDUP_TICKS, Math.round(baseTicks * BOSS_PHASE_CADENCE[phase].windupScale));
}
