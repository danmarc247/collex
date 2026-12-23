/**
 * Pure simulation Reconfigurable Chassis Profiles (`src/sim/systems/chassisProfiles.ts`).
 *
 * Pure TypeScript: zero renderer imports, zero DOM, zero wall-clock timers, zero ambient RNG.
 * K-04 switches between three reconfigurable chassis profiles at any Outpost Hub without
 * item restrictions or forced unequipping:
 *  - Early game (Lv 1-5): minimal <= 5% stat nudges, free reconfiguration in any Hub.
 *  - Mid game (Lv 6-15): unlocks signature mid-tier perk; free respec through Lv 10, modest Scrip fee at Lv 11+.
 *  - Endgame (Lv 16+): unlocks build-defining keystone + scaled Scrip reconfiguration fee.
 */

import { z } from 'zod';
import { type Currencies, STAT_KEYS, type Stats } from '../items';
import type { Sim } from '../sim';
import { Run } from '../traits';
import type { SimInternal } from './internal';

export const CHASSIS_PROFILE_IDS = ['vanguard_breacher', 'arc_technician', 'optic_marksman'] as const;
export type ChassisProfileId = (typeof CHASSIS_PROFILE_IDS)[number];
export const DEFAULT_CHASSIS_PROFILE_ID: ChassisProfileId = 'vanguard_breacher';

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

/**
 * Locked Chassis Profile respec fee in Scrap:
 * - Free (`0`) for unit levels `1..10`
 * - Modest scaling Scrap fee (`Math.round(40 + (unitLevel - 10) * 15)`) for `unitLevel > 10`
 */
export function getChassisRespecCost(unitLevel: number): number {
  const level = normalizeCharacterLevel(unitLevel);
  if (level <= 10) return 0;
  return Math.round(40 + (level - 10) * 15);
}

export function computeReconfigureCost(characterLevel: number): ReconfigureCost {
  const scrip = getChassisRespecCost(characterLevel);
  return { scrip, tape: 0, free: scrip === 0 };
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

interface LiveChassisProfileState {
  activeProfileId: ChassisProfileId;
  modifiers?: ChassisProfileModifiers;
  appliedStats: Readonly<Stats>;
  appliedStatsRef: Stats | null;
}

const worldChassisProfiles = new WeakMap<object, LiveChassisProfileState>();

function ensureLiveChassisState(world: object): LiveChassisProfileState {
  let state = worldChassisProfiles.get(world);
  if (!state) {
    state = {
      activeProfileId: DEFAULT_CHASSIS_PROFILE_ID,
      appliedStats: {},
      appliedStatsRef: null,
    };
    worldChassisProfiles.set(world, state);
  }
  return state;
}

/** Returns the active Chassis Profile id for a simulation world (default `'vanguard_breacher'`). */
export function getActiveChassisProfile(sim: Sim): ChassisProfileId {
  return worldChassisProfiles.get(sim.world)?.activeProfileId ?? DEFAULT_CHASSIS_PROFILE_ID;
}

/** Returns the active Chassis Profile modifiers derived at the simulation's current character level. */
export function getActiveChassisProfileModifiers(sim: Sim): ChassisProfileModifiers {
  // A single attack can change level between kills. Check the live level on every hit.
  const state = ensureLiveChassisState(sim.world);
  const level = normalizeCharacterLevel(sim.world.get(Run)?.level ?? 1);
  const cached = state.modifiers;
  if (cached?.profileId === state.activeProfileId && cached.characterLevel === level) return cached;
  const mods = computeChassisProfileModifiers(state.activeProfileId, level);
  Object.freeze(mods.stats);
  Object.freeze(mods.mechanics);
  state.modifiers = Object.freeze(mods);
  return mods;
}

/**
 * Re-applies the active Chassis Profile's stat modifiers onto `sim.p.stats` for the current
 * character level, removing any previously applied profile delta on the same stats sheet.
 */
export function syncChassisProfileStats(sim: Sim): ChassisProfileModifiers {
  const state = ensureLiveChassisState(sim.world);
  const mods = getActiveChassisProfileModifiers(sim);
  const scratch = (sim as Partial<SimInternal>).p;
  if (scratch?.stats) {
    if (state.appliedStatsRef === scratch.stats) {
      for (const key of STAT_KEYS) {
        const prev = state.appliedStats[key];
        if (prev !== undefined && prev !== 0) {
          const restored = (scratch.stats[key] ?? 0) - prev;
          if (restored === 0) {
            delete scratch.stats[key];
          } else {
            scratch.stats[key] = restored;
          }
        }
      }
    }
    for (const key of STAT_KEYS) {
      const val = mods.stats[key];
      if (val !== undefined && val !== 0) {
        scratch.stats[key] = (scratch.stats[key] ?? 0) + val;
      }
    }
    state.appliedStats = mods.stats;
    state.appliedStatsRef = scratch.stats;
  }
  return mods;
}

/**
 * Sets the active Chassis Profile for a simulation world and immediately updates live derived
 * player stats for the world's current character level.
 */
export function setActiveChassisProfile(sim: Sim, profileId: ChassisProfileId): ChassisProfileModifiers {
  if (!Object.hasOwn(CHASSIS_PROFILES, profileId)) {
    throw new RangeError(`Unknown Chassis Profile: ${String(profileId)}`);
  }
  const state = ensureLiveChassisState(sim.world);
  state.activeProfileId = profileId;
  return syncChassisProfileStats(sim);
}
