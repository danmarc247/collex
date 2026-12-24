#!/usr/bin/env node
/**
 * Semantic Prediction Observatory & Concurrent Agent Coordination (`scripts/prediction-observatory.ts`).
 *
 * - Validates pre-change prediction manifests against `engineering/schemas/prediction-manifest.schema.json`
 * - Runs deterministic seeded comparative simulations (baseline vs. candidate) for the Friction pilot
 *   (`RATING.stillSteps` 480 vs. 960), measuring Friction accumulation, elite promotions, Tier 6 weight,
 *   and preserved invariants (`rating.friction.maximum`, `economy.tier6-minimum-level`)
 * - Computes empirical prediction accuracy (`impactRecall`, `impactPrecision`, `unexpectedChanges`,
 *   `missedEffects`, `unknownConcepts`) strictly over measured behaviours
 * - Evaluates concurrent Beads domain-intent claims via OPA (`engineering/policies/coordination.rego`)
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { uniformInt } from 'pure-rand/distribution/uniformInt';
import { xoroshiro128plus } from 'pure-rand/generator/xoroshiro128plus';
import { z } from 'zod';

export type RolloutStage = 'observe' | 'compare' | 'advise' | 'enforce' | 'optimize';

export interface PredictionManifest {
  change: string;
  predictedAffected: string[];
  predictedUnaffected: string[];
  seeds: number[];
  steps: number;
  rolloutStage?: RolloutStage;
  baseline?: string;
  candidate?: string;
}

export interface ConceptObservation {
  concept: string;
  status: 'measured' | 'unknown';
  baseline: number | null;
  candidate: number | null;
  delta: number | null;
  changed: boolean | null;
}

export interface FrictionExperimentOptions {
  seeds: readonly number[];
  steps: number;
  baselineStillSteps?: number;
  candidateStillSteps?: number;
  characterLevel?: number;
}

export interface FrictionSeedSummary {
  seed: number;
  finalFriction: number;
  maxFriction: number;
  elitePromotions: number;
  wakeChecks: number;
  tier6WeightAtLevel: number;
  tier6WeightBelowUnlock: number;
}

export interface FrictionExperimentReport {
  pilot: 'friction-still-steps';
  seeds: number[];
  steps: number;
  baselineStillSteps: number;
  candidateStillSteps: number;
  characterLevel: number;
  baselineRuns: FrictionSeedSummary[];
  candidateRuns: FrictionSeedSummary[];
  observations: Record<string, ConceptObservation>;
}

export interface PredictionAccuracyScore {
  impactRecall: number;
  impactPrecision: number;
  measuredAffectedCount: number;
  measuredUnaffectedCount: number;
  truePositives: string[];
  falsePositives: string[];
  unexpectedChanges: string[];
  missedEffects: string[];
  unknownConcepts: string[];
}

export interface DomainIntentClaim {
  bead: string;
  writes: string[];
  affects: string[];
  preserves: string[];
  baseline?: string;
}

export type CoordinationLevel =
  'strong_coordination' | 'dependency_notification' | 'combined_verification' | 'independent_execution';

export interface CoordinationPairResult {
  beads: [string, string];
  level: CoordinationLevel;
  kind: string;
  concepts: string[];
  reason: string;
}

export interface CoordinationReport {
  claim_count: number;
  pair_count: number;
  pairs: CoordinationPairResult[];
  strong_coordination: CoordinationPairResult[];
  dependency_notification: CoordinationPairResult[];
  combined_verification: CoordinationPairResult[];
  independent_execution: CoordinationPairResult[];
  has_blocking_conflict: boolean;
  overall_level: CoordinationLevel;
}

/**
 * Simulation constants grounded in `src/sim/tuning/index.ts`, `src/sim/systems/rating.ts`,
 * `src/sim/systems/combat.ts`, and `src/sim/items/dynamicRarityScaling.ts`.
 */
const SIM_FRICTION_CAP = 100;
const SIM_STILL_FRICTION_DELTA = 6;
const SIM_DEFAULT_BASELINE_STILL_STEPS = 480;
const SIM_DEFAULT_CANDIDATE_STILL_STEPS = 960;
const SIM_ELITE_DIV = 400;
const SIM_WAKE_INTERVAL_STEPS = 120;

const SIM_TIER6_UNLOCK_LEVEL = 25;
const SIM_TIER6_PEAK_LEVEL = 30;
const SIM_TIER6_START_SHARE = 0.0004;
const SIM_TIER6_CAP_SHARE = 0.0045;
const SIM_TIER6_LOG_CURVATURE = 0.18;
const SIM_TIER6_FRICTION_BONUS_PER_POINT = 0.015;

const manifestSchemaUrl = new URL('../engineering/schemas/prediction-manifest.schema.json', import.meta.url);
const manifestSchema = z.fromJSONSchema(JSON.parse(fs.readFileSync(manifestSchemaUrl, 'utf8')));

export function validatePredictionManifest(value: unknown): PredictionManifest {
  return manifestSchema.parse(value) as PredictionManifest;
}

function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function deriveSeed(seed: number, domain: string): number {
  return (Math.imul(seed | 0, 0x9e3779b1) ^ hashString(domain)) | 0;
}

function createDeterministicRng(seed: number) {
  const gen = xoroshiro128plus(seed | 0);
  const next = () => uniformInt(gen, 0, 0xffffff) / 0x1000000;
  return {
    chance: (p: number) => next() < p,
  };
}

/** Mirrors `src/sim/systems/combat.ts` `elitePromotionChance(friction)`. */
function simElitePromotionChance(friction: number): number {
  return Math.max(0, friction) / SIM_ELITE_DIV;
}

/** Mirrors Tier 6 weight calculation in `src/sim/items/dynamicRarityScaling.ts`. */
function simTier6Weight(characterLevel: number, friction: number): number {
  const level = Math.max(1, Math.floor(characterLevel));
  if (level < SIM_TIER6_UNLOCK_LEVEL) return 0;
  const span = Math.max(1, SIM_TIER6_PEAK_LEVEL - SIM_TIER6_UNLOCK_LEVEL);
  const progress = Math.min(1, Math.max(0, (level - SIM_TIER6_UNLOCK_LEVEL) / span));
  const curved =
    Math.log1p(progress * (1 / SIM_TIER6_LOG_CURVATURE)) / Math.log1p(1 / SIM_TIER6_LOG_CURVATURE);
  const baseShare = SIM_TIER6_START_SHARE + (SIM_TIER6_CAP_SHARE - SIM_TIER6_START_SHARE) * curved;
  const clampedFriction = Math.max(0, Math.min(SIM_FRICTION_CAP, friction));
  const frictionMult = 1 + clampedFriction * SIM_TIER6_FRICTION_BONUS_PER_POINT;
  return baseShare * frictionMult;
}

function runSingleFrictionSeed(
  seed: number,
  steps: number,
  stillStepsThreshold: number,
  characterLevel: number,
): FrictionSeedSummary {
  const wakeRng = createDeterministicRng(deriveSeed(seed, 'observatory.elite-wake'));
  let friction = 0;
  let stillCounter = 0;
  let maxFriction = 0;
  let elitePromotions = 0;
  let wakeChecks = 0;

  for (let step = 1; step <= steps; step++) {
    stillCounter += 1;
    if (stillCounter >= stillStepsThreshold) {
      friction = Math.min(SIM_FRICTION_CAP, friction + SIM_STILL_FRICTION_DELTA);
      stillCounter = 0;
    }
    if (friction > maxFriction) maxFriction = friction;

    if (step % SIM_WAKE_INTERVAL_STEPS === 0) {
      wakeChecks += 1;
      if (wakeRng.chance(simElitePromotionChance(friction))) {
        elitePromotions += 1;
      }
    }
  }

  return {
    seed,
    finalFriction: friction,
    maxFriction,
    elitePromotions,
    wakeChecks,
    tier6WeightAtLevel: simTier6Weight(characterLevel, friction),
    tier6WeightBelowUnlock: simTier6Weight(SIM_TIER6_UNLOCK_LEVEL - 1, friction),
  };
}

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function roundMetric(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function buildObservation(
  concept: string,
  baseline: number,
  candidate: number,
  epsilon = 1e-9,
): ConceptObservation {
  const b = roundMetric(baseline);
  const c = roundMetric(candidate);
  const delta = roundMetric(c - b);
  return {
    concept,
    status: 'measured',
    baseline: b,
    candidate: c,
    delta,
    changed: Math.abs(delta) > epsilon,
  };
}

export function runFrictionComparativeExperiment(
  options: FrictionExperimentOptions,
): FrictionExperimentReport {
  const seeds = [...options.seeds];
  if (seeds.length === 0) {
    throw new Error('runFrictionComparativeExperiment requires at least one seed');
  }
  const steps = Math.max(1, Math.floor(options.steps));
  const baselineStillSteps = options.baselineStillSteps ?? SIM_DEFAULT_BASELINE_STILL_STEPS;
  const candidateStillSteps = options.candidateStillSteps ?? SIM_DEFAULT_CANDIDATE_STILL_STEPS;
  const characterLevel = options.characterLevel ?? SIM_TIER6_UNLOCK_LEVEL;

  const baselineRuns = seeds.map((seed) =>
    runSingleFrictionSeed(seed, steps, baselineStillSteps, characterLevel),
  );
  const candidateRuns = seeds.map((seed) =>
    runSingleFrictionSeed(seed, steps, candidateStillSteps, characterLevel),
  );

  // Also verify friction cap invariant under saturation stillness so cap behaviour is directly observed.
  const saturationSteps =
    (Math.ceil(SIM_FRICTION_CAP / SIM_STILL_FRICTION_DELTA) + 2) *
    Math.max(baselineStillSteps, candidateStillSteps);
  const baselineCap = runSingleFrictionSeed(
    seeds[0] as number,
    saturationSteps,
    baselineStillSteps,
    characterLevel,
  );
  const candidateCap = runSingleFrictionSeed(
    seeds[0] as number,
    saturationSteps,
    candidateStillSteps,
    characterLevel,
  );

  const observations: Record<string, ConceptObservation> = {
    'rating.friction': buildObservation(
      'rating.friction',
      mean(baselineRuns.map((r) => r.finalFriction)),
      mean(candidateRuns.map((r) => r.finalFriction)),
    ),
    'combat.elite-promotion': buildObservation(
      'combat.elite-promotion',
      mean(baselineRuns.map((r) => r.elitePromotions)),
      mean(candidateRuns.map((r) => r.elitePromotions)),
    ),
    'economy.tier6-weight': buildObservation(
      'economy.tier6-weight',
      mean(baselineRuns.map((r) => r.tier6WeightAtLevel)),
      mean(candidateRuns.map((r) => r.tier6WeightAtLevel)),
    ),
    'rating.friction.maximum': buildObservation(
      'rating.friction.maximum',
      baselineCap.maxFriction,
      candidateCap.maxFriction,
    ),
    'economy.tier6-minimum-level': buildObservation(
      'economy.tier6-minimum-level',
      mean(baselineRuns.map((r) => r.tier6WeightBelowUnlock)),
      mean(candidateRuns.map((r) => r.tier6WeightBelowUnlock)),
    ),
  };

  return {
    pilot: 'friction-still-steps',
    seeds,
    steps,
    baselineStillSteps,
    candidateStillSteps,
    characterLevel,
    baselineRuns,
    candidateRuns,
    observations,
  };
}

export function scorePredictionAccuracy(
  manifest: PredictionManifest,
  observations: Readonly<Record<string, ConceptObservation>>,
): PredictionAccuracyScore {
  const predictedAffectedSet = new Set(manifest.predictedAffected);
  const truePositives: string[] = [];
  const falsePositives: string[] = [];
  const unexpectedChanges: string[] = [];
  const unknownSet = new Set<string>();

  let measuredAffectedCount = 0;
  let measuredUnaffectedCount = 0;

  for (const concept of manifest.predictedAffected) {
    const obs = observations[concept];
    if (obs?.status !== 'measured' || obs.changed === null) {
      unknownSet.add(concept);
      continue;
    }
    measuredAffectedCount += 1;
    if (obs.changed) truePositives.push(concept);
    else falsePositives.push(concept);
  }

  for (const concept of manifest.predictedUnaffected) {
    const obs = observations[concept];
    if (obs?.status !== 'measured' || obs.changed === null) {
      unknownSet.add(concept);
      continue;
    }
    measuredUnaffectedCount += 1;
    if (obs.changed) unexpectedChanges.push(concept);
  }

  const allMeasuredChanged: string[] = [];
  for (const obs of Object.values(observations)) {
    if (obs.status === 'measured' && obs.changed === true) {
      allMeasuredChanged.push(obs.concept);
    }
  }

  const missedEffects = allMeasuredChanged.filter((concept) => !predictedAffectedSet.has(concept)).sort();

  const tp = truePositives.length;
  const fp = falsePositives.length;
  const totalChanged = allMeasuredChanged.length;

  const impactRecall = totalChanged === 0 ? 1 : roundMetric(tp / totalChanged, 4);
  const impactPrecision = tp + fp === 0 ? 1 : roundMetric(tp / (tp + fp), 4);

  return {
    impactRecall,
    impactPrecision,
    measuredAffectedCount,
    measuredUnaffectedCount,
    truePositives: [...truePositives].sort(),
    falsePositives: [...falsePositives].sort(),
    unexpectedChanges: [...unexpectedChanges].sort(),
    missedEffects,
    unknownConcepts: [...unknownSet].sort(),
  };
}

export const OPA_EVAL_TIMEOUT_MS = 15_000;

export function evaluateClaimCoordination(
  claims: readonly DomainIntentClaim[],
  cwd = process.cwd(),
  timeoutMs = OPA_EVAL_TIMEOUT_MS,
): CoordinationReport {
  const opaPath = path.join(cwd, '.tools', 'bin', 'opa');
  const policyPath = path.join(cwd, 'engineering', 'policies', 'coordination.rego');
  const run = spawnSync(
    opaPath,
    ['eval', '--format=json', '--data', policyPath, '--stdin-input', 'data.collex.coordination.report'],
    {
      cwd,
      input: JSON.stringify({ claims }),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      timeout: timeoutMs,
    },
  );
  if (run.error) {
    if ((run.error as NodeJS.ErrnoException).code === 'ETIMEDOUT') {
      throw new Error(`OPA coordination evaluation timed out after ${timeoutMs}ms (${opaPath})`);
    }
    throw new Error(`Failed to execute OPA at ${opaPath}: ${run.error.message}`);
  }
  if (run.status !== 0) {
    throw new Error(`OPA coordination evaluation failed (exit ${run.status}): ${run.stderr}`);
  }
  const parsed = JSON.parse(run.stdout) as {
    result?: Array<{ expressions?: Array<{ value?: CoordinationReport }> }>;
  };
  const value = parsed.result?.[0]?.expressions?.[0]?.value;
  if (!value) {
    throw new Error('OPA coordination evaluation returned no report value');
  }
  return value;
}

function main() {
  const args = process.argv.slice(2);
  const manifestIdx = args.indexOf('--manifest');
  let manifest: PredictionManifest;
  if (manifestIdx !== -1 && args[manifestIdx + 1]) {
    const raw = JSON.parse(fs.readFileSync(args[manifestIdx + 1] as string, 'utf8')) as unknown;
    manifest = validatePredictionManifest(raw);
  } else {
    manifest = validatePredictionManifest({
      change: 'friction-still-steps-pilot',
      predictedAffected: ['rating.friction', 'combat.elite-promotion', 'economy.tier6-weight'],
      predictedUnaffected: ['rating.friction.maximum', 'economy.tier6-minimum-level'],
      seeds: [7, 13, 29, 42, 101],
      steps: 2400,
      rolloutStage: 'compare',
    });
  }

  const experiment = runFrictionComparativeExperiment({
    seeds: manifest.seeds,
    steps: manifest.steps,
  });
  const accuracy = scorePredictionAccuracy(manifest, experiment.observations);
  console.log(JSON.stringify({ manifest, experiment, accuracy }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
