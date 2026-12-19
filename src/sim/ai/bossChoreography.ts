/**
 * Pure Headless End Boss Choreography & Phase Sequencer (`src/sim/ai/`).
 *
 * Implements the deterministic `1/60 s` fixed-step combat choreography for THE INTERLOCUTOR
 * (`ref-65` / `ref-66`):
 *  - 3 HP phases (`1: >66%`, `2: 33–66%`, `3: <=33%`) with escalating cadence and geometry.
 *  - 4 telegraphed attack patterns (`cleave_sweep`, `halo_charge`, `piercing_lance`, `ground_fissure`)
 *    with exact windup, active, and recovery tick windows and world-space telegraph/hit segments.
 *
 * Zero Three.js, zero DOM, zero wall-clock or unseeded randomness.
 */
import { createRng, deriveSeed } from '../rng';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/** Fixed simulation step duration in seconds (60 Hz). */
export const BOSS_STEP_SECONDS = 1 / 60;

/** Normalized HP ratio thresholds dividing the 3 End Boss phases. */
export const BOSS_PHASE_THRESHOLDS = {
  /** Strictly above 0.66 => Phase 1; <= 0.66 => Phase 2. */
  phase2MaxRatio: 0.66,
  /** At or below 0.33 => Phase 3. */
  phase3MaxRatio: 0.33,
} as const;

export type BossPhase = 1 | 2 | 3;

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

export interface BossTelegraphSegment {
  readonly kind: 'arc_ribbon' | 'halo_ring' | 'beam_ray' | 'fissure_branch';
  readonly index: number;
  readonly startX: number;
  readonly startZ: number;
  readonly endX: number;
  readonly endZ: number;
  readonly angle: number;
  readonly arcRad: number;
  readonly radiusMeters: number;
  readonly widthMeters: number;
}

export interface BossAttackInstance {
  readonly attackIndex: number;
  readonly pattern: BossPatternId;
  readonly phase: BossPhase;
  readonly callout: string;
  readonly shape: BossTelegraphShape;
  readonly originX: number;
  readonly originZ: number;
  readonly targetX: number;
  readonly targetZ: number;
  readonly angle: number;
  readonly windupTicks: number;
  readonly activeTicks: number;
  readonly recoveryTicks: number;
  readonly arcRad: number;
  readonly rangeMeters: number;
  readonly innerRadiusMeters: number;
  readonly widthMeters: number;
  readonly subCount: number;
  readonly damageMultiplier: number;
  readonly knockbackMeters: number;
  readonly segments: readonly BossTelegraphSegment[];
}

export type BossChoreographyEvent =
  | {
      readonly type: 'phase_transition';
      readonly tick: number;
      readonly from: BossPhase;
      readonly to: BossPhase;
      readonly hpRatio: number;
    }
  | {
      readonly type: 'telegraph_start';
      readonly tick: number;
      readonly attackIndex: number;
      readonly pattern: BossPatternId;
      readonly phase: BossPhase;
      readonly attack: BossAttackInstance;
    }
  | {
      readonly type: 'attack_active';
      readonly tick: number;
      readonly attackIndex: number;
      readonly pattern: BossPatternId;
      readonly phase: BossPhase;
      readonly attack: BossAttackInstance;
    }
  | {
      readonly type: 'attack_recover';
      readonly tick: number;
      readonly attackIndex: number;
      readonly pattern: BossPatternId;
      readonly phase: BossPhase;
    }
  | {
      readonly type: 'attack_end';
      readonly tick: number;
      readonly attackIndex: number;
      readonly pattern: BossPatternId;
      readonly phase: BossPhase;
    };

export interface BossChoreographyStepInput {
  readonly hp: number;
  readonly maxHp: number;
  readonly bossX: number;
  readonly bossZ: number;
  readonly targetX: number;
  readonly targetZ: number;
  readonly paused?: boolean;
}

export interface BossChoreographyStepResult {
  readonly tick: number;
  readonly phase: BossPhase;
  readonly status: BossSequencerStatus;
  readonly statusTick: number;
  readonly cooldownRemaining: number;
  readonly activeAttack: BossAttackInstance | null;
  readonly telegraphingAttack: BossAttackInstance | null;
  readonly events: readonly BossChoreographyEvent[];
}

export interface BossChoreographySnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly phase: BossPhase;
  readonly status: BossSequencerStatus;
  readonly statusTick: number;
  readonly cooldownRemaining: number;
  readonly attackCount: number;
  readonly cycleCount: number;
  readonly lastPattern: BossPatternId | null;
  readonly bag: readonly BossPatternId[];
  readonly currentAttack: BossAttackInstance | null;
  readonly phaseTransitions: readonly { tick: number; from: BossPhase; to: BossPhase }[];
}

export interface BossChoreographyState {
  seed: number;
  tick: number;
  phase: BossPhase;
  status: BossSequencerStatus;
  statusTick: number;
  cooldownRemaining: number;
  attackCount: number;
  cycleCount: number;
  lastPattern: BossPatternId | null;
  bag: BossPatternId[];
  currentAttack: BossAttackInstance | null;
  phaseTransitions: { tick: number; from: BossPhase; to: BossPhase }[];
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
  const windupTicks = Math.max(1, Math.round(base.baseWindupTicks * cadence.windupScale));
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

/** Shortest signed angle difference in `[-PI, PI]`. */
function angleDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Shortest distance from point `(px, pz)` to line segment `(x1, z1)-(x2, z2)`. */
function pointToSegmentDist(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-12) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / lenSq));
  const projX = x1 + vx * t;
  const projZ = z1 + vz * t;
  return Math.hypot(px - projX, pz - projZ);
}

/** Builds deterministic world-space telegraph & hit segments for a concrete attack instance. */
export function buildAttackSegments(
  plan: BossPatternPlan,
  originX: number,
  originZ: number,
  angle: number,
  seed: number,
  attackIndex: number,
): readonly BossTelegraphSegment[] {
  const segments: BossTelegraphSegment[] = [];
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);

  switch (plan.pattern) {
    case 'cleave_sweep': {
      // Multi-ribbon concentric arc bands spanning inner-to-outer cleave reach.
      const count = plan.subCount;
      for (let i = 0; i < count; i++) {
        const fraction = count === 1 ? 1 : 0.48 + (0.52 * i) / (count - 1);
        const radius = Number((plan.rangeMeters * fraction).toFixed(3));
        const endX = Number((originX + sin * radius).toFixed(4));
        const endZ = Number((originZ + cos * radius).toFixed(4));
        segments.push({
          kind: 'arc_ribbon',
          index: i,
          startX: originX,
          startZ: originZ,
          endX,
          endZ,
          angle,
          arcRad: plan.arcRad,
          radiusMeters: radius,
          widthMeters: plan.widthMeters,
        });
      }
      break;
    }

    case 'halo_charge': {
      // Concentric geometric halo charge rings from innerRadiusMeters to rangeMeters.
      const count = plan.subCount;
      const span = Math.max(0.5, plan.rangeMeters - plan.innerRadiusMeters);
      for (let i = 0; i < count; i++) {
        const fraction = count === 1 ? 1 : i / (count - 1);
        const radius = Number((plan.innerRadiusMeters + span * fraction).toFixed(3));
        segments.push({
          kind: 'halo_ring',
          index: i,
          startX: originX,
          startZ: originZ,
          endX: originX,
          endZ: originZ,
          angle: 0,
          arcRad: TAU,
          radiusMeters: radius,
          widthMeters: plan.widthMeters,
        });
      }
      break;
    }

    case 'piercing_lance': {
      // Primary axial beam + phase-escalated flank rails along the firing vector.
      const count = plan.subCount;
      const spreadStep = 14 * DEG;
      for (let i = 0; i < count; i++) {
        const offsetIndex = i - (count - 1) / 2;
        const rayAngle = angle + offsetIndex * spreadStep;
        const endX = Number((originX + Math.sin(rayAngle) * plan.rangeMeters).toFixed(4));
        const endZ = Number((originZ + Math.cos(rayAngle) * plan.rangeMeters).toFixed(4));
        segments.push({
          kind: 'beam_ray',
          index: i,
          startX: originX,
          startZ: originZ,
          endX,
          endZ,
          angle: rayAngle,
          arcRad: plan.arcRad,
          radiusMeters: plan.rangeMeters,
          widthMeters: i === Math.floor(count / 2) ? plan.widthMeters : plan.widthMeters * 0.75,
        });
      }
      break;
    }

    case 'ground_fissure': {
      // Primary branching ground lightning fissures + deterministic forked sub-branches.
      const rng = createRng(deriveSeed(seed, `fissure:${attackIndex}:p${plan.phase}`));
      const primaryCount = plan.subCount;
      const halfCone = plan.arcRad * 0.5;
      let segIdx = 0;

      for (let i = 0; i < primaryCount; i++) {
        const t = primaryCount === 1 ? 0 : (i / (primaryCount - 1)) * 2 - 1;
        const jitter = rng.range(-6 * DEG, 6 * DEG);
        const branchAngle = angle + t * halfCone + jitter;
        const branchLen = Number((plan.rangeMeters * rng.range(0.84, 1.0)).toFixed(3));
        const sx = Number((originX + Math.sin(branchAngle) * plan.innerRadiusMeters).toFixed(4));
        const sz = Number((originZ + Math.cos(branchAngle) * plan.innerRadiusMeters).toFixed(4));
        const ex = Number((originX + Math.sin(branchAngle) * branchLen).toFixed(4));
        const ez = Number((originZ + Math.cos(branchAngle) * branchLen).toFixed(4));

        segments.push({
          kind: 'fissure_branch',
          index: segIdx++,
          startX: sx,
          startZ: sz,
          endX: ex,
          endZ: ez,
          angle: branchAngle,
          arcRad: 0,
          radiusMeters: branchLen,
          widthMeters: plan.widthMeters,
        });

        // Deterministic secondary fork splitting out from the midpoint in Phases 2 and 3 (and center in Phase 1).
        if (plan.phase >= 2 || i === Math.floor(primaryCount / 2)) {
          const midDist = branchLen * 0.52;
          const mx = Number((originX + Math.sin(branchAngle) * midDist).toFixed(4));
          const mz = Number((originZ + Math.cos(branchAngle) * midDist).toFixed(4));
          const forkSide = i % 2 === 0 ? 1 : -1;
          const forkAngle = branchAngle + forkSide * rng.range(20 * DEG, 34 * DEG);
          const forkLen = branchLen * 0.48;
          const fx = Number((mx + Math.sin(forkAngle) * forkLen).toFixed(4));
          const fz = Number((mz + Math.cos(forkAngle) * forkLen).toFixed(4));
          segments.push({
            kind: 'fissure_branch',
            index: segIdx++,
            startX: mx,
            startZ: mz,
            endX: fx,
            endZ: fz,
            angle: forkAngle,
            arcRad: 0,
            radiusMeters: Number(forkLen.toFixed(3)),
            widthMeters: Number((plan.widthMeters * 0.8).toFixed(3)),
          });
        }
      }
      break;
    }
  }

  return segments;
}

/** Instantiates a concrete world-space attack instance from coordinates and phase. */
export function createBossAttackInstance(
  pattern: BossPatternId,
  phase: BossPhase,
  seed: number,
  attackIndex: number,
  originX: number,
  originZ: number,
  targetX: number,
  targetZ: number,
): BossAttackInstance {
  const plan = resolvePatternPlan(pattern, phase);
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const angle = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : 0;
  const segments = buildAttackSegments(plan, originX, originZ, angle, seed, attackIndex);

  return {
    attackIndex,
    pattern,
    phase,
    callout: plan.callout,
    shape: plan.shape,
    originX,
    originZ,
    targetX,
    targetZ,
    angle,
    windupTicks: plan.windupTicks,
    activeTicks: plan.activeTicks,
    recoveryTicks: plan.recoveryTicks,
    arcRad: plan.arcRad,
    rangeMeters: plan.rangeMeters,
    innerRadiusMeters: plan.innerRadiusMeters,
    widthMeters: plan.widthMeters,
    subCount: plan.subCount,
    damageMultiplier: plan.damageMultiplier,
    knockbackMeters: plan.knockbackMeters,
    segments,
  };
}

/**
 * Pure hit-test against a resolved `BossAttackInstance` for a circular target body.
 * Matches Collex's fixed-step coordinate frame (`x`, `z`, `atan2(dx, dz)`).
 */
export function isPointInBossAttack(
  attack: BossAttackInstance,
  px: number,
  pz: number,
  targetRadius = 0.4,
): boolean {
  const dx = px - attack.originX;
  const dz = pz - attack.originZ;
  const dist = Math.hypot(dx, dz);

  switch (attack.pattern) {
    case 'cleave_sweep': {
      if (dist > attack.rangeMeters + targetRadius) return false;
      if (attack.arcRad >= TAU || dist < 1e-6) return true;
      const hitAngle = Math.atan2(dx, dz);
      const pad = Math.asin(Math.min(1, targetRadius / dist));
      return Math.abs(angleDiff(hitAngle, attack.angle)) <= attack.arcRad * 0.5 + pad;
    }

    case 'halo_charge': {
      return (
        dist >= Math.max(0, attack.innerRadiusMeters - targetRadius) &&
        dist <= attack.rangeMeters + targetRadius
      );
    }

    case 'piercing_lance':
    case 'ground_fissure': {
      for (const seg of attack.segments) {
        const halfWidth = seg.widthMeters * 0.5 + targetRadius;
        if (pointToSegmentDist(px, pz, seg.startX, seg.startZ, seg.endX, seg.endZ) <= halfWidth) {
          return true;
        }
      }
      return false;
    }
  }
}

/** Creates an initialized End Boss choreography state for a run seed. */
export function createBossChoreography(
  seed: number,
  initialHpRatio = 1,
  initialCooldownTicks = 12,
): BossChoreographyState {
  const phase = resolveBossPhaseFromRatio(initialHpRatio);
  const cooldown = Math.max(0, Math.floor(initialCooldownTicks));
  return {
    seed: seed | 0,
    tick: 0,
    phase,
    status: cooldown > 0 ? 'cooldown' : 'idle',
    statusTick: 0,
    cooldownRemaining: cooldown,
    attackCount: 0,
    cycleCount: 0,
    lastPattern: null,
    bag: [],
    currentAttack: null,
    phaseTransitions: [],
  };
}

/** Returns a deterministic, serializable snapshot of the choreography sequencer state. */
export function snapshotBossChoreography(state: BossChoreographyState): BossChoreographySnapshot {
  return {
    seed: state.seed,
    tick: state.tick,
    phase: state.phase,
    status: state.status,
    statusTick: state.statusTick,
    cooldownRemaining: state.cooldownRemaining,
    attackCount: state.attackCount,
    cycleCount: state.cycleCount,
    lastPattern: state.lastPattern,
    bag: [...state.bag],
    currentAttack: state.currentAttack
      ? {
          ...state.currentAttack,
          segments: state.currentAttack.segments.map((s) => ({ ...s })),
        }
      : null,
    phaseTransitions: state.phaseTransitions.map((t) => ({ ...t })),
  };
}

function drawNextPattern(state: BossChoreographyState): BossPatternId {
  if (state.bag.length === 0) {
    const rng = createRng(deriveSeed(state.seed, `boss-cycle:${state.cycleCount}`));
    const fresh: BossPatternId[] = [...BOSS_PATTERN_IDS];
    rng.shuffle(fresh);
    // Avoid immediate repeat across 4-pattern cycle boundaries.
    if (state.lastPattern !== null && fresh[0] === state.lastPattern && fresh.length > 1) {
      const swapIdx = 1 + rng.int(0, fresh.length - 2);
      const first = fresh[0] as BossPatternId;
      fresh[0] = fresh[swapIdx] as BossPatternId;
      fresh[swapIdx] = first;
    }
    state.bag = fresh;
    state.cycleCount++;
  }
  const picked = state.bag.shift() as BossPatternId;
  state.lastPattern = picked;
  return picked;
}

/**
 * Advances the End Boss choreography sequencer by one fixed `1/60 s` step.
 * Mutates `state` deterministically in place and returns the step events and active/telegraphing attack.
 */
export function stepBossChoreography(
  state: BossChoreographyState,
  input: BossChoreographyStepInput,
): BossChoreographyStepResult {
  const events: BossChoreographyEvent[] = [];
  state.tick++;

  const hpRatio = input.maxHp > 0 ? Math.max(0, Math.min(1, input.hp / input.maxHp)) : 0;
  const nextPhase = resolveBossPhase(input.hp, input.maxHp);

  if (nextPhase !== state.phase) {
    const from = state.phase;
    state.phase = nextPhase;
    state.phaseTransitions.push({ tick: state.tick, from, to: nextPhase });
    events.push({
      type: 'phase_transition',
      tick: state.tick,
      from,
      to: nextPhase,
      hpRatio,
    });
    // Escalate cadence immediately when waiting in cooldown.
    if (state.status === 'cooldown') {
      state.cooldownRemaining = Math.min(
        state.cooldownRemaining,
        BOSS_PHASE_CADENCE[nextPhase].cooldownTicks,
      );
    }
  }

  if (input.paused) {
    return {
      tick: state.tick,
      phase: state.phase,
      status: state.status,
      statusTick: state.statusTick,
      cooldownRemaining: state.cooldownRemaining,
      activeAttack: state.status === 'active' ? state.currentAttack : null,
      telegraphingAttack: state.status === 'windup' ? state.currentAttack : null,
      events,
    };
  }

  if (state.status === 'cooldown') {
    if (state.cooldownRemaining > 0) {
      state.cooldownRemaining--;
      state.statusTick++;
    }
    if (state.cooldownRemaining <= 0) {
      state.status = 'idle';
      state.statusTick = 0;
    }
  }

  if (state.status === 'idle') {
    const pattern = drawNextPattern(state);
    const attackIndex = state.attackCount++;
    const attack = createBossAttackInstance(
      pattern,
      state.phase,
      state.seed,
      attackIndex,
      input.bossX,
      input.bossZ,
      input.targetX,
      input.targetZ,
    );
    state.currentAttack = attack;
    state.status = 'windup';
    state.statusTick = 0;
    events.push({
      type: 'telegraph_start',
      tick: state.tick,
      attackIndex,
      pattern,
      phase: state.phase,
      attack,
    });
  } else if (state.status === 'windup' && state.currentAttack) {
    state.statusTick++;
    if (state.statusTick >= state.currentAttack.windupTicks) {
      state.status = 'active';
      state.statusTick = 0;
      events.push({
        type: 'attack_active',
        tick: state.tick,
        attackIndex: state.currentAttack.attackIndex,
        pattern: state.currentAttack.pattern,
        phase: state.phase,
        attack: state.currentAttack,
      });
    }
  } else if (state.status === 'active' && state.currentAttack) {
    state.statusTick++;
    if (state.statusTick >= state.currentAttack.activeTicks) {
      state.status = 'recovery';
      state.statusTick = 0;
      events.push({
        type: 'attack_recover',
        tick: state.tick,
        attackIndex: state.currentAttack.attackIndex,
        pattern: state.currentAttack.pattern,
        phase: state.phase,
      });
    }
  } else if (state.status === 'recovery' && state.currentAttack) {
    state.statusTick++;
    if (state.statusTick >= state.currentAttack.recoveryTicks) {
      const finished = state.currentAttack;
      const cooldown = BOSS_PHASE_CADENCE[state.phase].cooldownTicks;
      state.currentAttack = null;
      state.status = cooldown > 0 ? 'cooldown' : 'idle';
      state.statusTick = 0;
      state.cooldownRemaining = cooldown;
      events.push({
        type: 'attack_end',
        tick: state.tick,
        attackIndex: finished.attackIndex,
        pattern: finished.pattern,
        phase: state.phase,
      });
    }
  }

  return {
    tick: state.tick,
    phase: state.phase,
    status: state.status,
    statusTick: state.statusTick,
    cooldownRemaining: state.cooldownRemaining,
    activeAttack: state.status === 'active' ? state.currentAttack : null,
    telegraphingAttack: state.status === 'windup' ? state.currentAttack : null,
    events,
  };
}
