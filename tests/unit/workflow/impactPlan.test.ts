import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import {
  buildImpactInput,
  CHECK_REGISTRY,
  evaluateVerificationPlan,
  resolveApprovedCommands,
} from '../../../scripts/impact-plan';

describe('Dependency-aware impact & OPA verification plan', () => {
  it('returns zero game tests for INTENTION.md prose-only change', () => {
    const input = buildImpactInput({ files: ['INTENTION.md'] });
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.permitted, true);
    assert.equal(plan.impact_classification, 'verified_no_impact');
    assert.deepEqual(plan.required_checks, []);
    assert.ok(plan.excluded_checks.length > 0);
  });

  it('selects specification checks for OpenSpec changes', () => {
    const input = buildImpactInput({
      files: ['openspec/changes/dependency-aware-engineering/proposal.md'],
    });
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.required_checks.includes('openspec_validate'), true);
    assert.equal(plan.required_checks.includes('spec_trace'), true);
    assert.equal(plan.required_checks.includes('unit_tests'), false);
  });

  it('selects engineering consistency checks for AGENTS.md or skills', () => {
    const input = buildImpactInput({ files: ['AGENTS.md'] });
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.required_checks.includes('engineering_consistency'), true);
  });

  it('selects policy tests for Rego policy changes', () => {
    const input = buildImpactInput({ files: ['engineering/policies/verification.rego'] });
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.required_checks.includes('policy_test'), true);
  });

  it('selects simulation tests and flags human balance decision for src/sim/tuning.ts', () => {
    const input = buildImpactInput({ files: ['src/sim/tuning.ts'] });
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.required_checks.includes('typecheck'), true);
    assert.equal(plan.required_checks.includes('architecture_check'), true);
    assert.equal(plan.required_checks.includes('unit_tests'), true);
    assert.ok(plan.required_human_decisions.length > 0);
  });

  it('selects browser & visual checks for HUD CSS and renderer materials', () => {
    const cssPlan = evaluateVerificationPlan(buildImpactInput({ files: ['src/game/hud/hud.css'] }));
    assert.equal(cssPlan.required_checks.includes('browser_tests'), true);
    assert.equal(cssPlan.required_checks.includes('visual_check'), true);

    const matPlan = evaluateVerificationPlan(
      buildImpactInput({ files: ['src/game/view/level/floor/floorMaterial.ts'] }),
    );
    assert.equal(matPlan.required_checks.includes('browser_tests'), true);
    assert.equal(matPlan.required_checks.includes('visual_check'), true);
  });

  it('selects story build & story tests for Ink dialogue changes', () => {
    const plan = evaluateVerificationPlan(buildImpactInput({ files: ['story/act1.ink'] }));
    assert.equal(plan.required_checks.includes('story_build'), true);
    assert.equal(plan.required_checks.includes('story_tests'), true);
  });

  it('falls back safely with explicit uncertainty when evidence is incomplete or unknown', () => {
    const input = buildImpactInput({ files: ['mystery/unknown-artifact.bin'] });
    const plan = evaluateVerificationPlan(input);
    assert.ok(plan.unresolved_dependencies.length > 0);
    assert.equal(plan.required_checks.includes('typecheck'), true);
    assert.equal(plan.required_checks.includes('unit_tests'), true);
  });

  it('rejects any unregistered check identifier in the controlled command registry', () => {
    assert.throws(
      () => resolveApprovedCommands(['typecheck', 'rm -rf /']),
      /Refusing to execute unregistered check identifier/,
    );
    const ok = resolveApprovedCommands(['typecheck', 'policy_test']);
    assert.equal(ok.length, 2);
    assert.ok(CHECK_REGISTRY.typecheck);
  });
});
