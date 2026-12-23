import { BOSS_PHASE_CADENCE, type BossPhase, phaseWindupTicks } from '../bossCadence';

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

/** Fixed simulation step duration in seconds (60 Hz). */
export const BOSS_STEP_SECONDS = 1 / 60;

/** Normalized HP ratio thresholds dividing the 3 End Boss phases. */
export const BOSS_PHASE_THRESHOLDS = {
  /** Strictly above 0.66 => Phase 1; <= 0.66 => Phase 2. */
  phase2MaxRatio: 0.66,
  /** At or below 0.33 => Phase 3. */
  phase3MaxRatio: 0.33,
} as const;

export type BossPatternId = 'cleave_sweep' | 'halo_charge' | 'piercing_lance' | 'ground_fissure';

export type BossTelegraphShape = 'arc' | 'halo_ring' | 'beam' | 'fissure';

export type BossSequencerStatus = 'idle' | 'windup' | 'active' | 'recovery' | 'cooldown';

export const BOSS_PATTERN_IDS: readonly BossPatternId[] = [
  'cleave_sweep',
  'halo_charge',
  'piercing_lance',
  'ground_fissure',
] as const;

export interface BossPatternBaseSpec {
  readonly id: BossPatternId;
  readonly callout: string;
  readonly shape: BossTelegraphShape;
  readonly baseWindupTicks: number;
  readonly baseActiveTicks: number;
  readonly baseRecoveryTicks: number;
  /** Full angular width in radians (TAU = 360 deg). */
  readonly arcRad: number;
  /** Outer reach / beam length / outer ring radius in metres. */
  readonly rangeMeters: number;
  /** Inner safe-zone radius in metres (non-zero for concentric halo rings). */
  readonly innerRadiusMeters: number;
  /** Beam or fissure corridor width in metres. */
  readonly widthMeters: number;
  readonly baseSubCount: number;
  readonly baseDamageMult: number;
  readonly knockbackMeters: number;
}

export const BOSS_PATTERN_SPECS: Readonly<Record<BossPatternId, BossPatternBaseSpec>> = {
  cleave_sweep: {
    id: 'cleave_sweep',
    callout: 'MULTI-RIBBON KINETIC CLEAVE',
    shape: 'arc',
    baseWindupTicks: 36,
    baseActiveTicks: 6,
    baseRecoveryTicks: 28,
    arcRad: 210 * DEG,
    rangeMeters: 5.2,
    innerRadiusMeters: 0,
    widthMeters: 0.65,
    baseSubCount: 3,
    baseDamageMult: 1.0,
    knockbackMeters: 2.8,
  },
  halo_charge: {
    id: 'halo_charge',
    callout: 'CONCENTRIC HALO CAPACITOR DISCHARGE',
    shape: 'halo_ring',
    baseWindupTicks: 42,
    baseActiveTicks: 8,
    baseRecoveryTicks: 30,
    arcRad: TAU,
    rangeMeters: 6.4,
    innerRadiusMeters: 1.6,
    widthMeters: 0.8,
    baseSubCount: 2,
    baseDamageMult: 1.15,
    knockbackMeters: 3.2,
  },
  piercing_lance: {
    id: 'piercing_lance',
    callout: 'HIGH-VELOCITY PIERCING LANCE',
    shape: 'beam',
    baseWindupTicks: 32,
    baseActiveTicks: 10,
    baseRecoveryTicks: 26,
    arcRad: 12 * DEG,
    rangeMeters: 18.0,
    innerRadiusMeters: 0,
    widthMeters: 0.9,
    baseSubCount: 1,
    baseDamageMult: 1.25,
    knockbackMeters: 2.2,
  },
  ground_fissure: {
    id: 'ground_fissure',
    callout: 'BRANCHING ARC-GROUND FISSURE',
    shape: 'fissure',
    baseWindupTicks: 40,
    baseActiveTicks: 12,
    baseRecoveryTicks: 30,
    arcRad: 135 * DEG,
    rangeMeters: 12.5,
    innerRadiusMeters: 0.8,
    widthMeters: 0.75,
    baseSubCount: 3,
    baseDamageMult: 1.1,
    knockbackMeters: 2.4,
  },
};

export interface BossPatternPlan {
  readonly pattern: BossPatternId;
  readonly phase: BossPhase;
  readonly callout: string;
  readonly shape: BossTelegraphShape;
  readonly windupTicks: number;
  readonly activeTicks: number;
  readonly recoveryTicks: number;
  readonly cooldownTicks: number;
  readonly totalCycleTicks: number;
  readonly arcRad: number;
  readonly rangeMeters: number;
  readonly innerRadiusMeters: number;
  readonly widthMeters: number;
  readonly subCount: number;
  readonly damageMultiplier: number;
  readonly knockbackMeters: number;
}

/** Resolves the End Boss HP phase from a normalized `[0, 1]` HP ratio. */
export function resolveBossPhaseFromRatio(hpRatio: number): BossPhase {
  if (!Number.isFinite(hpRatio)) return 1;
  const clamped = Math.max(0, Math.min(1, hpRatio));
  if (clamped <= BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 3;
  if (clamped <= BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 2;
  return 1;
}

/** Resolves the End Boss HP phase from current and maximum HP values. */
export function resolveBossPhase(hp: number, maxHp: number): BossPhase {
  if (!Number.isFinite(maxHp) || maxHp <= 0) return 3;
  return resolveBossPhaseFromRatio(hp / maxHp);
}

/** Computes exact tick counts and geometry dimensions for a `(pattern, phase)` pair. */
export function resolvePatternPlan(pattern: BossPatternId, phase: BossPhase): BossPatternPlan {
  const base = BOSS_PATTERN_SPECS[pattern];
  const cadence = BOSS_PHASE_CADENCE[phase];
  const windupTicks = phaseWindupTicks(base.baseWindupTicks, phase);
  const activeTicks = Math.max(1, Math.round(base.baseActiveTicks * cadence.activeScale));
  const recoveryTicks = Math.max(1, Math.round(base.baseRecoveryTicks * cadence.recoveryScale));
  const cooldownTicks = cadence.cooldownTicks;
  const rangeMeters = Number((base.rangeMeters * cadence.rangeScale).toFixed(3));
  const innerRadiusMeters =
    base.innerRadiusMeters > 0
      ? Number((base.innerRadiusMeters * (1 + (cadence.rangeScale - 1) * 0.5)).toFixed(3))
      : 0;
  const arcRad = base.arcRad >= TAU ? TAU : Math.min(TAU, base.arcRad + (phase - 1) * 10 * DEG);

  return {
    pattern,
    phase,
    callout: base.callout,
    shape: base.shape,
    windupTicks,
    activeTicks,
    recoveryTicks,
    cooldownTicks,
    totalCycleTicks: windupTicks + activeTicks + recoveryTicks + cooldownTicks,
    arcRad,
    rangeMeters,
    innerRadiusMeters,
    widthMeters: base.widthMeters,
    subCount: base.baseSubCount + cadence.extraSubCount,
    damageMultiplier: Number((base.baseDamageMult * cadence.damageScale).toFixed(3)),
    knockbackMeters: base.knockbackMeters,
  };
}
