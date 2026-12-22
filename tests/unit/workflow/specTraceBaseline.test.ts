import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, it } from 'vitest';
import {
  buildTraceBaseline,
  checkVerificationTrace,
  compareWithBaseline,
  extractScenarioIdAndTitle,
  TRACE_ISSUE_CATEGORIES,
  type TraceBaseline,
  type TraceIssueCategory,
} from '../../../scripts/spec-trace-check';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const TRACE_SCRIPT = path.join(REPO_ROOT, 'scripts', 'spec-trace-check.ts');

function runTraceCli(
  args: string[],
  cwd: string,
): { status: number | null; stdout: string; stderr: string; json: Record<string, unknown> } {
  const res = spawnSync(process.execPath, [TRACE_SCRIPT, ...args], {
    cwd,
    encoding: 'utf8',
  });
  const stdout = res.stdout ?? '';
  const stderr = res.stderr ?? '';
  const json = JSON.parse(stdout) as Record<string, unknown>;
  return { status: res.status, stdout, stderr, json };
}

function writeFile(root: string, relPath: string, content: string): void {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

describe('P0 Evidence Baseline & Traceability Hygiene', () => {
  const tmpDirs: string[] = [];

  function makeWorkspace(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-trace-baseline-'));
    tmpDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tmpDirs.length > 0) {
      const dir = tmpDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('categorizes all traceability error and gap types deterministically and emits valid JSON on non-zero exit', () => {
    const cwd = makeWorkspace();
    writeFile(cwd, 'tests/valid.test.ts', 'export const ok = true;\n');

    // Change 1: missing verification.md
    writeFile(
      cwd,
      'openspec/changes/alpha-no-verif/specs/alpha/spec.md',
      [
        '## ADDED Requirements',
        '### Requirement: Alpha',
        'Alpha SHALL work.',
        '#### Scenario: Alpha works',
        '- **WHEN** invoked',
        '- **THEN** it succeeds',
        '',
      ].join('\n'),
    );

    // Change 2: exercises missing_test_file, malformed_evidence, failed_or_skipped_evidence,
    // manual_verification_pending, unmatched_scenario, missing_scenario_row, plus valid rows.
    writeFile(
      cwd,
      'openspec/changes/beta-mixed/specs/beta/spec.md',
      [
        '## ADDED Requirements',
        '### Requirement: Beta',
        'Beta SHALL cover every category.',
        '#### Scenario: Valid Automated',
        '#### Scenario: Valid Manual',
        '#### Scenario: Missing File Case',
        '#### Scenario: Malformed Evidence Case',
        '#### Scenario: Failed Evidence Case',
        '#### Scenario: Manual Pending Case',
        '#### Scenario: Missing Row Case',
        '',
      ].join('\n'),
    );

    writeFile(
      cwd,
      'openspec/changes/beta-mixed/verification.md',
      [
        '| Scenario | Verification | Bead | Evidence |',
        '| --- | --- | --- | --- |',
        '| Valid Automated | `tests/valid.test.ts` | Collex-1 | passed 2026-12-20 |',
        '| Valid Manual | manual visual inspection | Collex-2 | approved 2026-12-20 |',
        '| Missing File Case | `tests/nope.test.ts` | Collex-3 | passed 2026-12-20 |',
        '| Malformed Evidence Case | `tests/valid.test.ts` | Collex-4 | pending |',
        '| Failed Evidence Case | `tests/valid.test.ts` | Collex-5 | failed 2026-12-20 |',
        '| Manual Pending Case | manual owner sign-off | Collex-6 | manual_required |',
        '| Ghost Scenario | `tests/valid.test.ts` | Collex-7 | passed 2026-12-20 |',
        '| Incomplete Row | | | |',
        '',
      ].join('\n'),
    );

    const alpha = checkVerificationTrace('alpha-no-verif', cwd);
    assert.equal(alpha.categoryCounts.missing_verification_file, 1);

    const beta = checkVerificationTrace('beta-mixed', cwd);
    assert.equal(beta.categoryCounts.missing_test_file, 1);
    assert.equal(beta.categoryCounts.failed_or_skipped_evidence, 1);
    assert.equal(beta.categoryCounts.manual_verification_pending, 1);
    assert.equal(beta.categoryCounts.unmatched_scenario, 1);
    assert.equal(beta.categoryCounts.missing_scenario_row, 1);
    // Malformed Evidence Case + Incomplete Row = 2
    assert.equal(beta.categoryCounts.malformed_evidence, 2);

    // CLI emits valid JSON with per-category counts even when exiting non-zero
    const cli = runTraceCli(['--all'], cwd);
    assert.equal(cli.status, 1);
    const counts = cli.json.categoryCounts as Record<TraceIssueCategory, number>;
    for (const cat of TRACE_ISSUE_CATEGORIES) {
      assert.equal(typeof counts[cat], 'number');
    }
    assert.equal(counts.missing_verification_file, 1);
    assert.equal(counts.missing_test_file, 1);
    assert.equal(counts.failed_or_skipped_evidence, 1);
    assert.equal(counts.manual_verification_pending, 1);
    assert.equal(counts.unmatched_scenario, 1);
    assert.equal(counts.missing_scenario_row, 1);
    assert.equal(counts.malformed_evidence, 2);
  });

  it('separates inherited baseline gaps from new regressions and tracks resolved items', () => {
    const cwd = makeWorkspace();
    writeFile(cwd, 'tests/ok.test.ts', 'export const ok = true;\n');

    // Inherited change with a missing_verification_file gap and another with malformed_evidence
    writeFile(cwd, 'openspec/changes/legacy-gap/specs/legacy/spec.md', '#### Scenario: Legacy behavior\n');
    writeFile(
      cwd,
      'openspec/changes/active-change/specs/active/spec.md',
      '#### Scenario: Existing scenario\n',
    );
    writeFile(
      cwd,
      'openspec/changes/active-change/verification.md',
      [
        '| Scenario | Verification | Bead | Evidence |',
        '| --- | --- | --- | --- |',
        '| Existing scenario | `tests/ok.test.ts` | Collex-10 | pending |',
        '',
      ].join('\n'),
    );

    // Generate baseline via --update-baseline
    const updateRes = runTraceCli(['--all', '--update-baseline'], cwd);
    assert.equal(updateRes.status, 0);
    const baselinePath = path.join(cwd, 'engineering', 'evidence', 'trace-baseline.json');
    assert.equal(fs.existsSync(baselinePath), true);

    const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8')) as TraceBaseline;
    assert.equal(baseline.schema_version, 1);
    assert.equal(typeof baseline.recorded_at, 'string');
    assert.deepEqual([...baseline.entries].sort(), baseline.entries);
    assert.equal(baseline.entries.length, 2);
    assert.equal(baseline.categories.missing_verification_file, 1);
    assert.equal(baseline.categories.malformed_evidence, 1);

    // Inherited-only run exits 0 with newRegressions: []
    const inheritedRun = runTraceCli(['--all', '--baseline'], cwd);
    assert.equal(inheritedRun.status, 0);
    assert.equal(inheritedRun.json.inheritedCount, 2);
    assert.deepEqual(inheritedRun.json.newRegressions, []);
    assert.deepEqual(inheritedRun.json.resolvedSinceBaseline, []);

    // Adding a newly broken scenario causes non-zero exit and populates newRegressions
    writeFile(
      cwd,
      'openspec/changes/active-change/specs/active/spec.md',
      ['#### Scenario: Existing scenario', '#### Scenario: Newly added unverified scenario', ''].join('\n'),
    );
    const regressedRun = runTraceCli(['--all', '--baseline'], cwd);
    assert.equal(regressedRun.status, 1);
    assert.equal(regressedRun.json.inheritedCount, 2);
    const newRegressions = regressedRun.json.newRegressions as string[];
    assert.equal(newRegressions.length, 1);
    assert.match(newRegressions[0] ?? '', /missing_scenario_row.*Newly added unverified scenario/);

    // Fixing both the new scenario and an inherited gap exits 0 and reports resolvedSinceBaseline
    writeFile(
      cwd,
      'openspec/changes/active-change/verification.md',
      [
        '| Scenario | Verification | Bead | Evidence |',
        '| --- | --- | --- | --- |',
        '| Existing scenario | `tests/ok.test.ts` | Collex-10 | passed 2026-12-20 |',
        '| Newly added unverified scenario | `tests/ok.test.ts` | Collex-11 | passed 2026-12-20 |',
        '',
      ].join('\n'),
    );
    const resolvedRun = runTraceCli(['--all', '--baseline'], cwd);
    assert.equal(resolvedRun.status, 0);
    assert.equal(resolvedRun.json.inheritedCount, 1);
    assert.deepEqual(resolvedRun.json.newRegressions, []);
    const resolved = resolvedRun.json.resolvedSinceBaseline as string[];
    assert.equal(resolved.length, 1);
    assert.match(resolved[0] ?? '', /active-change\|malformed_evidence/);

    // Programmatic baseline helpers remain consistent
    const activeReport = checkVerificationTrace('active-change', cwd);
    const programmaticBaseline = buildTraceBaseline(activeReport.issues, '2026-12-20T00:00:00.000Z');
    const diff = compareWithBaseline(activeReport.issues, programmaticBaseline, 'mem');
    assert.deepEqual(diff.newRegressions, []);
    assert.deepEqual(diff.resolvedSinceBaseline, []);
  });

  it('accepts another number of scenarios in a change whose missing verification is already recorded', () => {
    const cwd = makeWorkspace();
    const spec = 'openspec/changes/two-sessions/specs/thing/spec.md';
    const scenario = (n: number) => `#### Scenario: Case ${n}\n- **WHEN** a\n- **THEN** b\n\n`;
    const head = '## ADDED Requirements\n\n### Requirement: Thing\nIt SHALL work.\n\n';
    writeFile(cwd, spec, head + scenario(1));
    const before = checkVerificationTrace('two-sessions', cwd);
    const baseline = buildTraceBaseline(before.issues);
    assert.equal(baseline.entries.length, 1);

    writeFile(cwd, spec, head + scenario(1) + scenario(2));
    const after = checkVerificationTrace('two-sessions', cwd);
    const diff = compareWithBaseline(after.issues, baseline, 'mem');
    assert.deepEqual(diff.newRegressions, []);
    assert.deepEqual(diff.resolvedSinceBaseline, []);

    // Baselines recorded before this rule still carry the number in the key.
    const old = {
      ...baseline,
      entries: ['two-sessions|missing_verification_file|two-sessions: missing verification.md (7 scenarios)'],
    };
    assert.deepEqual(compareWithBaseline(after.issues, old, 'mem').newRegressions, []);
  });

  it('matches renamed scenario headings via stable scenario IDs without missing or unmatched gaps', () => {
    const cwd = makeWorkspace();
    writeFile(cwd, 'tests/rating.test.ts', 'export const ok = true;\n');

    // Verify extractor handles both HTML comment and bracket syntax
    assert.deepEqual(
      extractScenarioIdAndTitle('[id: rating.stillness.threshold] Stillness triggers rating'),
      {
        id: 'rating.stillness.threshold',
        title: 'Stillness triggers rating',
      },
    );
    assert.deepEqual(
      extractScenarioIdAndTitle('Stillness triggers rating <!-- scenario-id: rating.stillness.threshold -->'),
      {
        id: 'rating.stillness.threshold',
        title: 'Stillness triggers rating',
      },
    );

    // Spec uses comment-before, comment-after, and [id: ...] heading formats with RENAMED prose
    writeFile(
      cwd,
      'openspec/changes/stable-ids/specs/rating/spec.md',
      [
        '## ADDED Requirements',
        '### Requirement: Rating stillness',
        'Stillness SHALL be measured deterministically.',
        '',
        '<!-- scenario-id: rating.stillness.before -->',
        '#### Scenario: Completely renamed heading with comment before',
        '- **WHEN** actor stands still',
        '- **THEN** stillness increments',
        '',
        '#### Scenario: Completely renamed heading with comment after',
        '<!-- scenario-id: rating.stillness.after -->',
        '- **WHEN** actor moves',
        '- **THEN** stillness resets',
        '',
        '#### Scenario: [id: rating.stillness.bracket] Completely renamed bracket heading',
        '- **WHEN** threshold is reached',
        '- **THEN** promotion fires',
        '',
      ].join('\n'),
    );

    // verification.md retains OLD prose titles alongside stable IDs (bracket, comment, and bare ID)
    writeFile(
      cwd,
      'openspec/changes/stable-ids/verification.md',
      [
        '| Scenario | Verification | Bead | Evidence |',
        '| --- | --- | --- | --- |',
        '| [id: rating.stillness.before] Original prose title A | `tests/rating.test.ts` | Collex-21 | passed 2026-12-20 |',
        '| Original prose title B <!-- scenario-id: rating.stillness.after --> | `tests/rating.test.ts` | Collex-22 | passed 2026-12-20 |',
        '| rating.stillness.bracket | `tests/rating.test.ts` | Collex-23 | passed 2026-12-20 |',
        '',
      ].join('\n'),
    );

    const res = checkVerificationTrace('stable-ids', cwd);
    assert.equal(res.errors.length, 0);
    assert.equal(res.gaps.length, 0);
    assert.equal(res.categoryCounts.missing_scenario_row, 0);
    assert.equal(res.categoryCounts.unmatched_scenario, 0);
    assert.deepEqual(
      res.rows.map((r) => r.scenarioId),
      ['rating.stillness.before', 'rating.stillness.after', 'rating.stillness.bracket'],
    );
  });
});
