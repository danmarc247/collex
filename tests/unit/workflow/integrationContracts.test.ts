import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'vitest';
import { compareChecks } from '../../../scripts/observe-ci';
import { resolveChange } from '../../../scripts/spec-beads-bridge';
import { checkVerificationTrace } from '../../../scripts/spec-trace-check';

it('uses the original legacy epic and primary task across both bridge entry points', () => {
  const legacy = { id: 'a-b', title: 'old', status: 'open', issue_type: 'epic', metadata: { change: 'x' } };
  const resolved = resolveChange('x', [
    legacy,
    { ...legacy, id: 'a-b.1.1', title: '1.1 original' },
    { ...legacy, id: 'a-b.1.1.1', title: '1.1 execute: original' },
  ]);
  assert.equal(resolved.epic?.id, 'a-b');
  assert.deepEqual(
    resolved.tasks.get('1.1')?.map((x) => x.id),
    ['a-b.1.1'],
  );
  assert.throws(
    () => resolveChange('x', [legacy, { ...legacy, id: 'a-c', spec_id: 'openspec:x' }]),
    /ambiguous/i,
  );
});
it('reports missing scenarios and refuses failed and unverified evidence', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-'));
  try {
    const dir = path.join(cwd, 'openspec/changes/sample');
    fs.mkdirSync(path.join(dir, 'specs/demo'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'specs/demo/spec.md'),
      '#### Scenario: Example\n#### Scenario: Missing\n',
    );
    assert.ok(checkVerificationTrace('sample', cwd).gaps.length);
    fs.writeFileSync(
      path.join(dir, 'verification.md'),
      '| Example | engineering/policies/test.rego | x-1 | failed |\n| Missing | | | |',
    );
    const r = checkVerificationTrace('sample', cwd);
    assert.equal(r.errors.length, 3);
    assert.ok(r.gaps.some((x) => x.includes('Missing')));
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});
it('distinguishes missed failures from unobserved checks and extra passes', () => {
  const result = compareChecks(
    ['build', 'unit_tests'],
    [
      { id: 'build', status: 'passed', durationMs: 25 },
      { id: 'lint', status: 'failed', durationMs: 20 },
      { id: 'typecheck', status: 'passed', durationMs: 5 },
    ],
  );
  assert.deepEqual(result.unobserved, ['unit_tests']);
  assert.deepEqual(result.missedFailures, ['lint']);
  assert.deepEqual(result.additionalPasses, ['typecheck']);
});
