/** Shape of a skill in the catalog. */

import type { PaintId } from '../../events';
import type {
  ActiveSkillArchetype,
  ActiveSkillId,
  AilmentReactionId,
  SkillAilmentId,
  SkillCategory,
} from './ids';

export interface PaintSynergySpec {
  readonly primaryPaint: PaintId;
  readonly interactsWith: readonly PaintId[];
  readonly stampsPaint: PaintId;
  readonly convertsFrom: readonly PaintId[];
  readonly summary: string;
}

export interface AilmentInteractionSpec {
  readonly applies: SkillAilmentId | null;
  readonly secondaryApplies: SkillAilmentId | null;
  readonly buildup: number;
  readonly tickIntervalSteps: number;
  readonly cleanses: SkillAilmentId | null;
  readonly cleanseRequiresPaint: PaintId;
  readonly bonusVsAilment: SkillAilmentId | null;
  readonly triggerReaction: AilmentReactionId | null;
  readonly reactionDamageBonusPct: number;
  readonly selfStaticDebtDelta: number;
  readonly selfStaticDebtPerAttack: number;
  readonly selfBurnPer60Steps: number;
  readonly spreadRatioOnKill: number;
  readonly spreadRadius: number;
  readonly summary: string;
}

export type TacticalEffectKind =
  | 'singularity_pull'
  | 'stasis_dome'
  | 'orbiting_blades'
  | 'radial_repulsor'
  | 'chain_arc'
  | 'slag_detonation'
  | 'slurry_corridor'
  | 'plasma_beam_channel'
  | 'translocate_decoy'
  | 'hologram_mirror'
  | 'mass_tether'
  | 'execute_dash'
  | 'time_dilation_field'
  | 'emp_pulse'
  | 'overdrive_surge'
  | 'orbital_strike';

export interface TacticalEffectSpec {
  readonly kind: TacticalEffectKind;
  readonly pullSpeedMps: number;
  readonly cyanPullBonusPct: number;
  readonly knockbackSpeedMps: number;
  readonly aoeDamageTakenBonusPct: number;
  readonly armorShredPct: number;
  readonly armorShredDurationSteps: number;
  readonly shieldStripPct: number;
  readonly stagger: number;
  readonly bossStagger: number;
  readonly haltsProjectiles: boolean;
  readonly reflectsProjectiles: boolean;
  readonly reflectDamageMult: number;
  readonly chainMaxTargets: number;
  readonly extraHopOnCyan: number;
  readonly timeScale: number;
  readonly staggerExtensionMult: number;
  readonly operatorMoveSpeedMult: number;
  readonly executeThresholdHpPct: number;
  readonly executeDamageMult: number;
  readonly resetCooldownOnKill: boolean;
  readonly energyRefundOnKill: number;
  readonly zeroEnergySkillsAndDodges: boolean;
  readonly attackSpeedBonusPct: number;
  readonly iframes: number;
  readonly tradeOff: string;
}

export interface ActiveSkillSpec {
  readonly id: ActiveSkillId;
  readonly name: string;
  readonly category: SkillCategory;
  readonly archetype: ActiveSkillArchetype;
  readonly description: string;
  readonly cooldownSteps: number;
  readonly energyCost: number;
  readonly maxCharges: number;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly durationSteps: number;
  readonly dodgeCancelable: boolean;
  readonly range: number;
  readonly radius: number;
  readonly damageMult: number;
  readonly paintSynergy: PaintSynergySpec;
  readonly ailmentInteraction: AilmentInteractionSpec;
  readonly tacticalEffect: TacticalEffectSpec;
}
