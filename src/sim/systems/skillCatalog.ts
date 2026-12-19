/**
 * Pure deterministic 16-skill Active Skills Catalog (`src/sim/systems/skillCatalog.ts`).
 *
 * Zero Three.js, zero DOM, zero unseeded PRNG, zero wall-clock timestamps.
 * All timers, cooldowns, and cadences operate in fixed `1/60 s` simulation steps.
 */

import { Paint, type PaintId } from '../events';
import type { AilmentId } from './ailments';

export const SKILL_CATEGORIES = ['offensive', 'mobility', 'control', 'defensive'] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export const ACTIVE_SKILL_ARCHETYPES = [
  'space_cc',
  'elemental_overdrive',
  'mobility_deception',
  'telemetry_breaker',
] as const;
export type ActiveSkillArchetype = (typeof ACTIVE_SKILL_ARCHETYPES)[number];

export const ACTIVE_SKILL_IDS = [
  'gravity_well_sink',
  'cryo_bulkhead_stasis_dome',
  'magnetic_scrap_vortex',
  'kinetic_repulsor_slam',
  'arc_chain_singularity',
  'slag_meltdown_nova',
  'corrosive_slurry_trench',
  'thermal_lance_sweep',
  'phase_shift_decoy_detonation',
  'optic_mirror_clone',
  'voltage_tether',
  'blink_strike_execution',
  'telemetry_time_dilation',
  'emp_blackout_pulse',
  'capacitor_overdrive_surge',
  'orbital_rail_lock',
] as const;

export type ActiveSkillId = (typeof ACTIVE_SKILL_IDS)[number];

export type SkillAilmentId = AilmentId | 'cryo';

export type AilmentReactionId = 'shatter' | 'overload' | 'volatile_slag' | 'thermal_shock';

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

export const SKILL_CATALOG_BOUNDS = {
  totalSkills: 16,
  skillsPerArchetype: 4,
  energyCost: { min: 0, max: 100 },
  cooldownSteps: { min: 60, max: 1800 },
  maxCharges: { min: 1, max: 4 },
  windupSteps: { min: 1, max: 60 },
  activeSteps: { min: 1, max: 600 },
  recoverySteps: { min: 1, max: 60 },
  durationSteps: { min: 1, max: 600 },
  range: { min: 0, max: 20 },
  radius: { min: 0, max: 15 },
  damageMult: { min: 0, max: 5 },
} as const;

export const ACTIVE_SKILL_CATALOG: Record<ActiveSkillId, ActiveSkillSpec> = {
  gravity_well_sink: {
    id: 'gravity_well_sink',
    name: 'Gravity Well Sink',
    category: 'control',
    archetype: 'space_cc',
    description:
      'Deploy a localized gravimetric sink at aim that drags non-boss hostiles and loose salvage inward while amplifying area trauma.',
    cooldownSteps: 480,
    energyCost: 35,
    maxCharges: 1,
    windupSteps: 8,
    activeSteps: 180,
    recoverySteps: 8,
    durationSteps: 180,
    dodgeCancelable: true,
    range: 8.0,
    radius: 6.5,
    damageMult: 0.25,
    paintSynergy: {
      primaryPaint: Paint.CYAN,
      interactsWith: [Paint.CYAN],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'Pull speed increases by +40% for hostiles standing on cyan paint.',
    },
    ailmentInteraction: {
      applies: null,
      secondaryApplies: null,
      buildup: 0,
      tickIntervalSteps: 30,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'No direct ailment application; clusters targets for follow-up area reactions.',
    },
    tacticalEffect: {
      kind: 'singularity_pull',
      pullSpeedMps: 7.5,
      cyanPullBonusPct: 40,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 25,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 20,
      bossStagger: 0,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Pulls loose floor drops toward core and blocks auto-pickup until expiration.',
    },
  },

  cryo_bulkhead_stasis_dome: {
    id: 'cryo_bulkhead_stasis_dome',
    name: 'Cryo-Bulkhead Stasis Dome',
    category: 'defensive',
    archetype: 'space_cc',
    description:
      'Erect a pressurized cryogenic containment dome that arrests incoming projectiles in mid-flight and flash-freezes hostiles inside.',
    cooldownSteps: 600,
    energyCost: 40,
    maxCharges: 1,
    windupSteps: 6,
    activeSteps: 210,
    recoverySteps: 8,
    durationSteps: 210,
    dodgeCancelable: true,
    range: 0,
    radius: 4.5,
    damageMult: 0,
    paintSynergy: {
      primaryPaint: Paint.WHITE,
      interactsWith: [],
      stampsPaint: Paint.WHITE,
      convertsFrom: [],
      summary: 'Heavy impacts against frozen targets trigger Shatter and coat the floor in white paint.',
    },
    ailmentInteraction: {
      applies: 'cryo',
      secondaryApplies: null,
      buildup: 100,
      tickIntervalSteps: 30,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: 'cryo',
      triggerReaction: 'shatter',
      reactionDamageBonusPct: 45,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Applies 100 cryo buildup every 30 steps; heavy hits trigger +45% Shatter trauma.',
    },
    tacticalEffect: {
      kind: 'stasis_dome',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 40,
      bossStagger: 40,
      haltsProjectiles: true,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Halted hostile projectiles remain suspended as live hazards until the dome disperses.',
    },
  },

  magnetic_scrap_vortex: {
    id: 'magnetic_scrap_vortex',
    name: 'Magnetic Scrap Vortex',
    category: 'defensive',
    archetype: 'space_cc',
    description:
      'Spin up an inductive ring of up to 8 ferro-shrapnel blades that strip nearby armor, coat edges in chemical paint, and salvage Tier 1 drops into tape.',
    cooldownSteps: 540,
    energyCost: 30,
    maxCharges: 1,
    windupSteps: 6,
    activeSteps: 240,
    recoverySteps: 8,
    durationSteps: 240,
    dodgeCancelable: true,
    range: 5.5,
    radius: 3.2,
    damageMult: 0.45,
    paintSynergy: {
      primaryPaint: Paint.OCHRE,
      interactsWith: [Paint.OCHRE, Paint.CRIMSON],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'Blades crossing ochre or crimson paint acquire poison or burn coatings.',
    },
    ailmentInteraction: {
      applies: 'poison',
      secondaryApplies: 'burn',
      buildup: 25,
      tickIntervalSteps: 15,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Coated blades inflict poison (ochre) or burn (crimson) buildup every 15 steps.',
    },
    tacticalEffect: {
      kind: 'orbiting_blades',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 35,
      armorShredDurationSteps: 240,
      shieldStripPct: 0,
      stagger: 15,
      bossStagger: 15,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 8,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Consumes uncollected Tier 1 hardware drops within 3.2 m into tape salvage.',
    },
  },

  kinetic_repulsor_slam: {
    id: 'kinetic_repulsor_slam',
    name: 'Kinetic Repulsor Slam',
    category: 'control',
    archetype: 'space_cc',
    description:
      'Discharge a 5.0 m radial kinetic shockwave that hurls targets into bulkheads for massive impact stagger and reflects hostile projectiles.',
    cooldownSteps: 360,
    energyCost: 25,
    maxCharges: 1,
    windupSteps: 5,
    activeSteps: 4,
    recoverySteps: 9,
    durationSteps: 18,
    dodgeCancelable: true,
    range: 5.0,
    radius: 5.0,
    damageMult: 1.35,
    paintSynergy: {
      primaryPaint: Paint.FOAM,
      interactsWith: [Paint.FOAM, Paint.CYAN],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'Targets standing on foam or cyan paint slide +35% farther from the impulse.',
    },
    ailmentInteraction: {
      applies: null,
      secondaryApplies: null,
      buildup: 0,
      tickIntervalSteps: 0,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Pure kinetic impulse; relies on wall-slam collisions and reflected ordinance.',
    },
    tacticalEffect: {
      kind: 'radial_repulsor',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 11.0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 60,
      bossStagger: 120,
      haltsProjectiles: false,
      reflectsProjectiles: true,
      reflectDamageMult: 1.6,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Scatters melee packs away unless paired with gravimetric or tether pull.',
    },
  },

  arc_chain_singularity: {
    id: 'arc_chain_singularity',
    name: 'Arc-Chain Singularity',
    category: 'offensive',
    archetype: 'elemental_overdrive',
    description:
      'Fire a high-voltage capacitor discharge that arcs across up to 8 clustered targets, detonating Overload on burning foes.',
    cooldownSteps: 420,
    energyCost: 35,
    maxCharges: 1,
    windupSteps: 6,
    activeSteps: 6,
    recoverySteps: 10,
    durationSteps: 12,
    dodgeCancelable: true,
    range: 8.0,
    radius: 4.5,
    damageMult: 1.5,
    paintSynergy: {
      primaryPaint: Paint.CYAN,
      interactsWith: [Paint.CYAN],
      stampsPaint: Paint.CYAN,
      convertsFrom: [],
      summary: 'Conductive cyan paint grants +1 extra chain hop per arc link.',
    },
    ailmentInteraction: {
      applies: 'shock',
      secondaryApplies: null,
      buildup: 100,
      tickIntervalSteps: 1,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: 'burn',
      triggerReaction: 'overload',
      reactionDamageBonusPct: 35,
      selfStaticDebtDelta: 25,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary:
        'Applies 100 shock buildup; detonates Overload (+35% damage) vs burning targets and adds +25 staticDebt.',
    },
    tacticalEffect: {
      kind: 'chain_arc',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 40,
      bossStagger: 35,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 8,
      extraHopOnCyan: 1,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Adds +25 staticDebt to the operator capacitor bank on every discharge.',
    },
  },

  slag_meltdown_nova: {
    id: 'slag_meltdown_nova',
    name: 'Slag Meltdown Nova',
    category: 'offensive',
    archetype: 'elemental_overdrive',
    description:
      'Superheat nearby fuel and oil spills after a 30-step priming delay, converting ochre and crimson paint into molten amber slag.',
    cooldownSteps: 600,
    energyCost: 45,
    maxCharges: 1,
    windupSteps: 30,
    activeSteps: 6,
    recoverySteps: 12,
    durationSteps: 240,
    dodgeCancelable: false,
    range: 7.0,
    radius: 7.0,
    damageMult: 2.1,
    paintSynergy: {
      primaryPaint: Paint.AMBER,
      interactsWith: [Paint.OCHRE, Paint.CRIMSON],
      stampsPaint: Paint.AMBER,
      convertsFrom: [Paint.OCHRE, Paint.CRIMSON],
      summary: 'Converts ochre and crimson cells within 7.0 m into molten amber pools for 240 steps.',
    },
    ailmentInteraction: {
      applies: 'burn',
      secondaryApplies: null,
      buildup: 45,
      tickIntervalSteps: 20,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: 'poison',
      triggerReaction: 'volatile_slag',
      reactionDamageBonusPct: 40,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 15,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Inflicts 45 burn buildup every 20 steps; triggers Volatile Slag (+40%) vs poisoned targets.',
    },
    tacticalEffect: {
      kind: 'slag_detonation',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 4.0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 55,
      bossStagger: 50,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff:
        'Overwrites tactical ochre/crimson paint and inflicts 15 burn per 60 steps while standing inside.',
    },
  },

  corrosive_slurry_trench: {
    id: 'corrosive_slurry_trench',
    name: 'Corrosive Slurry Trench',
    category: 'control',
    archetype: 'elemental_overdrive',
    description:
      'Pressurize an industrial solvent nozzle to lay down a 9.0 m by 2.6 m ochre corridor that strips armor and saturates targets with poison.',
    cooldownSteps: 450,
    energyCost: 30,
    maxCharges: 1,
    windupSteps: 5,
    activeSteps: 24,
    recoverySteps: 8,
    durationSteps: 300,
    dodgeCancelable: true,
    range: 9.0,
    radius: 1.3,
    damageMult: 0.85,
    paintSynergy: {
      primaryPaint: Paint.OCHRE,
      interactsWith: [Paint.OCHRE],
      stampsPaint: Paint.OCHRE,
      convertsFrom: [],
      summary: 'Writes ochre slurry across the corridor, amplifying poison DoT by +30%.',
    },
    ailmentInteraction: {
      applies: 'poison',
      secondaryApplies: null,
      buildup: 35,
      tickIntervalSteps: 20,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Applies 35 poison buildup every 20 steps (+30% poison DoT while standing on ochre).',
    },
    tacticalEffect: {
      kind: 'slurry_corridor',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 40,
      armorShredDurationSteps: 300,
      shieldStripPct: 0,
      stagger: 20,
      bossStagger: 15,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 0.6,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Ochre slurry slows operator movement to 0.6x unless stabilized by anchor boots.',
    },
  },

  thermal_lance_sweep: {
    id: 'thermal_lance_sweep',
    name: 'Thermal Lance Sweep',
    category: 'offensive',
    archetype: 'elemental_overdrive',
    description:
      'Channel a 12.0 m industrial plasma cutting beam that slices destructible cover, scorches amber paint, and thermal-shocks frozen targets.',
    cooldownSteps: 540,
    energyCost: 50,
    maxCharges: 1,
    windupSteps: 10,
    activeSteps: 90,
    recoverySteps: 12,
    durationSteps: 90,
    dodgeCancelable: false,
    range: 12.0,
    radius: 0.6,
    damageMult: 1.9,
    paintSynergy: {
      primaryPaint: Paint.AMBER,
      interactsWith: [],
      stampsPaint: Paint.AMBER,
      convertsFrom: [],
      summary: 'Scorches amber streaks along the beam line while piercing destructible cover.',
    },
    ailmentInteraction: {
      applies: 'burn',
      secondaryApplies: null,
      buildup: 25,
      tickIntervalSteps: 10,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: 'cryo',
      triggerReaction: 'thermal_shock',
      reactionDamageBonusPct: 60,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Deals 25 burn every 10 steps; +60% Thermal Shock critical bonus vs cryo-afflicted targets.',
    },
    tacticalEffect: {
      kind: 'plasma_beam_channel',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 30,
      bossStagger: 25,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 0.35,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Restricts operator movement to 35% speed and locks out dodge-canceling for 45 steps.',
    },
  },

  phase_shift_decoy_detonation: {
    id: 'phase_shift_decoy_detonation',
    name: 'Phase-Shift Decoy Detonation',
    category: 'mobility',
    archetype: 'mobility_deception',
    description:
      'Translocate 6.5 m along aim while leaving behind a taunting electromagnetic decoy that detonates after 150 steps.',
    cooldownSteps: 420,
    energyCost: 30,
    maxCharges: 1,
    windupSteps: 2,
    activeSteps: 6,
    recoverySteps: 6,
    durationSteps: 150,
    dodgeCancelable: true,
    range: 6.5,
    radius: 3.0,
    damageMult: 1.65,
    paintSynergy: {
      primaryPaint: Paint.CYAN,
      interactsWith: [Paint.CYAN],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'Departing cyan paint cleanses active burn and doubles decoy detonation radius to 6.0 m.',
    },
    ailmentInteraction: {
      applies: 'shock',
      secondaryApplies: null,
      buildup: 80,
      tickIntervalSteps: 150,
      cleanses: 'burn',
      cleanseRequiresPaint: Paint.CYAN,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 25,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary:
        'Cleanses burn on cyan departure, adds +25 staticDebt, and detonates decoy for 80 shock buildup.',
    },
    tacticalEffect: {
      kind: 'translocate_decoy',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 3.5,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 50,
      bossStagger: 45,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 12,
      tradeOff: 'Translocation stops at solid wall geometry and adds +25 staticDebt.',
    },
  },

  optic_mirror_clone: {
    id: 'optic_mirror_clone',
    name: 'Optic Mirror Clone',
    category: 'mobility',
    archetype: 'mobility_deception',
    description:
      'Project a synchronized holographic combat double offset by 1.8 m that mirrors 3 weapon combos at 65% damage with full paint and staticDebt buildup.',
    cooldownSteps: 540,
    energyCost: 35,
    maxCharges: 1,
    windupSteps: 5,
    activeSteps: 360,
    recoverySteps: 6,
    durationSteps: 360,
    dodgeCancelable: true,
    range: 1.8,
    radius: 1.8,
    damageMult: 0.65,
    paintSynergy: {
      primaryPaint: Paint.CYAN,
      interactsWith: [Paint.CYAN, Paint.AMBER, Paint.WHITE],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'Mirrors full weapon paint streaks alongside the operator weapon swing.',
    },
    ailmentInteraction: {
      applies: null,
      secondaryApplies: null,
      buildup: 0,
      tickIntervalSteps: 1,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 8,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Doubles weapon staticDebt and ailment buildup rate while active across 3 combos.',
    },
    tacticalEffect: {
      kind: 'hologram_mirror',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 20,
      bossStagger: 15,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Holographic projection shatters immediately on any hostile AoE or EMP impact.',
    },
  },

  voltage_tether: {
    id: 'voltage_tether',
    name: 'Voltage Tether',
    category: 'mobility',
    archetype: 'mobility_deception',
    description:
      'Fire a high-tension magnetic winch line up to 10.0 m: yank light targets across floor hazards or launch yourself into heavy bosses.',
    cooldownSteps: 300,
    energyCost: 20,
    maxCharges: 2,
    windupSteps: 4,
    activeSteps: 90,
    recoverySteps: 6,
    durationSteps: 90,
    dodgeCancelable: true,
    range: 10.0,
    radius: 1.0,
    damageMult: 1.15,
    paintSynergy: {
      primaryPaint: Paint.OCHRE,
      interactsWith: [Paint.OCHRE, Paint.AMBER],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'Dragging light targets across ochre or amber paint adds +35% damage per meter.',
    },
    ailmentInteraction: {
      applies: 'shock',
      secondaryApplies: null,
      buildup: 40,
      tickIntervalSteps: 1,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Delivers 40 shock buildup upon tether latch.',
    },
    tacticalEffect: {
      kind: 'mass_tether',
      pullSpeedMps: 12.0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 35,
      bossStagger: 30,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 15,
      tradeOff: 'Latching onto heavy bosses pulls the operator directly into melee windup range.',
    },
  },

  blink_strike_execution: {
    id: 'blink_strike_execution',
    name: 'Blink-Strike Execution',
    category: 'mobility',
    archetype: 'mobility_deception',
    description:
      'Dash up to 8.0 m through the lowest-HP target in a 2.0 m cone for lethal execution trauma; killing within 10 steps resets cooldown and spreads ailments.',
    cooldownSteps: 360,
    energyCost: 25,
    maxCharges: 1,
    windupSteps: 3,
    activeSteps: 10,
    recoverySteps: 7,
    durationSteps: 10,
    dodgeCancelable: true,
    range: 8.0,
    radius: 2.0,
    damageMult: 1.4,
    paintSynergy: {
      primaryPaint: Paint.CRIMSON,
      interactsWith: [],
      stampsPaint: Paint.CRIMSON,
      convertsFrom: [],
      summary: 'Leaves arterial crimson splash on lethal execution.',
    },
    ailmentInteraction: {
      applies: null,
      secondaryApplies: null,
      buildup: 0,
      tickIntervalSteps: 1,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0.5,
      spreadRadius: 3.0,
      summary: 'Execution kills spread 50% of the target active ailments to hostiles within 3.0 m.',
    },
    tacticalEffect: {
      kind: 'execute_dash',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 45,
      bossStagger: 35,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0.35,
      executeDamageMult: 2.6,
      resetCooldownOnKill: true,
      energyRefundOnKill: 15,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 10,
      tradeOff: 'Failing to kill incurs full 360-step cooldown and adds +1 Friction on shielded elites.',
    },
  },

  telemetry_time_dilation: {
    id: 'telemetry_time_dilation',
    name: 'Telemetry Time-Dilation',
    category: 'control',
    archetype: 'telemetry_breaker',
    description:
      'Anchor a 6.0 m telemetry desync zone where hostile actors and projectiles step on a 2-of-5 (0.4x) cadence and stagger windows last 2.5x longer.',
    cooldownSteps: 720,
    energyCost: 45,
    maxCharges: 1,
    windupSteps: 8,
    activeSteps: 240,
    recoverySteps: 8,
    durationSteps: 240,
    dodgeCancelable: true,
    range: 8.0,
    radius: 6.0,
    damageMult: 0,
    paintSynergy: {
      primaryPaint: Paint.CYAN,
      interactsWith: [],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'Preserves underlying floor paint while distorting local step cadence.',
    },
    ailmentInteraction: {
      applies: null,
      secondaryApplies: null,
      buildup: 0,
      tickIntervalSteps: 1,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Operator self-ailments tick at full 1.0x cadence while hostiles tick at 0.4x.',
    },
    tacticalEffect: {
      kind: 'time_dilation_field',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 0,
      bossStagger: 0,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 0.4,
      staggerExtensionMult: 2.5,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Operator cooldowns, energy regeneration, and self-ailments continue ticking at 1.0x rate.',
    },
  },

  emp_blackout_pulse: {
    id: 'emp_blackout_pulse',
    name: 'EMP Blackout Pulse',
    category: 'defensive',
    archetype: 'telemetry_breaker',
    description:
      'Detonate an 8.0 m electromagnetic blackout pulse that strips 100% shields, cancels hostile windups into 90-step stagger, and disables automated turrets.',
    cooldownSteps: 600,
    energyCost: 40,
    maxCharges: 1,
    windupSteps: 6,
    activeSteps: 4,
    recoverySteps: 10,
    durationSteps: 90,
    dodgeCancelable: true,
    range: 8.0,
    radius: 8.0,
    damageMult: 0.9,
    paintSynergy: {
      primaryPaint: Paint.CYAN,
      interactsWith: [Paint.CYAN],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'Conductive cyan paint extends pulse radius by +1.5 m to 9.5 m.',
    },
    ailmentInteraction: {
      applies: 'shock',
      secondaryApplies: null,
      buildup: 60,
      tickIntervalSteps: 1,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Applies 60 shock buildup across the blast radius and strips 100% energy shields.',
    },
    tacticalEffect: {
      kind: 'emp_pulse',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 2.0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 100,
      stagger: 90,
      bossStagger: 90,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: 'Destroys own optic clone and dims visor telemetry clarity for 90 steps.',
    },
  },

  capacitor_overdrive_surge: {
    id: 'capacitor_overdrive_surge',
    name: 'Capacitor Overdrive Surge',
    category: 'offensive',
    archetype: 'telemetry_breaker',
    description:
      'Bypass capacitor safety limiters for 300 steps of +100% attack speed and zero energy cost on dodges and active skills, accumulating +8 staticDebt per attack.',
    cooldownSteps: 720,
    energyCost: 0,
    maxCharges: 1,
    windupSteps: 4,
    activeSteps: 300,
    recoverySteps: 6,
    durationSteps: 300,
    dodgeCancelable: true,
    range: 0,
    radius: 3.5,
    damageMult: 0,
    paintSynergy: {
      primaryPaint: Paint.CYAN,
      interactsWith: [Paint.CYAN],
      stampsPaint: Paint.NONE,
      convertsFrom: [],
      summary: 'No direct floor paint stamp; pairs with conductive cyan capacitor discharge builds.',
    },
    ailmentInteraction: {
      applies: null,
      secondaryApplies: null,
      buildup: 0,
      tickIntervalSteps: 1,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: null,
      triggerReaction: null,
      reactionDamageBonusPct: 0,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 8,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Generates +8 staticDebt per attack; finishing above 50 staticDebt inflicts 60 self-shock.',
    },
    tacticalEffect: {
      kind: 'overdrive_surge',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 0,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 0,
      armorShredDurationSteps: 0,
      shieldStripPct: 0,
      stagger: 0,
      bossStagger: 0,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: true,
      attackSpeedBonusPct: 100,
      iframes: 0,
      tradeOff:
        'Ending overdrive with staticDebt > 50 inflicts 60 shock and 120 steps of 50% slower energy regen.',
    },
  },

  orbital_rail_lock: {
    id: 'orbital_rail_lock',
    name: 'Orbital Rail-Lock',
    category: 'offensive',
    archetype: 'telemetry_breaker',
    description:
      'Designate a 3.5 m target lock up to 12.0 m for a 90-step kinetic orbital impact dealing 420% weapon damage, guaranteed crits vs controlled foes, and heavy armor shred.',
    cooldownSteps: 780,
    energyCost: 50,
    maxCharges: 1,
    windupSteps: 10,
    activeSteps: 90,
    recoverySteps: 12,
    durationSteps: 90,
    dodgeCancelable: false,
    range: 12.0,
    radius: 3.5,
    damageMult: 4.2,
    paintSynergy: {
      primaryPaint: Paint.VOID,
      interactsWith: [],
      stampsPaint: Paint.VOID,
      convertsFrom: [],
      summary: 'Permanently craters the center cell with void paint surrounded by scorched amber.',
    },
    ailmentInteraction: {
      applies: null,
      secondaryApplies: null,
      buildup: 0,
      tickIntervalSteps: 90,
      cleanses: null,
      cleanseRequiresPaint: Paint.NONE,
      bonusVsAilment: 'cryo',
      triggerReaction: null,
      reactionDamageBonusPct: 50,
      selfStaticDebtDelta: 0,
      selfStaticDebtPerAttack: 0,
      selfBurnPer60Steps: 0,
      spreadRatioOnKill: 0,
      spreadRadius: 0,
      summary: 'Guaranteed critical strike (+50% crit damage) against crowd-controlled or frozen targets.',
    },
    tacticalEffect: {
      kind: 'orbital_strike',
      pullSpeedMps: 0,
      cyanPullBonusPct: 0,
      knockbackSpeedMps: 8.5,
      aoeDamageTakenBonusPct: 0,
      armorShredPct: 50,
      armorShredDurationSteps: 300,
      shieldStripPct: 0,
      stagger: 120,
      bossStagger: 180,
      haltsProjectiles: false,
      reflectsProjectiles: false,
      reflectDamageMult: 1,
      chainMaxTargets: 1,
      extraHopOnCyan: 0,
      timeScale: 1,
      staggerExtensionMult: 1,
      operatorMoveSpeedMult: 1,
      executeThresholdHpPct: 0,
      executeDamageMult: 1,
      resetCooldownOnKill: false,
      energyRefundOnKill: 0,
      zeroEnergySkillsAndDodges: false,
      attackSpeedBonusPct: 0,
      iframes: 0,
      tradeOff: '90-step lock delay before impact; stamped void crater permanently blocks floor paint.',
    },
  },
};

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

export interface SkillCatalogValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export function getSkillSpec(id: ActiveSkillId): ActiveSkillSpec;
export function getSkillSpec(id: string): ActiveSkillSpec | undefined;
export function getSkillSpec(id: string): ActiveSkillSpec | undefined {
  if (!Object.hasOwn(ACTIVE_SKILL_CATALOG, id)) {
    return undefined;
  }
  return ACTIVE_SKILL_CATALOG[id as ActiveSkillId];
}

export function listSkillsByCategory(
  categoryOrArchetype: SkillCategory | ActiveSkillArchetype,
): ActiveSkillSpec[] {
  const results: ActiveSkillSpec[] = [];
  for (const id of ACTIVE_SKILL_IDS) {
    const spec = ACTIVE_SKILL_CATALOG[id];
    if (spec.category === categoryOrArchetype || spec.archetype === categoryOrArchetype) {
      results.push(spec);
    }
  }
  return results;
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

function checkBounds(
  errors: string[],
  skillKey: string,
  field: string,
  value: number,
  bounds: { readonly min: number; readonly max: number },
  integer: boolean,
): void {
  if (!Number.isFinite(value)) {
    errors.push(`${skillKey}.${field} must be a finite number`);
    return;
  }
  if (integer && !Number.isInteger(value)) {
    errors.push(`${skillKey}.${field} must be an integer (got ${value})`);
  }
  if (value < bounds.min || value > bounds.max) {
    errors.push(`${skillKey}.${field} (${value}) out of bounds [${bounds.min}, ${bounds.max}]`);
  }
}

/**
 * Validates structural integrity, archetype balance, uniqueness, and strict numeric bounds
 * across the entire active skills catalog.
 */
export function validateSkillCatalogBounds(
  catalog: Record<string, ActiveSkillSpec> = ACTIVE_SKILL_CATALOG,
): SkillCatalogValidationResult {
  const errors: string[] = [];
  const entries = Object.entries(catalog);

  if (entries.length !== SKILL_CATALOG_BOUNDS.totalSkills) {
    errors.push(`Expected ${SKILL_CATALOG_BOUNDS.totalSkills} skills, found ${entries.length}`);
  }

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const archetypeCounts: Record<ActiveSkillArchetype, number> = {
    space_cc: 0,
    elemental_overdrive: 0,
    mobility_deception: 0,
    telemetry_breaker: 0,
  };
  const categoryCounts: Record<SkillCategory, number> = {
    offensive: 0,
    mobility: 0,
    control: 0,
    defensive: 0,
  };

  for (const [key, spec] of entries) {
    if (spec.id !== key) {
      errors.push(`Catalog key "${key}" does not match spec.id "${spec.id}"`);
    }
    if (seenIds.has(spec.id)) {
      errors.push(`Duplicate skill id: ${spec.id}`);
    }
    seenIds.add(spec.id);

    const normalizedName = spec.name.trim().toLowerCase();
    if (!normalizedName) {
      errors.push(`${key}.name must be non-empty`);
    } else if (seenNames.has(normalizedName)) {
      errors.push(`Duplicate skill name: ${spec.name}`);
    }
    seenNames.add(normalizedName);

    if (!spec.description.trim()) {
      errors.push(`${key}.description must be non-empty`);
    }

    if (ACTIVE_SKILL_ARCHETYPES.includes(spec.archetype)) {
      archetypeCounts[spec.archetype] += 1;
    } else {
      errors.push(`${key}.archetype "${String(spec.archetype)}" is invalid`);
    }

    if (SKILL_CATEGORIES.includes(spec.category)) {
      categoryCounts[spec.category] += 1;
    } else {
      errors.push(`${key}.category "${String(spec.category)}" is invalid`);
    }

    checkBounds(errors, key, 'energyCost', spec.energyCost, SKILL_CATALOG_BOUNDS.energyCost, true);
    checkBounds(errors, key, 'cooldownSteps', spec.cooldownSteps, SKILL_CATALOG_BOUNDS.cooldownSteps, true);
    checkBounds(errors, key, 'maxCharges', spec.maxCharges, SKILL_CATALOG_BOUNDS.maxCharges, true);
    checkBounds(errors, key, 'windupSteps', spec.windupSteps, SKILL_CATALOG_BOUNDS.windupSteps, true);
    checkBounds(errors, key, 'activeSteps', spec.activeSteps, SKILL_CATALOG_BOUNDS.activeSteps, true);
    checkBounds(errors, key, 'recoverySteps', spec.recoverySteps, SKILL_CATALOG_BOUNDS.recoverySteps, true);
    checkBounds(errors, key, 'durationSteps', spec.durationSteps, SKILL_CATALOG_BOUNDS.durationSteps, true);
    checkBounds(errors, key, 'range', spec.range, SKILL_CATALOG_BOUNDS.range, false);
    checkBounds(errors, key, 'radius', spec.radius, SKILL_CATALOG_BOUNDS.radius, false);
    checkBounds(errors, key, 'damageMult', spec.damageMult, SKILL_CATALOG_BOUNDS.damageMult, false);

    if (spec.cooldownSteps <= spec.windupSteps + spec.recoverySteps) {
      errors.push(`${key}.cooldownSteps must exceed windupSteps + recoverySteps`);
    }
    if (typeof spec.dodgeCancelable !== 'boolean') {
      errors.push(`${key}.dodgeCancelable must be boolean`);
    }
    if (!spec.tacticalEffect.tradeOff.trim()) {
      errors.push(`${key}.tacticalEffect.tradeOff must be non-empty`);
    }
  }

  for (const arch of ACTIVE_SKILL_ARCHETYPES) {
    if (archetypeCounts[arch] !== SKILL_CATALOG_BOUNDS.skillsPerArchetype) {
      errors.push(
        `Archetype "${arch}" must have ${SKILL_CATALOG_BOUNDS.skillsPerArchetype} skills, found ${archetypeCounts[arch]}`,
      );
    }
  }

  for (const cat of SKILL_CATEGORIES) {
    if (categoryCounts[cat] < 1) {
      errors.push(`Category "${cat}" must contain at least 1 skill`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
