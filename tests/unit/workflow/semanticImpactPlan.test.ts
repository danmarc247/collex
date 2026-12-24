import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { beforeAll, describe, it } from 'vitest';
import {
  buildImpactInput,
  type DependencyScan,
  evaluateVerificationPlan,
  explainSymbolImpact,
  scanDependencies,
} from '../../../scripts/impact-plan';

describe('Semantic impact planning & symbol explanation', () => {
  // One scan of the imports serves both questions about the unchanged project.
  let scan: DependencyScan;
  beforeAll(() => {
    scan = scanDependencies(process.cwd());
  }, 90_000);

  it('explains RATING.stillSteps with direct, indirect, causal paths, unaffected invariants, and OPA plan', () => {
    const exp = explainSymbolImpact('RATING.stillSteps', { proposedValue: '960', scan });

    assert.equal(exp.symbol, 'RATING.stillSteps');
    assert.equal(exp.conceptId, 'rating.stillness-threshold');
    assert.equal(exp.proposedValue, '960');
    assert.equal(exp.file, 'src/sim/tuning/progression.ts');

    assert.ok(exp.directImpact.includes('player.stillness'));
    assert.ok(exp.directImpact.includes('rating.friction'));

    assert.ok(exp.indirectImpact.includes('combat.elite-promotion'));
    assert.ok(exp.indirectImpact.includes('economy.tier6-weight'));

    assert.ok(
      exp.causalPaths.includes(
        'rating.stillness-threshold -> player.stillness -> rating.friction -> combat.elite-promotion',
      ),
    );
    assert.ok(
      exp.causalPaths.includes(
        'rating.stillness-threshold -> player.stillness -> rating.friction -> economy.tier6-weight',
      ),
    );

    assert.ok(exp.expectedUnaffected.includes('rating.friction.maximum'));
    assert.ok(exp.expectedUnaffected.includes('economy.tier6-minimum-level'));
    assert.ok(exp.expectedUnaffected.includes('environment.camera-destruction'));

    assert.ok(exp.touchedVerbs.includes('influences'));
    assert.ok(exp.touchedVerbs.includes('writes'));

    assert.ok(exp.requiredVerification.includes('typecheck'));
    assert.ok(exp.requiredVerification.includes('architecture_check'));
    assert.ok(exp.requiredVerification.includes('unit_tests'));

    assert.equal(exp.humanReview.required, true);
    assert.ok(exp.humanReview.decisions.some((d) => d.id === 'rating-still-steps-balance'));

    assert.equal(exp.plan.permitted, true);
    assert.ok(exp.plan.reasons.some((r) => r.includes('quantitative verification')));
    assert.deepEqual(exp.plan.semantic_impact, exp.semanticImpact);
  });

  it('evaluates semantic_impact persistence, incomplete graph, evidence_impact, and work_impact through OPA', () => {
    const base = buildImpactInput({ files: ['README.md'], scan });

    const persistPlan = evaluateVerificationPlan({
      ...base,
      semantic_impact: {
        changedConcepts: ['rating.friction'],
        affectedConcepts: ['rating.friction'],
        directImpact: [],
        indirectImpact: [],
        causalPaths: [],
        expectedUnaffected: [],
        unresolvedRelationships: [],
        touchedVerbs: ['persists'],
        graphComplete: true,
      },
      evidence_impact: {
        invalidatedEvidence: ['tests/unit/save/state.test.ts'],
        missingEvidence: [],
        reusableEvidence: ['tests/unit/sim/combat.test.ts'],
      },
      work_impact: {
        affectedBeads: ['Collex-rxuw.2'],
        conflictingClaims: [],
        blockedDeliverables: [],
      },
    });
    assert.ok(persistPlan.required_checks.includes('unit_tests'));
    assert.ok(persistPlan.reasons.some((r) => r.includes('save-compatibility')));
    assert.deepEqual(persistPlan.evidence_impact?.invalidatedEvidence, ['tests/unit/save/state.test.ts']);
    assert.deepEqual(persistPlan.work_impact?.affectedBeads, ['Collex-rxuw.2']);

    const incompletePlan = evaluateVerificationPlan({
      ...base,
      semantic_impact: {
        changedConcepts: ['rating.stillness-threshold'],
        affectedConcepts: [],
        directImpact: [],
        indirectImpact: [],
        causalPaths: [],
        expectedUnaffected: [],
        unresolvedRelationships: ['unknown.edge'],
        touchedVerbs: [],
        graphComplete: false,
      },
    });
    assert.ok(incompletePlan.required_checks.includes('typecheck'));
    assert.ok(incompletePlan.required_checks.includes('architecture_check'));
    assert.ok(incompletePlan.required_checks.includes('unit_tests'));
    assert.ok(incompletePlan.reasons.some((r) => r.includes('graphComplete == false')));
  });

  // Runs the CLI twice; each start analyses the whole source tree, so a busy machine can need over 30 s.
  it('supports --symbol --proposed-value --explain and --json via CLI', () => {
    const explainOut = execFileSync(
      process.execPath,
      ['scripts/impact-plan.ts', '--symbol', 'RATING.stillSteps', '--proposed-value', '960', '--explain'],
      { encoding: 'utf8' },
    );
    assert.ok(explainOut.includes('RATING.stillSteps'));
    assert.ok(explainOut.includes('proposed value: 960'));
    assert.ok(explainOut.includes('player.stillness'));
    assert.ok(explainOut.includes('rating.friction'));
    assert.ok(explainOut.includes('combat.elite-promotion'));
    assert.ok(explainOut.includes('economy.tier6-weight'));
    assert.ok(explainOut.includes('economy.tier6-minimum-level'));
    assert.ok(explainOut.includes('rating.friction.maximum'));

    const jsonOut = execFileSync(
      process.execPath,
      [
        'scripts/impact-plan.ts',
        '--symbol',
        'RATING.stillSteps',
        '--proposed-value',
        '960',
        '--explain',
        '--json',
      ],
      { encoding: 'utf8' },
    );
    const parsed = JSON.parse(jsonOut) as ReturnType<typeof explainSymbolImpact>;
    assert.equal(parsed.conceptId, 'rating.stillness-threshold');
    assert.equal(parsed.proposedValue, '960');
  }, 90_000);
});
