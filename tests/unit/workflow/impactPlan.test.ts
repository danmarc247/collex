import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, describe, it } from 'vitest';
import fixture from '../../../engineering/fixtures/impact.json';
import {
  OPA_EVAL_TIMEOUT_MS as ACCEPTANCE_TIMEOUT_MS,
  evaluateAcceptanceViaOpa,
} from '../../../scripts/evidence-reconcile';
import {
  buildImpactInput,
  CHECK_REGISTRY,
  collectVitestRecordedDeps,
  type DependencyScan,
  evaluateVerificationPlan,
  OPA_EVAL_TIMEOUT_MS,
  resolveApprovedCommands,
  scanDependencies,
  validatePlan,
} from '../../../scripts/impact-plan';
import {
  OPA_EVAL_TIMEOUT_MS as COORDINATION_TIMEOUT_MS,
  evaluateClaimCoordination,
} from '../../../scripts/prediction-observatory';

// The project does not change during the tests, so one scan of its imports serves every question about it.
let scan: DependencyScan;
beforeAll(() => {
  scan = scanDependencies(process.cwd());
}, 90_000);
const inputFor = (...files: string[]) => buildImpactInput({ files, scan });

describe('Dependency-aware impact & OPA verification plan', () => {
  it('returns zero game tests for INTENTION.md prose-only change', () => {
    const input = inputFor('INTENTION.md');
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.permitted, true);
    assert.equal(plan.impact_classification, 'verified_no_impact');
    assert.deepEqual(plan.required_checks, []);
    assert.ok(plan.excluded_checks.length > 0);
  });

  it('selects specification checks for OpenSpec changes', () => {
    const input = inputFor('openspec/changes/dependency-aware-engineering/proposal.md');
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.required_checks.includes('openspec_validate'), true);
    assert.equal(plan.required_checks.includes('spec_trace'), true);
    assert.equal(plan.required_checks.includes('unit_tests'), false);
  });

  it('selects engineering consistency checks for AGENTS.md or skills', () => {
    const input = inputFor('AGENTS.md');
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.required_checks.includes('engineering_consistency'), true);
  });

  it('selects policy tests for Rego policy changes', () => {
    const input = inputFor('engineering/policies/verification.rego');
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.required_checks.includes('policy_test'), true);
  });

  it('selects simulation tests and flags human balance decision for src/sim/tuning/index.ts', () => {
    const input = inputFor('src/sim/tuning/index.ts');
    const plan = evaluateVerificationPlan(input);
    assert.equal(plan.required_checks.includes('typecheck'), true);
    assert.equal(plan.required_checks.includes('architecture_check'), true);
    assert.equal(plan.required_checks.includes('unit_tests'), true);
    assert.ok(plan.required_human_decisions.length > 0);
  });

  it('selects browser & visual checks for HUD CSS and renderer materials', () => {
    const cssPlan = evaluateVerificationPlan(inputFor('src/game/hud/hud.css'));
    assert.equal(cssPlan.required_checks.includes('browser_tests'), true);
    assert.equal(cssPlan.required_checks.includes('visual_check'), true);

    const matPlan = evaluateVerificationPlan(inputFor('src/game/view/level/floor/floorMaterial.ts'));
    assert.equal(matPlan.required_checks.includes('browser_tests'), true);
    assert.equal(matPlan.required_checks.includes('visual_check'), true);
  });

  it('selects story build & story tests for Ink dialogue changes', () => {
    const plan = evaluateVerificationPlan(inputFor('story/act1.ink'));
    assert.equal(plan.required_checks.includes('story_build'), true);
    assert.equal(plan.required_checks.includes('story_tests'), true);
  });

  it('falls back safely with explicit uncertainty when evidence is incomplete or unknown', () => {
    const input = inputFor('mystery/unknown-artifact.bin');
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

  it('OPA does not answer: every evaluation ends with an error at its timeout, at most 15 s', () => {
    const silent = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-opa-'));
    try {
      fs.mkdirSync(path.join(silent, '.tools/bin'), { recursive: true });
      fs.writeFileSync(path.join(silent, '.tools/bin/opa'), '#!/bin/sh\nexec sleep 30\n', { mode: 0o755 });
      const input = inputFor('README.md');
      assert.throws(() => evaluateVerificationPlan(input, silent, 200), /timed out after 200ms/);
      assert.throws(() => evaluateAcceptanceViaOpa({} as never, silent, 200), /timed out after 200ms/);
      assert.throws(() => evaluateClaimCoordination([], silent, 200), /timed out after 200ms/);
    } finally {
      fs.rmSync(silent, { recursive: true, force: true });
    }
    for (const limit of [OPA_EVAL_TIMEOUT_MS, ACCEPTANCE_TIMEOUT_MS, COORDINATION_TIMEOUT_MS])
      assert.ok(limit > 0 && limit <= 15_000);
  }, 30000);

  it('exports a bounded OPA evaluation timeout of 15 seconds', () => {
    assert.equal(OPA_EVAL_TIMEOUT_MS, 15_000);
    assert.ok(OPA_EVAL_TIMEOUT_MS > 0 && OPA_EVAL_TIMEOUT_MS <= 15_000);
  });
});

describe('Evidence reaching OPA', () => {
  it('finds the unit consumer of a source file even with a cold Vitest cache', () => {
    const input = inputFor('src/sim/level/calmOpening.ts');
    const plan = evaluateVerificationPlan(input);
    assert.ok(plan.required_checks.includes('unit_tests'));
    assert.ok(
      plan.supporting_evidence.some(
        (e) => e.kind === 'dependency_cruiser' && e.paths?.includes('tests/unit/sim/calmOpening.test.ts'),
      ),
    );
  }, 30000);

  it('rejects malformed evidence before invoking OPA', () => {
    const input = inputFor('README.md');
    assert.throws(
      () => evaluateVerificationPlan({ ...input, recorded_test_dependencies: {} as never }),
      /recorded_test_dependencies/,
    );
    assert.throws(() => resolveApprovedCommands(['constructor']), /unregistered/);
  });
  it('keeps installation instructions free of game checks', () => {
    assert.deepEqual(evaluateVerificationPlan(inputFor('INSTALL-TOOLCHAIN.md')).required_checks, []);
  });
});

it('propagates recorded-only and transitive consumers through the actual collector and OPA', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-impact-'));
  const { source, indirect, unit, browser } = fixture;
  const write = (file: string, data: string) => {
    const dest = path.join(cwd, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
    fs.utimesSync(dest, 1, 1);
  };
  try {
    write('package.json', '{"name":"impact-fixture","private":true}');
    write('nx.json', '{"neverConnectToCloud":true,"analytics":false}');
    write('src/project.json', '{"name":"fixture"}');
    write('tsconfig.json', '{}');
    write('package-lock.json', '{"lockfileVersion":3,"packages":{}}');
    write('vitest.config.ts', 'export default {}');
    write('.dependency-cruiser.cjs', 'module.exports={forbidden:[],options:{tsPreCompilationDeps:true}}');
    write(source, 'export const asset=1;');
    write(indirect, "export {asset} from './registry';");
    write(browser, "import '../../src/game/view/loader';");
    write(unit, '// No static import. Only the recording connects this test.');
    const cache = 'node_modules/.vite/vitest/local/dependencies.json';
    const record = (deps: number[], at = 2000) =>
      write(
        cache,
        JSON.stringify({
          version: 2,
          projects: {
            local: {
              modules: ['vitest.config.ts', source],
              config: { at, deps: [0] },
              files: { [unit]: { at, deps } },
            },
          },
        }),
      );
    record([1]);
    fs.symlinkSync(path.resolve('node_modules/.bin'), path.join(cwd, 'node_modules/.bin'), 'junction');
    fs.mkdirSync(path.join(cwd, '.tools'));
    fs.symlinkSync(path.resolve('.tools/nx'), path.join(cwd, '.tools/nx'), 'junction');
    const input = buildImpactInput({ cwd, files: [source] });
    const plan = evaluateVerificationPlan(input);
    assert.deepEqual(plan.evidence_freshness, {
      fresh: true,
      complete: true,
      missing_tools: [],
      stale_sources: [],
    });
    assert.deepEqual(plan.required_checks, fixture.expected);
    assert.ok(
      plan.supporting_evidence.some(
        (e) => e.kind === 'vitest_recorded_dependencies' && e.paths?.includes(unit),
      ),
    );
    assert.ok(input.static_dependency_paths.some((e) => e.from === browser && e.to === indirect));
    const staticOnly = evaluateVerificationPlan({ ...input, recorded_test_dependencies: [] });
    assert.ok(!staticOnly.required_checks.includes('unit_tests'));
    const example = input.static_dependency_paths[0];
    assert.ok(example);
    const transitive = evaluateVerificationPlan({
      ...input,
      changed_files: [source],
      static_dependency_paths: [...input.static_dependency_paths, { ...example, from: unit, to: indirect }],
      recorded_test_dependencies: [],
    });
    assert.ok(transitive.required_checks.includes('unit_tests'));
    assert.throws(() => validatePlan({ ...plan, required_checks: ['sh'] }));
    assert.throws(() => validatePlan({ ...plan, permitted: 'yes' }));
    assert.throws(() => validatePlan({ ...plan, required_checks: [] }));
    assert.throws(() => validatePlan({ ...plan, required_checks: ['unit_tests', 'unit_tests'] }));
    assert.throws(() => validatePlan({ ...plan, extra: true }));
    write('openspec/changes/registry/verification.md', `| Registry lookup | ${unit} | fixture | pending |\n`);
    record([1], 500);
    const stale = buildImpactInput({ cwd, files: [source] });
    const fallback = evaluateVerificationPlan(stale);
    assert.equal(fallback.impact_classification, 'incomplete_analysis');
    assert.ok(fallback.required_checks.includes('spec_trace'));
    assert.ok(fallback.supporting_evidence.some((e) => e.kind === 'openspec_scenario'));
    record([42]);
    assert.equal(collectVitestRecordedDeps(cwd, [source]).available, false);
    write(cache, '{"version":1}');
    assert.equal(collectVitestRecordedDeps(cwd, [source]).available, false);
    record([1]);
    write('tests/unit/extra.test.ts', '');
    assert.equal(collectVitestRecordedDeps(cwd, [source]).available, false);
    fs.unlinkSync(path.join(cwd, cache));
    const cold = buildImpactInput({ cwd, files: [source] });
    assert.equal(cold.evidence_complete, false);
    assert.ok(cold.execution_context.missing_tools.includes('vitest_recorded_deps'));
    assert.ok(evaluateVerificationPlan(cold).required_checks.includes('unit_tests'));
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}, 90000);
