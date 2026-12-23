import {
  type BossAttackInstance,
  buildAttackSegments,
  createBossAttackInstance,
  resolvePatternPlan,
} from '../../ai/bossChoreography';
import {
  ACT2_CAPSTONE_ATTACK_SPECS,
  ACT2_CAPSTONE_BOSS_SPEC,
  type Act2BossPatternId,
} from '../../enemies/act2FoundryRoster';
import { LATE_ZONE_BOSS_PROFILES } from '../../enemies/lateZoneBosses';
import { SECTOR2_ZONE_BOSS_PROFILES } from '../../enemies/sector2Roster';
import { HIT_LIMITS } from '../hitLimits';
import { ACT2_TO_BASE_BOSS_PATTERN, getSector1ZoneBossSpec } from './specs';
import type { LiveBossChoreographyState } from './types';

export function alignAttackToZonePhasePool(
  state: LiveBossChoreographyState,
  attack: BossAttackInstance,
): BossAttackInstance {
  const allowed = state.lateZoneId
    ? LATE_ZONE_BOSS_PROFILES[state.lateZoneId].phasePatterns[state.phase]
    : getSector1ZoneBossSpec(state.zoneId).phasePatterns[state.phase];
  if (allowed.includes(attack.pattern)) {
    return attack;
  }
  const picked = allowed[attack.attackIndex % allowed.length] ?? attack.pattern;
  const mapped = createBossAttackInstance(
    picked,
    state.phase,
    state.sequencer.seed,
    attack.attackIndex,
    attack.originX,
    attack.originZ,
    attack.targetX,
    attack.targetZ,
  );
  state.sequencer.currentAttack = mapped;
  state.sequencer.lastPattern = picked;
  return mapped;
}

export function pickSector2Act2Pattern(
  state: LiveBossChoreographyState,
  attackIndex: number,
): Act2BossPatternId {
  if (state.isCapstone) {
    const seq = ACT2_CAPSTONE_BOSS_SPEC.phases[state.phase].attackSequence;
    return seq[Math.abs(attackIndex) % seq.length] ?? 'slag_cleave';
  }
  const zoneId = state.sector2ZoneId ?? 'sodium_lightbox';
  const seq = SECTOR2_ZONE_BOSS_PROFILES[zoneId].phases[state.phase].foundrySignatures;
  return seq[Math.abs(attackIndex) % seq.length] ?? 'slag_cleave';
}

export function buildSector2BossAttackInstance(
  state: LiveBossChoreographyState,
  act2Pattern: Act2BossPatternId,
  attackIndex: number,
  originX: number,
  originZ: number,
  targetX: number,
  targetZ: number,
): BossAttackInstance {
  const spec = ACT2_CAPSTONE_ATTACK_SPECS[act2Pattern];
  const basePattern = ACT2_TO_BASE_BOSS_PATTERN[act2Pattern];
  const basePlan = resolvePatternPlan(basePattern, state.phase);
  const { cadenceMultiplier: cadence, damageMultiplier: dmgScale } = (
    state.isCapstone
      ? ACT2_CAPSTONE_BOSS_SPEC
      : SECTOR2_ZONE_BOSS_PROFILES[state.sector2ZoneId ?? 'sodium_lightbox']
  ).phases[state.phase];

  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const angle = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : 0;

  const windupTicks = Math.max(HIT_LIMITS.heavyWarnSteps, Math.round(spec.windupSteps * cadence));
  const activeTicks = spec.activeSteps;
  const recoveryTicks = Math.max(14, Math.round(spec.recoverySteps * cadence));
  const plan = {
    ...basePlan,
    pattern: basePattern,
    phase: state.phase,
    callout: spec.callout,
    windupTicks,
    activeTicks,
    recoveryTicks,
    cooldownTicks: Math.max(16, Math.round(spec.cooldownSteps * cadence * 0.6)),
    arcRad: spec.arcRad,
    rangeMeters: spec.rangeMeters,
    innerRadiusMeters: spec.innerRadiusMeters,
    widthMeters: spec.widthMeters,
    subCount: spec.subCount,
    damageMultiplier: Number((spec.damageMult * dmgScale).toFixed(3)),
    knockbackMeters: spec.knockbackMeters,
  };
  const segments = buildAttackSegments(plan, originX, originZ, angle, state.sequencer.seed, attackIndex);

  return {
    attackIndex,
    pattern: basePattern,
    phase: state.phase,
    callout: spec.callout,
    shape: basePlan.shape,
    originX,
    originZ,
    targetX,
    targetZ,
    angle,
    windupTicks,
    activeTicks,
    recoveryTicks,
    arcRad: spec.arcRad,
    rangeMeters: spec.rangeMeters,
    innerRadiusMeters: spec.innerRadiusMeters,
    widthMeters: spec.widthMeters,
    subCount: spec.subCount,
    damageMultiplier: plan.damageMultiplier,
    knockbackMeters: spec.knockbackMeters,
    segments,
  };
}
