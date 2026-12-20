/**
 * Pure simulation system for Endless Stacks progression, deterministic depth scaling,
 * seeded sector mutators, friction-gated Tier 6 Unredacted Paradox drop curves, and
 * Zod-validated persistence telemetry (`src/sim/systems/endlessStacks.ts`).
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero ambient randomness.
 */

import { z } from 'zod';
import { geometric, linear, rounded, softCapped } from '../curves';
import {
  TIER_BASE_WEIGHT,
  TIER_BOSS_MULT,
  TIER_ELITE_MULT,
  TIER1_LEVEL_DECAY,
  TIER1_LEVEL_FLOOR,
  TIER6_PER_FRICTION,
  TIERS,
} from '../items/tuning';
import type { Tier } from '../items/types';
import { createRng, deriveSeed, type Rng } from '../rng';
import { ENEMY } from '../tuning';

/* ---------- Core Constants ---------- */

export const ENDLESS_MIN_DEPTH = 1;
export const ENDLESS_MAX_DEPTH = 10_000;
export const ENDLESS_T6_MIN_DEPTH = 5;
export const ENDLESS_T6_HIGH_DEPTH = 10;
export const ENDLESS_MAX_FRICTION = 100;
export const ENDLESS_STEP_HZ = 60;

export const ENDLESS_SCALING_TUNING = {
  hpGrowth: 1.15,
  damageGrowth: 1.08,
  hazardGrowth: 1.07,
  eliteChanceBase: 0.08,
  eliteChancePerDepth: 0.025,
  eliteChanceCap: 0.65,
  scripGrowthPerDepth: 0.18,
  xpGrowthPerDepth: 0.15,
  dropRatePerDepth: 0.1,
  dropRateKnee: 1.8,
  dropRateCap: 3.0,
  baseScripPayout: 90,
  baseTapePayout: 1,
  t6DepthBonusPerDepth: 0.2,
  t6HighDepthSurgeMult: 1.5,
} as const;

/* ---------- Deterministic Fixed-Point Helper ---------- */

function roundFixed(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0;
  const scale = 10 ** decimals;
  const out = Math.round((value + Number.EPSILON) * scale) / scale;
  return Object.is(out, -0) ? 0 : out;
}

/* ---------- Normalization Helpers ---------- */

/** Normalizes any depth input into a deterministic integer `>= 1`. */
export function normalizeEndlessDepth(depth: number): number {
  if (!Number.isFinite(depth)) {
    return depth === Number.POSITIVE_INFINITY ? ENDLESS_MAX_DEPTH : ENDLESS_MIN_DEPTH;
  }
  const floored = Math.floor(depth);
  if (floored < ENDLESS_MIN_DEPTH) return ENDLESS_MIN_DEPTH;
  if (floored > ENDLESS_MAX_DEPTH) return ENDLESS_MAX_DEPTH;
  return floored;
}

/** Clamps friction into `[0, ENDLESS_MAX_FRICTION]`. */
export function clampEndlessFriction(friction: number): number {
  if (!Number.isFinite(friction) || friction <= 0) return 0;
  if (friction >= ENDLESS_MAX_FRICTION) return ENDLESS_MAX_FRICTION;
  return friction;
}

/* ---------- Sector Mutators ---------- */

export const ENDLESS_MUTATOR_IDS = [
  'high_voltage_wet',
  'thermal_overpressure',
  'double_elite_packs',
  'redacted_fog',
] as const;

export type EndlessMutatorId = (typeof ENDLESS_MUTATOR_IDS)[number];
export type EndlessMutatorCategory = 'hazard' | 'encounter' | 'visibility';

export interface EndlessMutatorModifiers {
  readonly enemyHpMult: number;
  readonly enemyDamageMult: number;
  readonly hazardDamageMult: number;
  readonly shockBuildupMult: number;
  readonly conductiveFluidShockBonus: number;
  readonly burnBuildupMult: number;
  readonly elitePackMult: number;
  readonly visibilityMult: number;
  readonly scripRewardMult: number;
  readonly xpRewardMult: number;
  readonly dropRateMult: number;
  readonly paradoxWeightMult: number;
}

export interface EndlessMutatorDef {
  readonly id: EndlessMutatorId;
  readonly name: string;
  readonly category: EndlessMutatorCategory;
  readonly description: string;
  readonly modifiers: EndlessMutatorModifiers;
}

export const ENDLESS_MUTATOR_CATALOG: Readonly<Record<EndlessMutatorId, EndlessMutatorDef>> = Object.freeze({
  high_voltage_wet: {
    id: 'high_voltage_wet',
    name: 'High-Voltage Wet',
    category: 'hazard',
    description: 'Conductive floor runoff amplifies electrical arcs and accelerates shock buildup.',
    modifiers: {
      enemyHpMult: 1.0,
      enemyDamageMult: 1.08,
      hazardDamageMult: 1.2,
      shockBuildupMult: 1.5,
      conductiveFluidShockBonus: 1.25,
      burnBuildupMult: 1.0,
      elitePackMult: 1.0,
      visibilityMult: 1.0,
      scripRewardMult: 1.15,
      xpRewardMult: 1.1,
      dropRateMult: 1.1,
      paradoxWeightMult: 1.15,
    },
  },
  thermal_overpressure: {
    id: 'thermal_overpressure',
    name: 'Thermal Overpressure',
    category: 'hazard',
    description: 'Superheated pressure vents intensify burn buildup and explosive hazard damage.',
    modifiers: {
      enemyHpMult: 1.05,
      enemyDamageMult: 1.12,
      hazardDamageMult: 1.35,
      shockBuildupMult: 1.0,
      conductiveFluidShockBonus: 1.0,
      burnBuildupMult: 1.5,
      elitePackMult: 1.0,
      visibilityMult: 1.0,
      scripRewardMult: 1.15,
      xpRewardMult: 1.12,
      dropRateMult: 1.1,
      paradoxWeightMult: 1.15,
    },
  },
  double_elite_packs: {
    id: 'double_elite_packs',
    name: 'Double Elite Packs',
    category: 'encounter',
    description: 'Doubles elite pack density and promotes additional hardened pack leaders.',
    modifiers: {
      enemyHpMult: 1.12,
      enemyDamageMult: 1.1,
      hazardDamageMult: 1.0,
      shockBuildupMult: 1.0,
      conductiveFluidShockBonus: 1.0,
      burnBuildupMult: 1.0,
      elitePackMult: 2.0,
      visibilityMult: 1.0,
      scripRewardMult: 1.25,
      xpRewardMult: 1.25,
      dropRateMult: 1.3,
      paradoxWeightMult: 1.35,
    },
  },
  redacted_fog: {
    id: 'redacted_fog',
    name: 'Redacted Fog',
    category: 'visibility',
    description: 'Dense redaction haze narrows sightlines while heightening anomaly drop pressure.',
    modifiers: {
      enemyHpMult: 1.0,
      enemyDamageMult: 1.1,
      hazardDamageMult: 1.1,
      shockBuildupMult: 1.0,
      conductiveFluidShockBonus: 1.0,
      burnBuildupMult: 1.0,
      elitePackMult: 1.2,
      visibilityMult: 0.6,
      scripRewardMult: 1.2,
      xpRewardMult: 1.15,
      dropRateMult: 1.15,
      paradoxWeightMult: 1.25,
    },
  },
});

export const ENDLESS_MUTATOR_LIST: readonly EndlessMutatorDef[] = ENDLESS_MUTATOR_IDS.map(
  (id) => ENDLESS_MUTATOR_CATALOG[id],
);

/** Number of active sector mutators rolled for a given Endless Stacks depth. */
export function mutatorCountForDepth(depth: number): number {
  const d = normalizeEndlessDepth(depth);
  if (d <= 2) return 1;
  if (d <= 5) return 2;
  if (d <= 9) return 3;
  return ENDLESS_MUTATOR_IDS.length;
}

/**
 * Deterministically rolls active sector mutators for `(seed, depth)` without duplicates.
 */
export function rollEndlessMutators(
  seed: number,
  depth: number,
  countOverride?: number,
): readonly EndlessMutatorDef[] {
  const d = normalizeEndlessDepth(depth);
  const requested =
    countOverride !== undefined && Number.isFinite(countOverride)
      ? Math.max(0, Math.min(ENDLESS_MUTATOR_IDS.length, Math.floor(countOverride)))
      : mutatorCountForDepth(d);
  if (requested === 0) return [];

  const subSeed = deriveSeed(seed | 0, `endless-stacks:mutators:${d}`);
  const rng = createRng(subSeed);
  const pool = [...ENDLESS_MUTATOR_IDS];
  rng.shuffle(pool);
  return pool.slice(0, requested).map((id) => ENDLESS_MUTATOR_CATALOG[id]);
}

/** Combines multiplicative modifiers from a list of active mutators. */
export function aggregateMutatorModifiers(mutators: readonly EndlessMutatorDef[]): EndlessMutatorModifiers {
  let enemyHpMult = 1;
  let enemyDamageMult = 1;
  let hazardDamageMult = 1;
  let shockBuildupMult = 1;
  let conductiveFluidShockBonus = 1;
  let burnBuildupMult = 1;
  let elitePackMult = 1;
  let visibilityMult = 1;
  let scripRewardMult = 1;
  let xpRewardMult = 1;
  let dropRateMult = 1;
  let paradoxWeightMult = 1;

  for (const mutator of mutators) {
    const m = mutator.modifiers;
    enemyHpMult *= m.enemyHpMult;
    enemyDamageMult *= m.enemyDamageMult;
    hazardDamageMult *= m.hazardDamageMult;
    shockBuildupMult *= m.shockBuildupMult;
    conductiveFluidShockBonus *= m.conductiveFluidShockBonus;
    burnBuildupMult *= m.burnBuildupMult;
    elitePackMult *= m.elitePackMult;
    visibilityMult *= m.visibilityMult;
    scripRewardMult *= m.scripRewardMult;
    xpRewardMult *= m.xpRewardMult;
    dropRateMult *= m.dropRateMult;
    paradoxWeightMult *= m.paradoxWeightMult;
  }

  return {
    enemyHpMult: roundFixed(enemyHpMult),
    enemyDamageMult: roundFixed(enemyDamageMult),
    hazardDamageMult: roundFixed(hazardDamageMult),
    shockBuildupMult: roundFixed(shockBuildupMult),
    conductiveFluidShockBonus: roundFixed(conductiveFluidShockBonus),
    burnBuildupMult: roundFixed(burnBuildupMult),
    elitePackMult: roundFixed(elitePackMult),
    visibilityMult: roundFixed(visibilityMult),
    scripRewardMult: roundFixed(scripRewardMult),
    xpRewardMult: roundFixed(xpRewardMult),
    dropRateMult: roundFixed(dropRateMult),
    paradoxWeightMult: roundFixed(paradoxWeightMult),
  };
}

/**
 * Computes effective electrical shock buildup under active sector mutators.
 * Applies `conductiveFluidShockBonus` when standing in conductive fluid.
 */
export function computeElectricalBuildup(
  baseBuildup: number,
  mutators: readonly EndlessMutatorDef[],
  inConductiveFluid = false,
): number {
  if (!Number.isFinite(baseBuildup) || baseBuildup <= 0) return 0;
  const agg = aggregateMutatorModifiers(mutators);
  const fluidFactor = inConductiveFluid ? agg.conductiveFluidShockBonus : 1;
  return roundFixed(baseBuildup * agg.shockBuildupMult * fluidFactor);
}

/** Computes effective thermal burn buildup under active sector mutators. */
export function computeThermalBurnBuildup(
  baseBuildup: number,
  mutators: readonly EndlessMutatorDef[],
  inThermalHazard = false,
): number {
  if (!Number.isFinite(baseBuildup) || baseBuildup <= 0) return 0;
  const agg = aggregateMutatorModifiers(mutators);
  const hazardFactor = inThermalHazard ? agg.hazardDamageMult : 1;
  return roundFixed(baseBuildup * agg.burnBuildupMult * hazardFactor);
}

/** Computes effective player/enemy sightline radius under active sector mutators. */
export function computeVisibilityRadius(baseRadius: number, mutators: readonly EndlessMutatorDef[]): number {
  if (!Number.isFinite(baseRadius) || baseRadius <= 0) return 0;
  const agg = aggregateMutatorModifiers(mutators);
  return roundFixed(baseRadius * agg.visibilityMult);
}

/** Computes effective elite pack count under active sector mutators. */
export function computeElitePackCount(
  baseEliteCount: number,
  mutators: readonly EndlessMutatorDef[],
): number {
  if (!Number.isFinite(baseEliteCount) || baseEliteCount <= 0) return 0;
  const agg = aggregateMutatorModifiers(mutators);
  return Math.max(0, rounded(baseEliteCount * agg.elitePackMult));
}

/* ---------- Deterministic Depth Scaling ---------- */

export interface EndlessDepthScaling {
  readonly depth: number;
  readonly enemyLevel: number;
  readonly enemyHpMult: number;
  readonly enemyDamageMult: number;
  readonly hazardDamageMult: number;
  readonly eliteSpawnChance: number;
  readonly scripRewardMult: number;
  readonly xpRewardMult: number;
  readonly dropRateMult: number;
}

/**
 * Pure depth scaling for Endless Stacks (`depth >= 1`).
 * Monotonically increases enemy lethality, resilience, and reward rates with depth.
 */
export function computeEndlessDepthScaling(depth: number): EndlessDepthScaling {
  const d = normalizeEndlessDepth(depth);
  const step = d - 1;
  const t = ENDLESS_SCALING_TUNING;

  const enemyLevel = Math.max(1, rounded(linear(ENEMY.levelStacksBase, ENEMY.levelStacksPerDepth, d)));
  const enemyHpMult = roundFixed(geometric(1, t.hpGrowth, step));
  const enemyDamageMult = roundFixed(geometric(1, t.damageGrowth, step));
  const hazardDamageMult = roundFixed(geometric(1, t.hazardGrowth, step));
  const eliteSpawnChance = roundFixed(
    Math.min(t.eliteChanceCap, linear(t.eliteChanceBase, t.eliteChancePerDepth, step)),
  );
  const scripRewardMult = roundFixed(linear(1, t.scripGrowthPerDepth, step));
  const xpRewardMult = roundFixed(linear(1, t.xpGrowthPerDepth, step));
  const dropRateMult = roundFixed(
    softCapped(linear(1, t.dropRatePerDepth, step), t.dropRateKnee, t.dropRateCap),
  );

  return {
    depth: d,
    enemyLevel,
    enemyHpMult,
    enemyDamageMult,
    hazardDamageMult,
    eliteSpawnChance,
    scripRewardMult,
    xpRewardMult,
    dropRateMult,
  };
}

/* ---------- Friction-Gated Tier 6 Paradox Drop Curves ---------- */

export interface EndlessDropCurveOptions {
  readonly elite?: boolean;
  readonly boss?: boolean;
  readonly mutators?: readonly EndlessMutatorDef[];
}

export interface EndlessDropCurve {
  readonly depth: number;
  readonly friction: number;
  readonly tier6Eligible: boolean;
  readonly weights: Readonly<Record<Tier, number>>;
  readonly probabilities: Readonly<Record<Tier, number>>;
  readonly paradoxChance: number;
}

export interface EndlessSectorRewardRoll {
  readonly depth: number;
  readonly friction: number;
  readonly tier6Eligible: boolean;
  readonly itemTier: Tier;
  readonly isParadoxDrop: boolean;
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
  readonly dropCurve: EndlessDropCurve;
}

/**
 * Friction-gated Tier 6 Unredacted Paradox drop eligibility:
 * requires `depth >= 5` and active `friction > 0`.
 */
export function isTier6ParadoxEligible(depth: number, friction: number): boolean {
  if (!Number.isFinite(depth) || Math.floor(depth) < ENDLESS_T6_MIN_DEPTH) return false;
  return clampEndlessFriction(friction) > 0;
}

/**
 * Computes Tier 1..6 drop weights and normalized probabilities for an Endless Stacks depth.
 * When `depth < 5` or `friction <= 0`, Tier 6 weight and probability are strictly `0`.
 */
export function computeEndlessDropCurve(
  depth: number,
  friction: number,
  options: EndlessDropCurveOptions = {},
): EndlessDropCurve {
  const d = normalizeEndlessDepth(depth);
  const f = clampEndlessFriction(friction);
  const tier6Eligible = isTier6ParadoxEligible(d, f);
  const scaling = computeEndlessDepthScaling(d);
  const mutatorAgg = options.mutators ? aggregateMutatorModifiers(options.mutators) : null;
  const paradoxMult = mutatorAgg ? mutatorAgg.paradoxWeightMult : 1;

  const weights: Record<Tier, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

  for (const tier of TIERS) {
    if (tier === 6) {
      if (!tier6Eligible) {
        weights[6] = 0;
        continue;
      }
      const depthStepsOverThreshold = d - ENDLESS_T6_MIN_DEPTH;
      const depthBoost = 1 + depthStepsOverThreshold * ENDLESS_SCALING_TUNING.t6DepthBonusPerDepth;
      const highDepthSurge = d >= ENDLESS_T6_HIGH_DEPTH ? ENDLESS_SCALING_TUNING.t6HighDepthSurgeMult : 1;
      let w = linear(0, TIER6_PER_FRICTION, f) * depthBoost * highDepthSurge * paradoxMult;
      if (options.elite) w *= TIER_ELITE_MULT[6];
      if (options.boss) w *= TIER_BOSS_MULT[6];
      weights[6] = roundFixed(Math.max(0, w), 6);
      continue;
    }

    let w = TIER_BASE_WEIGHT[tier];
    if (tier === 1) {
      w *= linear(1, -TIER1_LEVEL_DECAY, scaling.enemyLevel - 1, TIER1_LEVEL_FLOOR);
    } else if (tier === 2) {
      w *= linear(1, -0.015, d - 1, 0.35);
    } else if (tier === 3) {
      w *= linear(1, 0.08, d - 1);
    } else if (tier === 4) {
      w *= linear(1, 0.14, d - 1);
    } else if (tier === 5) {
      w *= linear(1, 0.2, d - 1);
    }

    if (options.elite) w *= TIER_ELITE_MULT[tier];
    if (options.boss) w *= TIER_BOSS_MULT[tier];
    weights[tier] = roundFixed(Math.max(0, w), 6);
  }

  let totalWeight = 0;
  for (const tier of TIERS) totalWeight += weights[tier];

  const probabilities: Record<Tier, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  if (totalWeight > 0) {
    for (const tier of TIERS) {
      probabilities[tier] = roundFixed(weights[tier] / totalWeight, 6);
    }
  } else {
    probabilities[1] = 1;
  }

  return {
    depth: d,
    friction: f,
    tier6Eligible,
    weights,
    probabilities,
    paradoxChance: probabilities[6],
  };
}

/** Deterministically rolls an item tier from an Endless Stacks drop curve. */
export function rollEndlessDropTier(
  rng: Rng,
  depth: number,
  friction: number,
  options: EndlessDropCurveOptions = {},
): Tier {
  const curve = computeEndlessDropCurve(depth, friction, options);
  const candidates = TIERS.filter((t) => curve.weights[t] > 0);
  if (candidates.length === 0) return 1;
  return rng.weighted(candidates, (t) => curve.weights[t]);
}

/**
 * Deterministically rolls sector-clear rewards (item tier + currencies) for `(seed, depth, friction)`.
 */
export function rollEndlessSectorRewards(
  seed: number,
  depth: number,
  friction: number,
  mutators?: readonly EndlessMutatorDef[],
  options: Omit<EndlessDropCurveOptions, 'mutators'> = {},
): EndlessSectorRewardRoll {
  const d = normalizeEndlessDepth(depth);
  const f = clampEndlessFriction(friction);
  const activeMutators = mutators ?? rollEndlessMutators(seed, d);
  const scaling = computeEndlessDepthScaling(d);
  const agg = aggregateMutatorModifiers(activeMutators);
  const dropCurve = computeEndlessDropCurve(d, f, { ...options, mutators: activeMutators });

  const subSeed = deriveSeed(seed | 0, `endless-stacks:rewards:${d}:${rounded(f)}`);
  const rng = createRng(subSeed);
  const itemTier = rollEndlessDropTier(rng, d, f, { ...options, mutators: activeMutators });

  const scrip = Math.max(
    1,
    rounded(ENDLESS_SCALING_TUNING.baseScripPayout * scaling.scripRewardMult * agg.scripRewardMult),
  );
  const tape = Math.max(
    1,
    rounded(ENDLESS_SCALING_TUNING.baseTapePayout * scaling.dropRateMult * agg.dropRateMult),
  );
  const redactions = dropCurve.tier6Eligible ? Math.max(1, Math.floor(d / ENDLESS_T6_MIN_DEPTH)) : 0;

  return {
    depth: d,
    friction: f,
    tier6Eligible: dropCurve.tier6Eligible,
    itemTier,
    isParadoxDrop: itemTier === 6,
    scrip,
    tape,
    redactions,
    dropCurve,
  };
}

/* ---------- Combined Floor Profile ---------- */

export interface EndlessCombinedModifiers {
  readonly enemyHpMult: number;
  readonly enemyDamageMult: number;
  readonly hazardDamageMult: number;
  readonly shockBuildupMult: number;
  readonly conductiveFluidShockBonus: number;
  readonly burnBuildupMult: number;
  readonly elitePackMult: number;
  readonly eliteSpawnChance: number;
  readonly visibilityMult: number;
  readonly scripRewardMult: number;
  readonly xpRewardMult: number;
  readonly dropRateMult: number;
  readonly paradoxWeightMult: number;
  readonly tier6Eligible: boolean;
}

export interface EndlessFloorProfile {
  readonly seed: number;
  readonly depth: number;
  readonly friction: number;
  readonly mutators: readonly EndlessMutatorDef[];
  readonly mutatorIds: readonly EndlessMutatorId[];
  readonly scaling: EndlessDepthScaling;
  readonly mutatorModifiers: EndlessMutatorModifiers;
  readonly combined: EndlessCombinedModifiers;
  readonly dropCurve: EndlessDropCurve;
}

/** Builds the complete deterministic simulation modifier profile for an Endless Stacks floor. */
export function buildEndlessFloorProfile(seed: number, depth: number, friction = 0): EndlessFloorProfile {
  const d = normalizeEndlessDepth(depth);
  const f = clampEndlessFriction(friction);
  const mutators = rollEndlessMutators(seed, d);
  const scaling = computeEndlessDepthScaling(d);
  const mutatorModifiers = aggregateMutatorModifiers(mutators);
  const dropCurve = computeEndlessDropCurve(d, f, { mutators });

  const combined: EndlessCombinedModifiers = {
    enemyHpMult: roundFixed(scaling.enemyHpMult * mutatorModifiers.enemyHpMult),
    enemyDamageMult: roundFixed(scaling.enemyDamageMult * mutatorModifiers.enemyDamageMult),
    hazardDamageMult: roundFixed(scaling.hazardDamageMult * mutatorModifiers.hazardDamageMult),
    shockBuildupMult: mutatorModifiers.shockBuildupMult,
    conductiveFluidShockBonus: mutatorModifiers.conductiveFluidShockBonus,
    burnBuildupMult: mutatorModifiers.burnBuildupMult,
    elitePackMult: mutatorModifiers.elitePackMult,
    eliteSpawnChance: roundFixed(Math.min(1, scaling.eliteSpawnChance * mutatorModifiers.elitePackMult)),
    visibilityMult: mutatorModifiers.visibilityMult,
    scripRewardMult: roundFixed(scaling.scripRewardMult * mutatorModifiers.scripRewardMult),
    xpRewardMult: roundFixed(scaling.xpRewardMult * mutatorModifiers.xpRewardMult),
    dropRateMult: roundFixed(scaling.dropRateMult * mutatorModifiers.dropRateMult),
    paradoxWeightMult: mutatorModifiers.paradoxWeightMult,
    tier6Eligible: dropCurve.tier6Eligible,
  };

  return {
    seed: seed | 0,
    depth: d,
    friction: f,
    mutators,
    mutatorIds: mutators.map((m) => m.id),
    scaling,
    mutatorModifiers,
    combined,
    dropCurve,
  };
}

/* ---------- Zod Persistence Schema & Telemetry State ---------- */

export const EndlessMutatorIdSchema: z.ZodType<EndlessMutatorId> = z.enum(ENDLESS_MUTATOR_IDS);
export const EndlessStacksDepthKeySchema = z.string().regex(/^[1-9]\d*$/);

export const EndlessStacksSchema = z.object({
  highestDepth: z.number().int().min(0),
  bestClearTicksByDepth: z.record(EndlessStacksDepthKeySchema, z.number().int().positive()),
  totalClears: z.number().int().min(0),
});

export type EndlessStacksState = z.infer<typeof EndlessStacksSchema>;

export interface RecordDepthReachedOutcome {
  readonly state: EndlessStacksState;
  readonly updated: boolean;
  readonly highestDepth: number;
}

export interface RecordClearOutcome {
  readonly state: EndlessStacksState;
  readonly depth: number;
  readonly clearTicks: number;
  readonly newBestDepth: boolean;
  readonly newBestTime: boolean;
  readonly bestClearTicks: number;
}

/** Creates a fresh persisted Endless Stacks telemetry state. */
export function createEndlessStacksState(initial: Partial<EndlessStacksState> = {}): EndlessStacksState {
  const bestClearTicksByDepth: Record<string, number> = {};
  if (initial.bestClearTicksByDepth) {
    for (const [k, v] of Object.entries(initial.bestClearTicksByDepth)) {
      if (/^[1-9]\d*$/.test(k) && Number.isInteger(v) && v > 0) {
        bestClearTicksByDepth[k] = v;
      }
    }
  }
  const highestDepth =
    typeof initial.highestDepth === 'number' &&
    Number.isInteger(initial.highestDepth) &&
    initial.highestDepth >= 0
      ? initial.highestDepth
      : 0;
  const totalClears =
    typeof initial.totalClears === 'number' &&
    Number.isInteger(initial.totalClears) &&
    initial.totalClears >= 0
      ? initial.totalClears
      : 0;

  return EndlessStacksSchema.parse({
    highestDepth,
    bestClearTicksByDepth,
    totalClears,
  });
}

export function parseEndlessStacksState(raw: unknown): EndlessStacksState | null {
  const parsed = EndlessStacksSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function serializeEndlessStacksState(state: EndlessStacksState): EndlessStacksState {
  return EndlessStacksSchema.parse(structuredClone(state));
}

/** Migrates missing or legacy save payloads (including legacy `bestDepth`) into a valid state. */
export function migrateEndlessStacksState(raw: unknown): EndlessStacksState {
  const parsed = parseEndlessStacksState(raw);
  if (parsed) return parsed;
  if (!raw || typeof raw !== 'object') return createEndlessStacksState();

  const record = raw as Record<string, unknown>;
  const rawHighest =
    typeof record.highestDepth === 'number'
      ? record.highestDepth
      : typeof record.bestDepth === 'number'
        ? record.bestDepth
        : 0;
  const highestDepth = Number.isFinite(rawHighest) && rawHighest >= 0 ? Math.floor(rawHighest) : 0;

  const rawClears = typeof record.totalClears === 'number' ? record.totalClears : 0;
  const totalClears = Number.isFinite(rawClears) && rawClears >= 0 ? Math.floor(rawClears) : 0;

  const bestClearTicksByDepth: Record<string, number> = {};
  if (record.bestClearTicksByDepth && typeof record.bestClearTicksByDepth === 'object') {
    for (const [key, val] of Object.entries(record.bestClearTicksByDepth as Record<string, unknown>)) {
      if (!/^[1-9]\d*$/.test(key)) continue;
      if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
        bestClearTicksByDepth[key] = Math.floor(val);
      }
    }
  }

  return EndlessStacksSchema.parse({
    highestDepth,
    bestClearTicksByDepth,
    totalClears,
  });
}

/** Records reaching `depth`, monotonically updating `highestDepth`. */
export function recordEndlessDepthReached(
  state: Readonly<EndlessStacksState>,
  depth: number,
): RecordDepthReachedOutcome {
  const d = normalizeEndlessDepth(depth);
  const updated = d > state.highestDepth;
  const nextHighest = updated ? d : state.highestDepth;

  return {
    state: {
      highestDepth: nextHighest,
      bestClearTicksByDepth: { ...state.bestClearTicksByDepth },
      totalClears: state.totalClears,
    },
    updated,
    highestDepth: nextHighest,
  };
}

/** Records clearing `depth` in `clearTicks` simulation steps, updating telemetry and fastest clear. */
export function recordEndlessClear(
  state: Readonly<EndlessStacksState>,
  depth: number,
  clearTicks: number,
): RecordClearOutcome {
  const d = normalizeEndlessDepth(depth);
  const ticks = Number.isFinite(clearTicks) ? Math.max(1, Math.floor(clearTicks)) : 1;
  const key = String(d);
  const prevBest = state.bestClearTicksByDepth[key];
  const newBestTime = prevBest === undefined || ticks < prevBest;
  const bestClearTicks = newBestTime ? ticks : prevBest;
  const newBestDepth = d > state.highestDepth;

  return {
    state: {
      highestDepth: newBestDepth ? d : state.highestDepth,
      bestClearTicksByDepth: {
        ...state.bestClearTicksByDepth,
        [key]: bestClearTicks,
      },
      totalClears: state.totalClears + 1,
    },
    depth: d,
    clearTicks: ticks,
    newBestDepth,
    newBestTime,
    bestClearTicks,
  };
}

/* ---------- Monotonic Endless Run Progression ---------- */

export interface EndlessRunSession {
  readonly seed: number;
  readonly currentDepth: number;
  readonly friction: number;
  readonly clearedDepths: readonly number[];
  readonly activeFloor: EndlessFloorProfile;
}

export interface AdvanceEndlessRunOutcome {
  readonly session: EndlessRunSession;
  readonly persistence: EndlessStacksState;
  readonly clearedDepth: number;
  readonly nextDepth: number;
  readonly clearOutcome: RecordClearOutcome;
  readonly rewards: EndlessSectorRewardRoll;
}

/** Creates an active Endless Stacks run session initialized at `startDepth` (`>= 1`). */
export function createEndlessRunSession(
  seed: number,
  options: { startDepth?: number; friction?: number } = {},
): EndlessRunSession {
  const currentDepth = normalizeEndlessDepth(options.startDepth ?? ENDLESS_MIN_DEPTH);
  const friction = clampEndlessFriction(options.friction ?? 0);
  return {
    seed: seed | 0,
    currentDepth,
    friction,
    clearedDepths: [],
    activeFloor: buildEndlessFloorProfile(seed, currentDepth, friction),
  };
}

/**
 * Advances an Endless Stacks run monotonically by 1 depth after clearing the current floor,
 * rolling sector rewards and updating persisted `EndlessStacksState` telemetry.
 */
export function advanceEndlessRun(
  session: Readonly<EndlessRunSession>,
  clearTicks: number,
  persistence: Readonly<EndlessStacksState>,
  frictionOverride?: number,
): AdvanceEndlessRunOutcome {
  const clearedDepth = normalizeEndlessDepth(session.currentDepth);
  const friction = clampEndlessFriction(frictionOverride ?? session.friction);
  const rewards = rollEndlessSectorRewards(
    session.seed,
    clearedDepth,
    friction,
    session.activeFloor.mutators,
  );
  const clearOutcome = recordEndlessClear(persistence, clearedDepth, clearTicks);
  const nextDepth = normalizeEndlessDepth(clearedDepth + 1);
  const afterReach = recordEndlessDepthReached(clearOutcome.state, nextDepth);

  return {
    session: {
      seed: session.seed,
      currentDepth: nextDepth,
      friction,
      clearedDepths: [...session.clearedDepths, clearedDepth],
      activeFloor: buildEndlessFloorProfile(session.seed, nextDepth, friction),
    },
    persistence: afterReach.state,
    clearedDepth,
    nextDepth,
    clearOutcome,
    rewards,
  };
}
