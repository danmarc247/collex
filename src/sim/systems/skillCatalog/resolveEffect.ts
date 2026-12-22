/** Effect of a skill in a given situation: paint, ailment reactions and trade-offs. */

import { Paint, type PaintId } from '../../events';
import type {
  ActiveSkillArchetype,
  ActiveSkillId,
  AilmentReactionId,
  SkillAilmentId,
  SkillCategory,
} from './ids';
import { getSkillSpec } from './lookup';

export interface SkillResolutionContext {
  readonly baseWeaponDamage?: number;
  readonly floorPaint?: PaintId;
  readonly targetAilments?: readonly SkillAilmentId[];
  readonly targetHpRatio?: number;
  readonly targetCrowdControlled?: boolean;
  readonly targetShielded?: boolean;
  readonly targetMass?: number;
  readonly targetIsBoss?: boolean;
  readonly dragDistanceM?: number;
  readonly wallSlamWithinWindow?: boolean;
  readonly attackCount?: number;
  readonly operatorStaticDebt?: number;
  readonly overdriveActive?: boolean;
  readonly hasAnchorBoots?: boolean;
  readonly cooldownReductionPct?: number;
}

export interface ResolvedSkillEffect {
  readonly skillId: ActiveSkillId;
  readonly category: SkillCategory;
  readonly archetype: ActiveSkillArchetype;
  readonly effectiveEnergyCost: number;
  readonly effectiveCooldownSteps: number;
  readonly effectiveRadius: number;
  readonly effectiveRange: number;
  readonly damage: number;
  readonly critChanceBonusPct: number;
  readonly critDamageBonusPct: number;
  readonly guaranteedCrit: boolean;
  readonly stagger: number;
  readonly armorShredPct: number;
  readonly shieldStripPct: number;
  readonly pullSpeedMps: number;
  readonly knockbackSpeedMps: number;
  readonly reflectDamageMult: number;
  readonly chainMaxTargets: number;
  readonly ailmentApplied: SkillAilmentId | null;
  readonly ailmentBuildup: number;
  readonly ailmentCleansed: SkillAilmentId | null;
  readonly reactionTriggered: AilmentReactionId | null;
  readonly paintStamped: PaintId;
  readonly paintConvertedFrom: readonly PaintId[];
  readonly selfStaticDebtDelta: number;
  readonly selfShockBuildup: number;
  readonly selfBurnPer60Steps: number;
  readonly operatorMoveSpeedMult: number;
  readonly targetTimeScale: number;
  readonly staggerExtensionMult: number;
  readonly cooldownReset: boolean;
  readonly energyRefund: number;
  readonly frictionDelta: number;
  readonly synergyTags: readonly string[];
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function computeScaledCooldown(baseCooldown: number, cdrPct: number): number {
  const safeCdr = Number.isFinite(cdrPct) ? Math.max(0, Math.min(80, cdrPct)) : 0;
  return Math.max(1, Math.round(baseCooldown * Math.max(0.2, 1 - safeCdr / 100)));
}

/**
 * Pure deterministic effect resolver for any skill in `ACTIVE_SKILL_CATALOG`.
 * Evaluates paint interactions, ailment reactions, overdrive overrides, and tactical trade-offs.
 */
export function resolveSkillEffect(
  skillId: ActiveSkillId,
  context: SkillResolutionContext = {},
): ResolvedSkillEffect {
  const spec = getSkillSpec(skillId);
  if (!spec) {
    throw new Error(`Unknown active skill: ${String(skillId)}`);
  }

  const baseWeaponDamage = Math.max(0, context.baseWeaponDamage ?? 25);
  const floorPaint = context.floorPaint ?? Paint.NONE;
  const targetAilments = context.targetAilments ?? [];
  const targetHpRatio = clampUnit(context.targetHpRatio ?? 1);
  const targetCrowdControlled = context.targetCrowdControlled ?? false;
  const targetShielded = context.targetShielded ?? false;
  const targetMass = Math.max(0.1, context.targetMass ?? 1.0);
  const targetIsBoss = context.targetIsBoss ?? false;
  const dragDistanceM = Math.max(0, context.dragDistanceM ?? 0);
  const wallSlamWithinWindow = context.wallSlamWithinWindow ?? false;
  const attackCount = Math.max(0, Math.floor(context.attackCount ?? 1));
  const operatorStaticDebt = Math.max(0, context.operatorStaticDebt ?? 0);
  const overdriveActive = context.overdriveActive ?? false;
  const hasAnchorBoots = context.hasAnchorBoots ?? false;
  const cdrPct = context.cooldownReductionPct ?? 0;

  const effectiveEnergyCost = overdriveActive ? 0 : spec.energyCost;
  const effectiveCooldownSteps = computeScaledCooldown(spec.cooldownSteps, cdrPct);
  let effectiveRadius = spec.radius;
  const effectiveRange = spec.range;
  let damage = baseWeaponDamage * spec.damageMult;
  let critChanceBonusPct = 0;
  let critDamageBonusPct = 0;
  let guaranteedCrit = false;
  let stagger = targetIsBoss ? spec.tacticalEffect.bossStagger : spec.tacticalEffect.stagger;
  const armorShredPct = spec.tacticalEffect.armorShredPct;
  const shieldStripPct = spec.tacticalEffect.shieldStripPct;
  let pullSpeedMps = spec.tacticalEffect.pullSpeedMps;
  let knockbackSpeedMps = spec.tacticalEffect.knockbackSpeedMps;
  const reflectDamageMult = spec.tacticalEffect.reflectDamageMult;
  let chainMaxTargets = spec.tacticalEffect.chainMaxTargets;
  let ailmentApplied: SkillAilmentId | null = spec.ailmentInteraction.applies;
  let ailmentBuildup = spec.ailmentInteraction.buildup;
  let ailmentCleansed: SkillAilmentId | null = null;
  let reactionTriggered: AilmentReactionId | null = null;
  const paintStamped = spec.paintSynergy.stampsPaint;
  const paintConvertedFrom = spec.paintSynergy.convertsFrom;
  let selfStaticDebtDelta = spec.ailmentInteraction.selfStaticDebtDelta;
  let selfShockBuildup = 0;
  const selfBurnPer60Steps = spec.ailmentInteraction.selfBurnPer60Steps;
  let operatorMoveSpeedMult = spec.tacticalEffect.operatorMoveSpeedMult;
  const targetTimeScale = spec.tacticalEffect.timeScale;
  const staggerExtensionMult = spec.tacticalEffect.staggerExtensionMult;
  let cooldownReset = false;
  let energyRefund = 0;
  let frictionDelta = 0;
  const synergyTags: string[] = [];

  if (overdriveActive) {
    synergyTags.push('overdrive_zero_energy');
  }

  switch (spec.id) {
    case 'gravity_well_sink': {
      if (floorPaint === Paint.CYAN) {
        pullSpeedMps = spec.tacticalEffect.pullSpeedMps * (1 + spec.tacticalEffect.cyanPullBonusPct / 100);
        synergyTags.push('cyan_pull_boost');
      }
      if (targetIsBoss) {
        pullSpeedMps = 0;
        synergyTags.push('boss_pull_immune');
      }
      break;
    }

    case 'cryo_bulkhead_stasis_dome': {
      if (targetAilments.includes('cryo') && baseWeaponDamage > 0) {
        reactionTriggered = 'shatter';
        damage = baseWeaponDamage * (1 + spec.ailmentInteraction.reactionDamageBonusPct / 100);
        synergyTags.push('cryo_shatter');
      }
      break;
    }

    case 'magnetic_scrap_vortex': {
      if (floorPaint === Paint.CRIMSON) {
        ailmentApplied = 'burn';
        synergyTags.push('crimson_blade_coating');
      } else if (floorPaint === Paint.OCHRE) {
        ailmentApplied = 'poison';
        synergyTags.push('ochre_blade_coating');
      }
      break;
    }

    case 'kinetic_repulsor_slam': {
      if (floorPaint === Paint.FOAM || floorPaint === Paint.CYAN) {
        knockbackSpeedMps = spec.tacticalEffect.knockbackSpeedMps * 1.35;
        synergyTags.push('lubricated_slide_boost');
      }
      if (wallSlamWithinWindow) {
        damage *= 1.85;
        stagger = targetIsBoss ? spec.tacticalEffect.bossStagger : 90;
        synergyTags.push('wall_slam_trauma');
      } else if (targetIsBoss) {
        stagger = 60;
      }
      break;
    }

    case 'arc_chain_singularity': {
      if (floorPaint === Paint.CYAN) {
        chainMaxTargets += spec.tacticalEffect.extraHopOnCyan;
        synergyTags.push('cyan_chain_bounce');
      }
      if (targetAilments.includes('burn')) {
        reactionTriggered = 'overload';
        damage *= 1 + spec.ailmentInteraction.reactionDamageBonusPct / 100;
        synergyTags.push('overload_detonation');
      }
      break;
    }

    case 'slag_meltdown_nova': {
      if (targetAilments.includes('poison')) {
        reactionTriggered = 'volatile_slag';
        damage *= 1 + spec.ailmentInteraction.reactionDamageBonusPct / 100;
        synergyTags.push('volatile_slag_reaction');
      }
      if (floorPaint === Paint.OCHRE || floorPaint === Paint.CRIMSON) {
        synergyTags.push('molten_paint_conversion');
      }
      break;
    }

    case 'corrosive_slurry_trench': {
      if (floorPaint === Paint.OCHRE) {
        ailmentBuildup = Math.round(spec.ailmentInteraction.buildup * 1.3);
        synergyTags.push('ochre_corrosion_amplified');
      }
      if (hasAnchorBoots) {
        operatorMoveSpeedMult = 1;
        synergyTags.push('anchor_boots_stable');
      }
      break;
    }

    case 'thermal_lance_sweep': {
      if (targetAilments.includes('cryo')) {
        reactionTriggered = 'thermal_shock';
        critChanceBonusPct = 60;
        damage *= 1 + spec.ailmentInteraction.reactionDamageBonusPct / 100;
        synergyTags.push('thermal_shock_crit');
      }
      break;
    }

    case 'phase_shift_decoy_detonation': {
      if (floorPaint === Paint.CYAN) {
        effectiveRadius = spec.radius * 2;
        ailmentCleansed = 'burn';
        synergyTags.push('cyan_double_blast', 'burn_cleanse');
      }
      break;
    }

    case 'optic_mirror_clone': {
      selfStaticDebtDelta = spec.ailmentInteraction.selfStaticDebtPerAttack * attackCount;
      synergyTags.push('mirror_combo_sync');
      break;
    }

    case 'voltage_tether': {
      if (targetMass <= 1.0 && !targetIsBoss) {
        if (floorPaint === Paint.OCHRE || floorPaint === Paint.AMBER) {
          damage *= 1 + 0.35 * dragDistanceM;
          synergyTags.push('hazard_drag_amplified');
        } else {
          synergyTags.push('light_target_yank');
        }
      } else {
        synergyTags.push('heavy_target_dash');
      }
      break;
    }

    case 'blink_strike_execution': {
      if (targetHpRatio <= spec.tacticalEffect.executeThresholdHpPct) {
        damage = baseWeaponDamage * spec.tacticalEffect.executeDamageMult;
        cooldownReset = true;
        energyRefund = spec.tacticalEffect.energyRefundOnKill;
        synergyTags.push('execute_kill_reset');
      } else if (targetShielded) {
        frictionDelta = 1;
        synergyTags.push('shielded_elite_friction_penalty');
      }
      break;
    }

    case 'telemetry_time_dilation': {
      synergyTags.push('two_of_five_dilation');
      break;
    }

    case 'emp_blackout_pulse': {
      if (floorPaint === Paint.CYAN) {
        effectiveRadius = spec.radius + 1.5;
        synergyTags.push('cyan_emp_expansion');
      }
      break;
    }

    case 'capacitor_overdrive_surge': {
      const gainedDebt = spec.ailmentInteraction.selfStaticDebtPerAttack * attackCount;
      selfStaticDebtDelta = gainedDebt;
      if (operatorStaticDebt + gainedDebt > 50) {
        selfShockBuildup = 60;
        synergyTags.push('overdrive_static_backfire');
      }
      break;
    }

    case 'orbital_rail_lock': {
      if (targetCrowdControlled || targetAilments.includes('cryo')) {
        guaranteedCrit = true;
        critDamageBonusPct = 50;
        damage *= 1.5;
        synergyTags.push('orbital_cc_guaranteed_crit');
      }
      break;
    }
  }

  return {
    skillId: spec.id,
    category: spec.category,
    archetype: spec.archetype,
    effectiveEnergyCost,
    effectiveCooldownSteps,
    effectiveRadius,
    effectiveRange,
    damage: Math.round(damage * 100) / 100,
    critChanceBonusPct,
    critDamageBonusPct,
    guaranteedCrit,
    stagger,
    armorShredPct,
    shieldStripPct,
    pullSpeedMps,
    knockbackSpeedMps,
    reflectDamageMult,
    chainMaxTargets,
    ailmentApplied,
    ailmentBuildup,
    ailmentCleansed,
    reactionTriggered,
    paintStamped,
    paintConvertedFrom,
    selfStaticDebtDelta,
    selfShockBuildup,
    selfBurnPer60Steps,
    operatorMoveSpeedMult,
    targetTimeScale,
    staggerExtensionMult,
    cooldownReset,
    energyRefund,
    frictionDelta,
    synergyTags,
  };
}
