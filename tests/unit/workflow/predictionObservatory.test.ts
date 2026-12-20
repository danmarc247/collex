import { describe, expect, it } from 'vitest';
import {
  compareChecks,
  evaluateRolloutStage,
  formatSemanticPredictionSummary,
  resolveRolloutStage,
} from '../../../scripts/observe-ci';
import {
  type DomainIntentClaim,
  evaluateClaimCoordination,
  type PredictionManifest,
  runFrictionComparativeExperiment,
  scorePredictionAccuracy,
  validatePredictionManifest,
} from '../../../scripts/prediction-observatory';
import { DYNAMIC_RARITY_TIERS } from '../../../src/sim/items/dynamicRarityScaling';
import { tierWeights } from '../../../src/sim/items/tier';
import { elitePromotionChance } from '../../../src/sim/systems/combat';
import { RATING } from '../../../src/sim/tuning';

describe('semantic-prediction-observatory', () => {
  it('validates pre-change prediction manifests against JSON Schema 2020-12', () => {
    const valid = validatePredictionManifest({
      change: 'friction-still-steps-pilot',
      predictedAffected: ['rating.friction', 'combat.elite-promotion', 'economy.tier6-weight'],
      predictedUnaffected: ['rating.friction.maximum', 'economy.tier6-minimum-level'],
      seeds: [7, 13, 29],
      steps: 2400,
      rolloutStage: 'compare',
    });

    expect(valid.change).toBe('friction-still-steps-pilot');
    expect(valid.rolloutStage).toBe('compare');

    expect(() =>
      validatePredictionManifest({
        change: '',
        predictedAffected: [],
        predictedUnaffected: [],
        seeds: [],
        steps: 0,
      }),
    ).toThrow();
  });

  it('runs deterministic Friction 480 vs 960 comparative simulations grounded in sim formulas', () => {
    const options = {
      seeds: [7, 13, 29, 42, 101],
      steps: 2400,
      baselineStillSteps: RATING.stillSteps,
      candidateStillSteps: 960,
    };

    const runA = runFrictionComparativeExperiment(options);
    const runB = runFrictionComparativeExperiment(options);

    // Strictly deterministic across repeated runs
    expect(runA).toEqual(runB);

    // Affected concepts show measurable negative deltas when stillSteps doubles (480 -> 960)
    const friction = runA.observations['rating.friction'];
    const elites = runA.observations['combat.elite-promotion'];
    const tier6 = runA.observations['economy.tier6-weight'];
    expect(friction?.status).toBe('measured');
    expect(friction?.changed).toBe(true);
    expect(friction?.baseline).toBe(30); // floor(2400 / 480) * 6
    expect(friction?.candidate).toBe(12); // floor(2400 / 960) * 6
    expect(friction?.delta).toBe(-18);

    expect(elites?.status).toBe('measured');
    expect(elites?.changed).toBe(true);
    expect((elites?.delta ?? 0) < 0).toBe(true);

    expect(tier6?.status).toBe('measured');
    expect(tier6?.changed).toBe(true);
    expect((tier6?.delta ?? 0) < 0).toBe(true);

    // Cross-check against live src/sim formulas
    expect(elitePromotionChance(30)).toBeGreaterThan(elitePromotionChance(12));
    const simT6Baseline = tierWeights({
      level: DYNAMIC_RARITY_TIERS[6].unlockLevel,
      elite: false,
      friction: 30,
    })[6];
    const simT6Candidate = tierWeights({
      level: DYNAMIC_RARITY_TIERS[6].unlockLevel,
      elite: false,
      friction: 12,
    })[6];
    expect(tier6?.baseline).toBeCloseTo(simT6Baseline, 6);
    expect(tier6?.candidate).toBeCloseTo(simT6Candidate, 6);

    // Preserved invariants remain unchanged
    const maxFriction = runA.observations['rating.friction.maximum'];
    const tier6MinLevel = runA.observations['economy.tier6-minimum-level'];
    expect(maxFriction?.status).toBe('measured');
    expect(maxFriction?.changed).toBe(false);
    expect(maxFriction?.baseline).toBe(100);
    expect(maxFriction?.candidate).toBe(100);

    expect(tier6MinLevel?.status).toBe('measured');
    expect(tier6MinLevel?.changed).toBe(false);
    expect(tier6MinLevel?.baseline).toBe(0);
    expect(tier6MinLevel?.candidate).toBe(0);
  });

  it('scores precision, recall, unexpected changes, and excludes unknown concepts from denominators', () => {
    const report = runFrictionComparativeExperiment({
      seeds: [7, 13, 29, 42, 101],
      steps: 2400,
    });

    // Accurate manifest plus unmeasured concepts -> 1.0 recall & precision, unknowns excluded
    const accurateManifest: PredictionManifest = validatePredictionManifest({
      change: 'friction-still-steps-pilot',
      predictedAffected: [
        'rating.friction',
        'combat.elite-promotion',
        'economy.tier6-weight',
        'audio.unmeasured-ambience',
      ],
      predictedUnaffected: [
        'rating.friction.maximum',
        'economy.tier6-minimum-level',
        'ui.unmeasured-tooltip',
      ],
      seeds: [7, 13, 29, 42, 101],
      steps: 2400,
    });

    const accurateScore = scorePredictionAccuracy(accurateManifest, report.observations);
    expect(accurateScore.impactRecall).toBe(1);
    expect(accurateScore.impactPrecision).toBe(1);
    expect(accurateScore.unexpectedChanges).toEqual([]);
    expect(accurateScore.missedEffects).toEqual([]);
    expect(accurateScore.unknownConcepts).toEqual(['audio.unmeasured-ambience', 'ui.unmeasured-tooltip']);
    expect(accurateScore.measuredAffectedCount).toBe(3);
    expect(accurateScore.measuredUnaffectedCount).toBe(2);

    // Mispredicted manifest: claims economy.tier6-weight is unaffected, and rating.friction.maximum is affected
    const flawedManifest: PredictionManifest = validatePredictionManifest({
      change: 'friction-still-steps-mispredicted',
      predictedAffected: ['rating.friction', 'combat.elite-promotion', 'rating.friction.maximum'],
      predictedUnaffected: ['economy.tier6-weight', 'economy.tier6-minimum-level'],
      seeds: [7, 13, 29, 42, 101],
      steps: 2400,
    });

    const flawedScore = scorePredictionAccuracy(flawedManifest, report.observations);
    expect(flawedScore.unexpectedChanges).toEqual(['economy.tier6-weight']);
    expect(flawedScore.missedEffects).toEqual(['economy.tier6-weight']);
    expect(flawedScore.falsePositives).toEqual(['rating.friction.maximum']);
    expect(flawedScore.impactRecall).toBeCloseTo(2 / 3, 4);
    expect(flawedScore.impactPrecision).toBeCloseTo(2 / 3, 4);
  });

  it('evaluates concurrent Beads domain-intent claims via OPA coordination.rego', () => {
    const claims: DomainIntentClaim[] = [
      {
        bead: 'Collex-a1',
        writes: ['rating.friction'],
        affects: ['combat.elite-promotion'],
        preserves: ['economy.tier6-minimum-level'],
      },
      {
        bead: 'Collex-b2',
        writes: ['rating.friction'],
        affects: ['economy.tier6-weight'],
        preserves: ['rating.friction.maximum'],
      },
      {
        bead: 'Collex-c3',
        writes: ['audio.footstep-mix'],
        affects: ['audio.master-gain'],
        preserves: [],
      },
    ];

    const report = evaluateClaimCoordination(claims);
    expect(report.claim_count).toBe(3);
    expect(report.pair_count).toBe(3);
    expect(report.has_blocking_conflict).toBe(true);
    expect(report.overall_level).toBe('strong_coordination');
    expect(report.strong_coordination).toHaveLength(1);
    expect(report.strong_coordination[0]?.beads).toEqual(['Collex-a1', 'Collex-b2']);
    expect(report.strong_coordination[0]?.concepts).toEqual(['rating.friction']);
    expect(report.independent_execution).toHaveLength(2);
  });

  it('supports graduated rollout stages in observe-ci while preserving compareChecks compatibility', () => {
    expect(resolveRolloutStage(undefined)).toBe('observe');
    expect(resolveRolloutStage('enforce')).toBe('enforce');
    expect(() => resolveRolloutStage('invalid-stage')).toThrow();

    const manifest = validatePredictionManifest({
      change: 'friction-still-steps-pilot',
      predictedAffected: ['rating.friction'],
      predictedUnaffected: ['economy.tier6-weight'],
      seeds: [7, 13],
      steps: 2400,
    });
    const report = runFrictionComparativeExperiment({ seeds: manifest.seeds, steps: manifest.steps });
    const score = scorePredictionAccuracy(manifest, report.observations);
    const summary = formatSemanticPredictionSummary(manifest, score, 'enforce');

    expect(evaluateRolloutStage('observe', summary).shouldFailOnUnexpectedChange).toBe(false);
    expect(evaluateRolloutStage('advise', summary).shouldAdvise).toBe(true);
    expect(evaluateRolloutStage('advise', summary).shouldFailOnUnexpectedChange).toBe(false);
    expect(evaluateRolloutStage('enforce', summary).shouldFailOnUnexpectedChange).toBe(true);
    expect(evaluateRolloutStage('optimize', summary).shouldOptimize).toBe(true);

    // Existing observe-ci compareChecks remains intact
    expect(
      compareChecks(['unit_tests'], [{ id: 'unit_tests', status: 'passed', durationMs: 120 }]),
    ).toMatchObject({
      unobserved: [],
      missedFailures: [],
      additionalPasses: [],
      measuredMs: 120,
      selectedMs: 120,
    });
  });
});
