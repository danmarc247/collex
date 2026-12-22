/**
 * Pure Headless End Boss Choreography & Phase Sequencer (`src/sim/ai/`).
 *
 * Implements the deterministic `1/60 s` fixed-step combat choreography for THE PALE SOVEREIGN
 * (`ref-65` / `ref-66`):
 *  - 3 HP phases (`1: >66%`, `2: 33–66%`, `3: <=33%`) with escalating cadence and geometry.
 *  - 4 telegraphed attack patterns (`cleave_sweep`, `halo_charge`, `piercing_lance`, `ground_fissure`)
 *    with exact windup, active, and recovery tick windows and world-space telegraph/hit segments.
 *
 * Zero Three.js, zero DOM, zero wall-clock or unseeded randomness.
 */
import type { Item, Tier } from '../items';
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
  const windupTicks = Math.max(MIN_WINDUP_TICKS, Math.round(base.baseWindupTicks * cadence.windupScale));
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

export interface Sector1HazardZone {
  readonly id: number;
  readonly kind: 'molten_floor';
  readonly x: number;
  readonly z: number;
  readonly radiusMeters: number;
  readonly damagePerStep: number;
  remainingSteps: number;
  readonly maxSteps: number;
  active: boolean;
}

export interface Sector1BossAddUnit {
  readonly id: number;
  readonly kind: 'slag_add';
  hp: number;
  readonly maxHp: number;
  readonly x: number;
  readonly z: number;
  alive: boolean;
}

export interface Sector1BossTelegraph {
  readonly attackIndex: number;
  readonly pattern: Sector1BossPatternId;
  readonly phase: Sector1BossCombatPhase;
  readonly callout: string;
  readonly originX: number;
  readonly originZ: number;
  readonly targetX: number;
  readonly targetZ: number;
  readonly angle: number;
  readonly rangeMeters: number;
  readonly arcRad: number;
  readonly widthMeters: number;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
  readonly isHeavySlam: boolean;
}

export interface Sector1BossRewardPayload {
  readonly item: Item;
  readonly tier3GearDropped: boolean;
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
  readonly sector1Cleared: boolean;
  readonly exitGateUnlocked: boolean;
  readonly debriefTarget: typeof SECTOR1_BOSS_OUTPOST_DEBRIEF;
}

export type Sector1BossEvent =
  | {
      readonly type: 'bossIntro';
      readonly tick: number;
      readonly bossId: typeof SECTOR1_BOSS_ID;
      readonly bossName: typeof SECTOR1_BOSS_NAME;
      readonly introSteps: number;
    }
  | {
      readonly type: 'bossPhaseChange';
      readonly tick: number;
      readonly phase: Sector1BossCombatPhase;
      readonly fromPhase: Sector1BossPhase;
      readonly hp: number;
      readonly maxHp: number;
    }
  | {
      readonly type: 'bossTelegraphStart';
      readonly tick: number;
      readonly telegraph: Sector1BossTelegraph;
    }
  | {
      readonly type: 'bossAttackActive';
      readonly tick: number;
      readonly telegraph: Sector1BossTelegraph;
    }
  | {
      readonly type: 'bossHazardSpawn';
      readonly tick: number;
      readonly zones: readonly Sector1HazardZone[];
    }
  | {
      readonly type: 'bossAddWaveSpawn';
      readonly tick: number;
      readonly adds: readonly Sector1BossAddUnit[];
    }
  | {
      readonly type: 'bossStaggerBreak';
      readonly tick: number;
      readonly durationSteps: number;
      readonly vulnerabilityMultiplier: number;
    }
  | {
      readonly type: 'bossStaggerRecover';
      readonly tick: number;
    }
  | {
      readonly type: 'bossDefeated';
      readonly tick: number;
      readonly bossId: typeof SECTOR1_BOSS_ID;
      readonly reward: Sector1BossRewardPayload;
    }
  | {
      readonly type: 'triggerDebrief';
      readonly tick: number;
      readonly outpostId: typeof SECTOR1_BOSS_OUTPOST_DEBRIEF;
      readonly sector: 1;
    };

export interface Sector1BossEncounterConfig {
  readonly seed?: number;
  readonly thresholdX?: number;
  readonly bossX?: number;
  readonly bossZ?: number;
  readonly arenaRadius?: number;
  readonly maxHp?: number;
  readonly initialHp?: number;
  readonly initialActive?: boolean;
  readonly initialPhase?: Sector1BossPhase;
  readonly initialStaggerGauge?: number;
}

export interface Sector1BossEncounterState {
  readonly seed: number;
  readonly thresholdX: number;
  readonly bossX: number;
  readonly bossZ: number;
  readonly arenaRadius: number;
  tick: number;
  active: boolean;
  defeated: boolean;
  gateLocked: boolean;
  hp: number;
  readonly maxHp: number;
  phase: Sector1BossPhase;
  status: Sector1BossStatus;
  statusStep: number;
  remainingIntroSteps: number;
  cooldownRemaining: number;
  staggerGauge: number;
  staggered: boolean;
  remainingStaggerSteps: number;
  vulnerabilityMultiplier: number;
  enraged: boolean;
  attackCount: number;
  patternCursor: number;
  nextHazardId: number;
  nextAddId: number;
  phase2Triggered: boolean;
  phase3Triggered: boolean;
  hazardZonesActive: boolean;
  hazardZones: Sector1HazardZone[];
  adds: Sector1BossAddUnit[];
  currentTelegraph: Sector1BossTelegraph | null;
  tier3GearDropped: boolean;
  droppedItems: Item[];
  currencies: { scrip: number; tape: number; redactions: number };
  sector1Cleared: boolean;
  exitGateUnlocked: boolean;
  debriefTriggered: boolean;
  debriefOutpost: typeof SECTOR1_BOSS_OUTPOST_DEBRIEF | null;
  events: Sector1BossEvent[];
}

export interface Sector1BossStepInput {
  readonly playerX: number;
  readonly playerZ: number;
  readonly incomingDamage?: number;
  readonly parrySlam?: boolean;
  readonly dodgeHeavySlam?: boolean;
  readonly extraStagger?: number;
}

export interface Sector1BossSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly boss: {
    readonly id: typeof SECTOR1_BOSS_ID;
    readonly name: typeof SECTOR1_BOSS_NAME;
    readonly active: boolean;
    readonly defeated: boolean;
    readonly gateLocked: boolean;
    readonly hp: number;
    readonly maxHp: number;
    readonly phase: Sector1BossPhase;
    readonly status: Sector1BossStatus;
    readonly remainingIntroSteps: number;
    readonly staggerGauge: number;
    readonly staggered: boolean;
    readonly remainingStaggerSteps: number;
    readonly vulnerabilityMultiplier: number;
    readonly enraged: boolean;
    readonly hazardZonesActive: boolean;
    readonly hazardZones: readonly Sector1HazardZone[];
    readonly currentTelegraph: Sector1BossTelegraph | null;
  };
  readonly enemies: {
    readonly count: number;
    readonly addsCount: number;
    readonly adds: readonly Sector1BossAddUnit[];
  };
  readonly inventory: {
    readonly tier3GearDropped: boolean;
    readonly scrip: number;
    readonly tape: number;
    readonly redactions: number;
    readonly items: readonly Item[];
  };
  readonly sector1: {
    readonly cleared: boolean;
    readonly exitGateUnlocked: boolean;
    readonly debriefTriggered: boolean;
    readonly debriefOutpost: typeof SECTOR1_BOSS_OUTPOST_DEBRIEF | null;
  };
}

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

/** Generates the guaranteed Tier 3+ reward item payload upon defeating VULC-9. */
export function createSector1BossRewardItem(seed: number, itemId = 1): Item {
  const rng = createRng(deriveSeed(seed, 'vulc9:reward-item'));
  const bonusDamage = rng.int(4, 10);
  const bonusStagger = rng.int(8, 16);
  const tier: Tier = rng.chance(0.25) ? 4 : 3;
  return {
    id: itemId,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: tier === 4 ? 'VULC-9 Overdrive Pole-Cannon' : 'VULC-9 Slag-Breaker Pole-Cannon',
    tier,
    level: 3,
    weaponClass: 'halberd',
    stats: {
      damage: 24 + bonusDamage,
      staggerPct: 14 + bonusStagger,
      critPct: 8,
    },
    affixes: [
      { id: 'slag_damage', stat: 'damage', value: bonusDamage, paradox: false },
      { id: 'slag_stagger', stat: 'staggerPct', value: bonusStagger, paradox: false },
    ],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: 'Salvaged from the molten core housing of VULC-9 in Sector 01.',
    value: tier === 4 ? 260 : 180,
  };
}

function spawnSector1HazardZones(state: Sector1BossEncounterState, count: number): Sector1HazardZone[] {
  const rng = createRng(deriveSeed(state.seed, `vulc9:hazards:${state.nextHazardId}`));
  const spawned: Sector1HazardZone[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(1, count)) * TAU + rng.range(-0.35, 0.35);
    const dist = rng.range(2.2, Math.max(3.5, state.arenaRadius * 0.65));
    const maxSteps = 240;
    const zone: Sector1HazardZone = {
      id: state.nextHazardId++,
      kind: 'molten_floor',
      x: Number((state.bossX + Math.sin(angle) * dist).toFixed(3)),
      z: Number((state.bossZ + Math.cos(angle) * dist).toFixed(3)),
      radiusMeters: 2.2,
      damagePerStep: 0.35,
      remainingSteps: maxSteps,
      maxSteps,
      active: true,
    };
    state.hazardZones.push(zone);
    spawned.push({ ...zone });
  }
  state.hazardZonesActive = state.hazardZones.some((z) => z.active);
  return spawned;
}

function spawnSector1AddWave(state: Sector1BossEncounterState): Sector1BossAddUnit[] {
  const rng = createRng(deriveSeed(state.seed, `vulc9:adds:${state.nextAddId}`));
  const spawned: Sector1BossAddUnit[] = [];
  for (let i = 0; i < SECTOR1_BOSS_PHASE3_ADD_COUNT; i++) {
    const angle = (i / SECTOR1_BOSS_PHASE3_ADD_COUNT) * TAU + rng.range(-0.2, 0.2);
    const dist = rng.range(4.0, Math.max(5.0, state.arenaRadius * 0.55));
    const add: Sector1BossAddUnit = {
      id: state.nextAddId++,
      kind: 'slag_add',
      hp: 65,
      maxHp: 65,
      x: Number((state.bossX + Math.sin(angle) * dist).toFixed(3)),
      z: Number((state.bossZ + Math.cos(angle) * dist).toFixed(3)),
      alive: true,
    };
    state.adds.push(add);
    spawned.push({ ...add });
  }
  return spawned;
}

function buildSector1Telegraph(
  state: Sector1BossEncounterState,
  pattern: Sector1BossPatternId,
  phase: Sector1BossCombatPhase,
  targetX: number,
  targetZ: number,
): Sector1BossTelegraph {
  const spec = SECTOR1_BOSS_PATTERN_SPECS[pattern];
  const timing = resolveSector1BossPatternTiming(pattern, phase);
  const dx = targetX - state.bossX;
  const dz = targetZ - state.bossZ;
  const angle = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : 0;
  return {
    attackIndex: state.attackCount++,
    pattern,
    phase,
    callout: spec.callout,
    originX: state.bossX,
    originZ: state.bossZ,
    targetX,
    targetZ,
    angle,
    rangeMeters: spec.rangeMeters,
    arcRad: spec.arcRad,
    widthMeters: spec.widthMeters,
    windupSteps: timing.windupSteps,
    activeSteps: timing.activeSteps,
    recoverySteps: timing.recoverySteps,
    cooldownSteps: timing.cooldownSteps,
    damage: Math.round(spec.baseDamage * (phase === 3 ? 1.3 : phase === 2 ? 1.15 : 1)),
    isHeavySlam: spec.isHeavySlam,
  };
}

function pickNextSector1Pattern(
  state: Sector1BossEncounterState,
  phase: Sector1BossCombatPhase,
): Sector1BossPatternId {
  const pool = SECTOR1_PHASE_PATTERNS[phase];
  const rng = createRng(deriveSeed(state.seed, `vulc9:pat:${phase}:${state.patternCursor}`));
  state.patternCursor++;
  // Guarantee first Phase 1 opener is heavy_slag_slam for predictable parries/telegraph checks.
  if (state.attackCount === 0 && phase === 1) return 'heavy_slag_slam';
  return pool[rng.int(0, pool.length - 1)] as Sector1BossPatternId;
}

/** Creates an initialized Sector 01 Capstone Boss encounter state (`VULC-9 SLAG CONSTRUCT`). */
export function createSector1BossEncounter(
  config: Sector1BossEncounterConfig = {},
): Sector1BossEncounterState {
  const seed = (config.seed ?? 7) | 0;
  const maxHp = Math.max(1, config.maxHp ?? SECTOR1_BOSS_MAX_HP);
  const hp = Math.max(0, Math.min(maxHp, config.initialHp ?? maxHp));
  const active = config.initialActive ?? false;
  const phase: Sector1BossPhase = config.initialPhase ?? (active ? resolveSector1BossPhase(hp, maxHp) : 0);
  const staggerGauge = Math.max(0, Math.min(SECTOR1_BOSS_STAGGER_MAX, config.initialStaggerGauge ?? 0));

  const state: Sector1BossEncounterState = {
    seed,
    thresholdX: config.thresholdX ?? 20,
    bossX: config.bossX ?? 30,
    bossZ: config.bossZ ?? 0,
    arenaRadius: config.arenaRadius ?? 14,
    tick: 0,
    active,
    defeated: hp <= 0,
    gateLocked: active && hp > 0,
    hp,
    maxHp,
    phase,
    status: hp <= 0 ? 'defeated' : active ? (phase === 0 ? 'intro' : 'idle') : 'dormant',
    statusStep: 0,
    remainingIntroSteps: active && phase === 0 ? SECTOR1_BOSS_INTRO_STEPS : 0,
    cooldownRemaining: 0,
    staggerGauge,
    staggered: false,
    remainingStaggerSteps: 0,
    vulnerabilityMultiplier: 1,
    enraged: phase === 3,
    attackCount: 0,
    patternCursor: 0,
    nextHazardId: 1,
    nextAddId: 1,
    phase2Triggered: phase >= 2,
    phase3Triggered: phase >= 3,
    hazardZonesActive: phase >= 2 && hp > 0,
    hazardZones: [],
    adds: [],
    currentTelegraph: null,
    tier3GearDropped: false,
    droppedItems: [],
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    sector1Cleared: false,
    exitGateUnlocked: false,
    debriefTriggered: false,
    debriefOutpost: null,
    events: [],
  };

  if (active && phase >= 2 && hp > 0) {
    spawnSector1HazardZones(state, 3);
  }
  return state;
}

/** Returns a deterministic plain-JSON snapshot of the Sector 01 Boss encounter state. */
export function snapshotSector1BossEncounter(state: Sector1BossEncounterState): Sector1BossSnapshot {
  const aliveAdds = state.adds.filter((a) => a.alive);
  const enemyBossCount = state.active && !state.defeated ? 1 : 0;
  return {
    seed: state.seed,
    tick: state.tick,
    boss: {
      id: SECTOR1_BOSS_ID,
      name: SECTOR1_BOSS_NAME,
      active: state.active,
      defeated: state.defeated,
      gateLocked: state.gateLocked,
      hp: state.hp,
      maxHp: state.maxHp,
      phase: state.phase,
      status: state.status,
      remainingIntroSteps: state.remainingIntroSteps,
      staggerGauge: state.staggerGauge,
      staggered: state.staggered,
      remainingStaggerSteps: state.remainingStaggerSteps,
      vulnerabilityMultiplier: state.vulnerabilityMultiplier,
      enraged: state.enraged,
      hazardZonesActive: state.hazardZonesActive,
      hazardZones: state.hazardZones.map((z) => ({ ...z })),
      currentTelegraph: state.currentTelegraph ? { ...state.currentTelegraph } : null,
    },
    enemies: {
      count: enemyBossCount + aliveAdds.length,
      addsCount: aliveAdds.length,
      adds: state.adds.map((a) => ({ ...a })),
    },
    inventory: {
      tier3GearDropped: state.tier3GearDropped,
      scrip: state.currencies.scrip,
      tape: state.currencies.tape,
      redactions: state.currencies.redactions,
      items: state.droppedItems.map((it) => ({
        ...it,
        stats: { ...it.stats },
        affixes: it.affixes.map((af) => ({ ...af })),
        effects: [...it.effects],
      })),
    },
    sector1: {
      cleared: state.sector1Cleared,
      exitGateUnlocked: state.exitGateUnlocked,
      debriefTriggered: state.debriefTriggered,
      debriefOutpost: state.debriefOutpost,
    },
  };
}

/** Pure hit-test for whether a player circle stands inside any active Sector 01 molten floor hazard zone. */
export function isPlayerInSector1HazardZone(
  state: Sector1BossEncounterState,
  px: number,
  pz: number,
  playerRadius = 0.4,
): boolean {
  for (const z of state.hazardZones) {
    if (!z.active) continue;
    if (Math.hypot(px - z.x, pz - z.z) <= z.radiusMeters + playerRadius) return true;
  }
  return false;
}

/** Pure hit-test against a Sector 01 boss telegraph volume. */
export function isPointInSector1BossTelegraph(
  telegraph: Sector1BossTelegraph,
  px: number,
  pz: number,
  targetRadius = 0.4,
): boolean {
  const dx = px - telegraph.originX;
  const dz = pz - telegraph.originZ;
  const dist = Math.hypot(dx, dz);
  if (dist > telegraph.rangeMeters + targetRadius) return false;
  if (telegraph.arcRad >= TAU || dist < 1e-6) return true;
  const hitAngle = Math.atan2(dx, dz);
  const pad = Math.asin(Math.min(1, targetRadius / dist));
  return Math.abs(angleDiff(hitAngle, telegraph.angle)) <= telegraph.arcRad * 0.5 + pad;
}

function advanceHazardZones(state: Sector1BossEncounterState): void {
  if (state.phase < 2 || state.defeated) return;
  let expiredCount = 0;
  const remaining: Sector1HazardZone[] = [];
  for (const zone of state.hazardZones) {
    if (!zone.active) continue;
    zone.remainingSteps--;
    if (zone.remainingSteps <= 0) {
      expiredCount++;
    } else {
      remaining.push(zone);
    }
  }
  state.hazardZones = remaining;
  if (expiredCount > 0) {
    const replenished = spawnSector1HazardZones(state, expiredCount);
    state.events.push({ type: 'bossHazardSpawn', tick: state.tick, zones: replenished });
  }
  state.hazardZonesActive = state.hazardZones.some((z) => z.active);
}

function triggerBossDefeat(state: Sector1BossEncounterState): void {
  if (state.defeated) return;
  state.hp = 0;
  state.defeated = true;
  state.active = false;
  state.gateLocked = false;
  state.status = 'defeated';
  state.statusStep = 0;
  state.staggered = false;
  state.remainingStaggerSteps = 0;
  state.vulnerabilityMultiplier = 1;
  state.hazardZonesActive = false;
  state.hazardZones = [];
  state.currentTelegraph = null;

  const rewardItem = createSector1BossRewardItem(state.seed, state.droppedItems.length + 1);
  state.droppedItems.push(rewardItem);
  state.tier3GearDropped = rewardItem.tier >= 3;
  state.currencies.scrip += SECTOR1_BOSS_PAYOUT.scrip;
  state.currencies.tape += SECTOR1_BOSS_PAYOUT.tape;
  state.currencies.redactions += SECTOR1_BOSS_PAYOUT.redactions;
  state.sector1Cleared = true;
  state.exitGateUnlocked = true;
  state.debriefTriggered = true;
  state.debriefOutpost = SECTOR1_BOSS_OUTPOST_DEBRIEF;

  const reward: Sector1BossRewardPayload = {
    item: rewardItem,
    tier3GearDropped: state.tier3GearDropped,
    scrip: SECTOR1_BOSS_PAYOUT.scrip,
    tape: SECTOR1_BOSS_PAYOUT.tape,
    redactions: SECTOR1_BOSS_PAYOUT.redactions,
    sector1Cleared: true,
    exitGateUnlocked: true,
    debriefTarget: SECTOR1_BOSS_OUTPOST_DEBRIEF,
  };

  state.events.push({
    type: 'bossDefeated',
    tick: state.tick,
    bossId: SECTOR1_BOSS_ID,
    reward,
  });
  state.events.push({
    type: 'triggerDebrief',
    tick: state.tick,
    outpostId: SECTOR1_BOSS_OUTPOST_DEBRIEF,
    sector: 1,
  });
}

function applyPhaseTransitions(state: Sector1BossEncounterState): void {
  if (state.phase === 0 || state.defeated || state.hp <= 0) return;
  const targetPhase = resolveSector1BossPhase(state.hp, state.maxHp);

  if (targetPhase >= 2 && !state.phase2Triggered) {
    const fromPhase = state.phase;
    state.phase2Triggered = true;
    state.phase = 2;
    state.events.push({
      type: 'bossPhaseChange',
      tick: state.tick,
      phase: 2,
      fromPhase,
      hp: state.hp,
      maxHp: state.maxHp,
    });
    const zones = spawnSector1HazardZones(state, 3);
    state.events.push({ type: 'bossHazardSpawn', tick: state.tick, zones });
  }

  if (targetPhase >= 3 && !state.phase3Triggered) {
    const fromPhase = state.phase;
    state.phase3Triggered = true;
    state.phase = 3;
    state.enraged = true;
    state.events.push({
      type: 'bossPhaseChange',
      tick: state.tick,
      phase: 3,
      fromPhase,
      hp: state.hp,
      maxHp: state.maxHp,
    });
    if (!state.hazardZonesActive) {
      const zones = spawnSector1HazardZones(state, 3);
      state.events.push({ type: 'bossHazardSpawn', tick: state.tick, zones });
    }
    const adds = spawnSector1AddWave(state);
    state.events.push({ type: 'bossAddWaveSpawn', tick: state.tick, adds });
  }
}

/**
 * Advances the Sector 01 Capstone Boss (`VULC-9 SLAG CONSTRUCT`) simulation by one `1/60 s` step.
 * Emits events into `state.events` (cleared at the start of each step) and returns them.
 */
export function stepSector1BossEncounter(
  state: Sector1BossEncounterState,
  input: Sector1BossStepInput,
): readonly Sector1BossEvent[] {
  state.events.length = 0;
  state.tick++;

  if (state.defeated) {
    return state.events;
  }

  // 1. Threshold check: crossing into the boss chamber locks the gate and starts the 120-step intro.
  if (!state.active) {
    if (input.playerX >= state.thresholdX) {
      state.active = true;
      state.gateLocked = true;
      state.phase = 0;
      state.status = 'intro';
      state.statusStep = 0;
      state.remainingIntroSteps = SECTOR1_BOSS_INTRO_STEPS;
      state.events.push({
        type: 'bossIntro',
        tick: state.tick,
        bossId: SECTOR1_BOSS_ID,
        bossName: SECTOR1_BOSS_NAME,
        introSteps: SECTOR1_BOSS_INTRO_STEPS,
      });
    }
    return state.events;
  }

  // 2. Intro sequence windup (120 steps before Phase 1 combat begins).
  if (state.phase === 0) {
    if (state.remainingIntroSteps > 0) {
      state.remainingIntroSteps--;
      state.statusStep++;
    }
    if (state.remainingIntroSteps <= 0) {
      state.phase = 1;
      state.status = 'idle';
      state.statusStep = 0;
      state.events.push({
        type: 'bossPhaseChange',
        tick: state.tick,
        phase: 1,
        fromPhase: 0,
        hp: state.hp,
        maxHp: state.maxHp,
      });
    }
    return state.events;
  }

  // 3. Stagger duration countdown OR stagger gauge buildup from parries/dodges.
  let staggerTriggeredThisStep = false;
  if (state.staggered) {
    if (state.remainingStaggerSteps > 0) {
      state.remainingStaggerSteps--;
    }
    if (state.remainingStaggerSteps <= 0) {
      state.staggered = false;
      state.vulnerabilityMultiplier = 1;
      state.staggerGauge = 0;
      state.status = 'idle';
      state.statusStep = 0;
      state.events.push({ type: 'bossStaggerRecover', tick: state.tick });
    }
  } else {
    const gain =
      (input.parrySlam ? SECTOR1_BOSS_STAGGER_GAIN.parrySlam : 0) +
      (input.dodgeHeavySlam ? SECTOR1_BOSS_STAGGER_GAIN.dodgeSlam : 0) +
      Math.max(0, input.extraStagger ?? 0);
    if (gain > 0) {
      state.staggerGauge = Math.min(SECTOR1_BOSS_STAGGER_MAX, state.staggerGauge + gain);
      if (state.staggerGauge >= SECTOR1_BOSS_STAGGER_MAX) {
        state.staggered = true;
        state.vulnerabilityMultiplier = SECTOR1_BOSS_VULNERABILITY_MULT;
        state.remainingStaggerSteps = SECTOR1_BOSS_STAGGER_DURATION_STEPS;
        state.status = 'staggered';
        state.statusStep = 0;
        state.currentTelegraph = null;
        staggerTriggeredThisStep = true;
        state.events.push({
          type: 'bossStaggerBreak',
          tick: state.tick,
          durationSteps: SECTOR1_BOSS_STAGGER_DURATION_STEPS,
          vulnerabilityMultiplier: SECTOR1_BOSS_VULNERABILITY_MULT,
        });
      }
    }
  }

  // 4. Apply incoming player damage (multiplied by 1.5x when vulnerable/staggered).
  const rawDamage = Math.max(0, input.incomingDamage ?? 0);
  if (rawDamage > 0) {
    const effectiveDamage = rawDamage * state.vulnerabilityMultiplier;
    state.hp = Math.max(0, state.hp - effectiveDamage);
  }

  // 5. Check boss defeat before continuing phase/attack progression.
  if (state.hp <= 0) {
    triggerBossDefeat(state);
    return state.events;
  }

  // 6. Check Phase 2 (<= <65%) and Phase 3 (<30%) HP transitions.
  applyPhaseTransitions(state);

  // 7. Tick active molten floor hazard zones in Phase 2 & Phase 3.
  advanceHazardZones(state);

  // 8. If staggered (either already or newly broken), skip attack progression this step.
  if (state.staggered || staggerTriggeredThisStep) {
    return state.events;
  }

  const combatPhase = state.phase as Sector1BossCombatPhase;

  if (state.status === 'cooldown') {
    if (state.cooldownRemaining > 0) {
      state.cooldownRemaining--;
      state.statusStep++;
    }
    if (state.cooldownRemaining <= 0) {
      state.status = 'idle';
      state.statusStep = 0;
    }
  }

  if (state.status === 'idle') {
    const pattern = pickNextSector1Pattern(state, combatPhase);
    const telegraph = buildSector1Telegraph(state, pattern, combatPhase, input.playerX, input.playerZ);
    state.currentTelegraph = telegraph;
    state.status = 'windup';
    state.statusStep = 0;
    state.events.push({ type: 'bossTelegraphStart', tick: state.tick, telegraph });
  } else if (state.status === 'windup' && state.currentTelegraph) {
    state.statusStep++;
    if (state.statusStep >= state.currentTelegraph.windupSteps) {
      state.status = 'active';
      state.statusStep = 0;
      state.events.push({
        type: 'bossAttackActive',
        tick: state.tick,
        telegraph: state.currentTelegraph,
      });
    }
  } else if (state.status === 'active' && state.currentTelegraph) {
    state.statusStep++;
    if (state.statusStep >= state.currentTelegraph.activeSteps) {
      state.status = 'recovery';
      state.statusStep = 0;
    }
  } else if (state.status === 'recovery' && state.currentTelegraph) {
    state.statusStep++;
    if (state.statusStep >= state.currentTelegraph.recoverySteps) {
      const cd = state.currentTelegraph.cooldownSteps;
      state.currentTelegraph = null;
      state.status = cd > 0 ? 'cooldown' : 'idle';
      state.statusStep = 0;
      state.cooldownRemaining = cd;
    }
  }

  return state.events;
}
