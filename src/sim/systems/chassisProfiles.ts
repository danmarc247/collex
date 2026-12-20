/**
 * Pure simulation Reconfigurable Chassis Profiles (`src/sim/systems/chassisProfiles.ts`).
 *
 * Pure TypeScript: zero renderer imports, zero DOM, zero wall-clock timers, zero ambient RNG.
 * K-04 switches between three reconfigurable chassis profiles at any Outpost Hub without
 * item restrictions or forced unequipping:
 *  - Early game (Lv 1-5): minimal <= 5% stat nudges, free reconfiguration in any Hub.
 *  - Mid game (Lv 6-15): unlocks signature mid-tier perk + modest reconfiguration fee.
 *  - Endgame (Lv 16+): unlocks build-defining keystone + scaled reconfiguration fee.
 */

import { z } from 'zod';
import { type Currencies, STAT_KEYS, type Stats } from '../items/types';

export const CHASSIS_PROFILE_IDS = ['vanguard_breacher', 'arc_technician', 'optic_marksman'] as const;
export type ChassisProfileId = (typeof CHASSIS_PROFILE_IDS)[number];

export const PROFILE_TIER_STAGES = ['early', 'mid', 'endgame'] as const;
export type ProfileTierStage = (typeof PROFILE_TIER_STAGES)[number];

export const CHASSIS_MID_STAGE_LEVEL = 6;
export const CHASSIS_ENDGAME_STAGE_LEVEL = 16;
export const CHASSIS_EARLY_MAX_DIVERGENCE_PCT = 5;

export type ChassisMidPerkId = 'impact_momentum' | 'conductive_relay' | 'telemetry_lock';
export type ChassisEndgameKeystoneId = 'seismic_overdrive' | 'harmonic_overload' | 'zero_latency_execution';

export interface ChassisEarlyBonusDef {
  readonly label: string;
  readonly description: string;
  readonly stats: Readonly<Stats>;
}

export interface ChassisMidPerkDef {
  readonly id: ChassisMidPerkId;
  readonly name: string;
  readonly unlockLevel: typeof CHASSIS_MID_STAGE_LEVEL;
  readonly description: string;
  readonly stats: Readonly<Stats>;
  readonly mechanics: Readonly<Record<string, number | boolean>>;
}

export interface ChassisEndgameKeystoneDef {
  readonly id: ChassisEndgameKeystoneId;
  readonly name: string;
  readonly unlockLevel: typeof CHASSIS_ENDGAME_STAGE_LEVEL;
  readonly description: string;
  readonly stats: Readonly<Stats>;
  readonly mechanics: Readonly<Record<string, number | boolean>>;
}

export interface ChassisProfileDef {
  readonly id: ChassisProfileId;
  readonly name: string;
  readonly tagline: string;
  readonly accentHex: string;
  readonly earlyBonus: ChassisEarlyBonusDef;
  readonly midPerk: ChassisMidPerkDef;
  readonly endgameKeystone: ChassisEndgameKeystoneDef;
}

export const CHASSIS_PROFILES: Readonly<Record<ChassisProfileId, ChassisProfileDef>> = Object.freeze({
  vanguard_breacher: Object.freeze({
    id: 'vanguard_breacher',
    name: 'Vanguard Breacher',
    tagline: 'Heavy servo calibration for frontline stagger pressure and shockwave breaches.',
    accentHex: '#e68a3e',
    earlyBonus: Object.freeze({
      label: 'Servo Preload',
      description: 'Subtle hydraulic preload grants +4% stagger build-up.',
      stats: Object.freeze({ staggerPct: 4 }),
    }),
    midPerk: Object.freeze({
      id: 'impact_momentum',
      name: 'Impact Momentum',
      unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      description:
        'Sequential strikes ramp kinetic momentum (+14% stagger, +10% damage, +6% move speed) and amplify close-range impact.',
      stats: Object.freeze({ staggerPct: 14, damagePct: 10, moveSpeedPct: 6 }),
      mechanics: Object.freeze({
        staggerMomentumStackPct: 6,
        maxMomentumStacks: 3,
        closeRangeImpactBonusPct: 12,
      }),
    }),
    endgameKeystone: Object.freeze({
      id: 'seismic_overdrive',
      name: 'Seismic Overdrive',
      unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      description:
        'Staggering foes triggers a 4.5m seismic shockwave and exposes targets to +25% follow-up impact damage.',
      stats: Object.freeze({ staggerPct: 24, damagePct: 22, armor: 18, dodgeDistancePct: 12 }),
      mechanics: Object.freeze({
        seismicShockwaveOnStagger: true,
        shockwaveRadiusMeters: 4.5,
        shockwaveDamageMult: 1.45,
        staggerVulnerabilityPct: 25,
      }),
    }),
  }),
  arc_technician: Object.freeze({
    id: 'arc_technician',
    name: 'Arc Technician',
    tagline: 'Capacitor relay routing for rapid dodge cycles, paint spread, and chained overload.',
    accentHex: '#3ecbe6',
    earlyBonus: Object.freeze({
      label: 'Capacitor Trim',
      description: 'Minor capacitor trim grants +4% dodge cooldown recovery.',
      stats: Object.freeze({ cooldownPct: 4 }),
    }),
    midPerk: Object.freeze({
      id: 'conductive_relay',
      name: 'Conductive Relay',
      unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      description:
        'Arc discharges jump across nearby targets (+12% cooldown recovery, +10% attack speed, +14% splatter spread).',
      stats: Object.freeze({ cooldownPct: 12, attackSpeedPct: 10, splatterPct: 14 }),
      mechanics: Object.freeze({
        arcChainTargets: 2,
        arcChainDamagePct: 35,
        energyRefundOnAilment: 8,
      }),
    }),
    endgameKeystone: Object.freeze({
      id: 'harmonic_overload',
      name: 'Harmonic Overload',
      unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      description:
        'Full capacitor stacks detonate in harmonic bursts, adding +2 arc chain targets and +35% ailment potency.',
      stats: Object.freeze({ cooldownPct: 20, attackSpeedPct: 18, splatterPct: 24, leechPct: 6 }),
      mechanics: Object.freeze({
        harmonicDetonationOnFullStacks: true,
        extraArcChainTargets: 2,
        overloadAilmentPotencyPct: 35,
      }),
    }),
  }),
  optic_marksman: Object.freeze({
    id: 'optic_marksman',
    name: 'Optic Marksman',
    tagline: 'Precision sensor alignment for long-range telemetry, critical spikes, and rapid execution.',
    accentHex: '#93e65c',
    earlyBonus: Object.freeze({
      label: 'Reticle Micro-Zero',
      description: 'Factory optic zeroing grants +4% critical hit chance.',
      stats: Object.freeze({ critPct: 4 }),
    }),
    midPerk: Object.freeze({
      id: 'telemetry_lock',
      name: 'Telemetry Lock',
      unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      description:
        'Locked targets suffer elevated critical damage (+10% crit chance, +20% crit damage, +15% still crit, +3m reveal).',
      stats: Object.freeze({ critPct: 10, critDamagePct: 20, stillCritPct: 15, detection: 3 }),
      mechanics: Object.freeze({
        targetLockBonusCritPct: 12,
        revealRadiusBonusMeters: 3,
      }),
    }),
    endgameKeystone: Object.freeze({
      id: 'zero_latency_execution',
      name: 'Zero-Latency Execution',
      unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      description:
        'Critical eliminations reset dodge cooldown and execute low-retention targets below 20% health.',
      stats: Object.freeze({ critPct: 16, critDamagePct: 40, stillCritPct: 30, moveSpeedPct: 10 }),
      mechanics: Object.freeze({
        executeThresholdPct: 20,
        critKillCooldownReset: true,
        zeroLatencyWeakpointMult: 1.5,
      }),
    }),
  }),
});

export interface ChassisProfileModifiers {
  readonly profileId: ChassisProfileId;
  readonly characterLevel: number;
  readonly stage: ProfileTierStage;
  readonly earlyBonusActive: boolean;
  readonly midPerkUnlocked: boolean;
  readonly endgameKeystoneUnlocked: boolean;
  readonly activeMidPerkId: ChassisMidPerkId | null;
  readonly activeMidPerkName: string | null;
  readonly activeEndgameKeystoneId: ChassisEndgameKeystoneId | null;
  readonly activeEndgameKeystoneName: string | null;
  readonly stats: Readonly<Stats>;
  readonly mechanics: Readonly<Record<string, number | boolean>>;
}

export interface ReconfigureCost {
  readonly scrip: number;
  readonly tape: number;
  readonly free: boolean;
}

export interface ChassisProfileState {
  readonly activeProfileId: ChassisProfileId;
  readonly reconfigureCount: number;
}

export interface ReconfigureChassisContext {
  readonly inHub: boolean;
  readonly characterLevel: number;
  readonly currencies: Pick<Currencies, 'scrip' | 'tape'> & Partial<Pick<Currencies, 'redactions'>>;
}

export type ReconfigureRejectionReason = 'outside_hub' | 'already_active' | 'insufficient_funds';

export interface ReconfigureChassisResult {
  readonly ok: boolean;
  readonly reason: ReconfigureRejectionReason | null;
  readonly previousProfileId: ChassisProfileId;
  readonly state: ChassisProfileState;
  readonly currencies: Currencies;
  readonly cost: ReconfigureCost;
}

export const ChassisProfileIdSchema: z.ZodType<ChassisProfileId> = z.enum(CHASSIS_PROFILE_IDS);

export const ChassisProfileStateSchema: z.ZodType<ChassisProfileState> = z.object({
  activeProfileId: ChassisProfileIdSchema,
  reconfigureCount: z.number().int().min(0),
});

export function normalizeCharacterLevel(characterLevel: number): number {
  if (!Number.isFinite(characterLevel) || characterLevel < 1) return 1;
  return Math.floor(characterLevel);
}

export function resolveProfileStage(characterLevel: number): ProfileTierStage {
  const level = normalizeCharacterLevel(characterLevel);
  if (level >= CHASSIS_ENDGAME_STAGE_LEVEL) return 'endgame';
  if (level >= CHASSIS_MID_STAGE_LEVEL) return 'mid';
  return 'early';
}

export function createChassisProfileState(
  initialProfileId: ChassisProfileId = 'vanguard_breacher',
): ChassisProfileState {
  return {
    activeProfileId: initialProfileId,
    reconfigureCount: 0,
  };
}

function accumulateStats(target: Stats, source: Readonly<Stats>): void {
  for (const key of STAT_KEYS) {
    const val = source[key];
    if (val !== undefined && Number.isFinite(val)) {
      target[key] = (target[key] ?? 0) + val;
    }
  }
}

export function computeChassisProfileModifiers(
  profileId: ChassisProfileId,
  characterLevel: number,
): ChassisProfileModifiers {
  const def = CHASSIS_PROFILES[profileId];
  const level = normalizeCharacterLevel(characterLevel);
  const stage = resolveProfileStage(level);
  const midPerkUnlocked = stage === 'mid' || stage === 'endgame';
  const endgameKeystoneUnlocked = stage === 'endgame';

  const stats: Stats = {};
  accumulateStats(stats, def.earlyBonus.stats);

  const mechanics: Record<string, number | boolean> = {};

  if (midPerkUnlocked) {
    accumulateStats(stats, def.midPerk.stats);
    Object.assign(mechanics, def.midPerk.mechanics);
  }

  if (endgameKeystoneUnlocked) {
    accumulateStats(stats, def.endgameKeystone.stats);
    Object.assign(mechanics, def.endgameKeystone.mechanics);
  }

  return {
    profileId,
    characterLevel: level,
    stage,
    earlyBonusActive: true,
    midPerkUnlocked,
    endgameKeystoneUnlocked,
    activeMidPerkId: midPerkUnlocked ? def.midPerk.id : null,
    activeMidPerkName: midPerkUnlocked ? def.midPerk.name : null,
    activeEndgameKeystoneId: endgameKeystoneUnlocked ? def.endgameKeystone.id : null,
    activeEndgameKeystoneName: endgameKeystoneUnlocked ? def.endgameKeystone.name : null,
    stats,
    mechanics,
  };
}

/**
 * Enforces the zero profile-specific items invariant: every weapon, armor piece,
 * and rig module can be equipped under any Chassis Profile.
 */
export function canEquipItemForProfile(_profileId: ChassisProfileId, _itemKind: string): true {
  return true;
}

export function computeReconfigureCost(characterLevel: number): ReconfigureCost {
  const level = normalizeCharacterLevel(characterLevel);
  if (resolveProfileStage(level) === 'early') {
    return { scrip: 0, tape: 0, free: true };
  }
  const levelsAboveEarly = level - (CHASSIS_MID_STAGE_LEVEL - 1);
  const scrip = 50 + levelsAboveEarly * 20;
  const tape = 1 + Math.floor((level - CHASSIS_MID_STAGE_LEVEL) / 4);
  return { scrip, tape, free: false };
}

function normalizeCurrencies(
  currencies: Pick<Currencies, 'scrip' | 'tape'> & Partial<Pick<Currencies, 'redactions'>>,
): Currencies {
  return {
    scrip: Math.max(0, Math.floor(currencies.scrip)),
    tape: Math.max(0, Math.floor(currencies.tape)),
    redactions: Math.max(0, Math.floor(currencies.redactions ?? 0)),
  };
}

export function reconfigureChassisProfile(
  state: ChassisProfileState,
  nextProfileId: ChassisProfileId,
  context: ReconfigureChassisContext,
): ReconfigureChassisResult {
  const cost = computeReconfigureCost(context.characterLevel);
  const currentCurrencies = normalizeCurrencies(context.currencies);

  if (!context.inHub) {
    return {
      ok: false,
      reason: 'outside_hub',
      previousProfileId: state.activeProfileId,
      state,
      currencies: currentCurrencies,
      cost,
    };
  }

  if (state.activeProfileId === nextProfileId) {
    return {
      ok: false,
      reason: 'already_active',
      previousProfileId: state.activeProfileId,
      state,
      currencies: currentCurrencies,
      cost,
    };
  }

  if (currentCurrencies.scrip < cost.scrip || currentCurrencies.tape < cost.tape) {
    return {
      ok: false,
      reason: 'insufficient_funds',
      previousProfileId: state.activeProfileId,
      state,
      currencies: currentCurrencies,
      cost,
    };
  }

  const remainingCurrencies: Currencies = {
    scrip: currentCurrencies.scrip - cost.scrip,
    tape: currentCurrencies.tape - cost.tape,
    redactions: currentCurrencies.redactions,
  };

  return {
    ok: true,
    reason: null,
    previousProfileId: state.activeProfileId,
    state: {
      activeProfileId: nextProfileId,
      reconfigureCount: state.reconfigureCount + 1,
    },
    currencies: remainingCurrencies,
    cost,
  };
}
