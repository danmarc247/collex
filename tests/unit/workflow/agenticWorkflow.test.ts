import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, it, vi } from 'vitest';
import {
  importOpenSpecChange,
  listAllBeads,
  reconcileOpenSpecChange,
} from '../../../scripts/spec-beads-bridge';
import { checkVerificationTrace } from '../../../scripts/spec-trace-check';

function run(cmd: string, args: string[], cwd: string): string {
  return execFileSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function parseJson<T>(raw: string): T {
  const trimmed = raw.trim();
  const b = trimmed.indexOf('[');
  const o = trimmed.indexOf('{');
  const idx = b !== -1 && (o === -1 || b < o) ? b : o;
  assert.notEqual(idx, -1, `Expected JSON output, got: ${trimmed}`);
  return JSON.parse(trimmed.slice(idx)) as T;
}

describe('OpenSpec + Beads + Superpowers isolated workflow integration (14 scenarios)', () => {
  const CHANGE = 'sample-feature';
  let tmpRoot = '';
  let repoDir = '';
  let worktreeDir = '';
  let epicId = '';
  let task11Id = '';
  let task12Id = '';
  let task21Id = '';
  let task12SubId = '';

  beforeAll(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-agentic-test-'));
    repoDir = path.join(tmpRoot, 'repo');
    fs.mkdirSync(repoDir, { recursive: true });

    // Git and Beads can override cwd through inherited environment variables.
    // Isolate both direct commands and subprocesses launched by the bridge.
    for (const key of Object.keys(process.env)) {
      if (/^(GIT|BEADS|BD)_/i.test(key)) vi.stubEnv(key, undefined);
    }
    vi.stubEnv('HOME', tmpRoot);
    vi.stubEnv('XDG_CONFIG_HOME', path.join(tmpRoot, 'config'));
    run('git', ['init', '-b', 'main'], repoDir);
    assert.equal(
      fs.realpathSync(run('git', ['rev-parse', '--absolute-git-dir'], repoDir).trim()),
      fs.realpathSync(path.join(repoDir, '.git')),
    );
    run('git', ['config', 'user.name', 'Test Coordinator'], repoDir);
    run('git', ['config', 'user.email', 'coordinator@example.test'], repoDir);

    const changeDir = path.join(repoDir, 'openspec', 'changes', CHANGE);
    fs.mkdirSync(path.join(changeDir, 'specs', 'sample'), { recursive: true });
    fs.writeFileSync(
      path.join(changeDir, 'proposal.md'),
      '# Sample Feature\n\nMinimal isolated fixture change.\n',
    );
    fs.writeFileSync(path.join(changeDir, 'design.md'), '# Design\n\nIsolated fixture design.\n');
    fs.writeFileSync(
      path.join(changeDir, 'specs', 'sample', 'spec.md'),
      '## ADDED Requirements\n\n### Requirement: Sample\nThe sample SHALL work.\n',
    );
    fs.writeFileSync(
      path.join(changeDir, 'tasks.md'),
      [
        '## 1. Core',
        '- [ ] 1.1 Build core module',
        '- [ ] 1.2 Build independent helper',
        '',
        '## 2. Integration',
        '- [ ] 2.1 Wire core and helper (depends: 1.1, 1.2)',
        '',
      ].join('\n'),
    );

    run('git', ['add', '.'], repoDir);
    run('git', ['commit', '-m', 'Initial fixture'], repoDir);

    run('bd', ['init', '--prefix', 'tst', '--quiet'], repoDir);
  }, 60_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    if (tmpRoot && fs.existsSync(tmpRoot)) {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('1 & 2. Imports a sample OpenSpec change and creates the expected Beads hierarchy', () => {
    const dry = importOpenSpecChange(CHANGE, { cwd: repoDir, dryRun: true, actor: 'coordinator' });
    assert.equal(dry.dryRun, true);
    assert.equal(dry.epicCreated, true);
    assert.equal(dry.createdTasks.length, 3);
    assert.equal(listAllBeads({ cwd: repoDir }).length, 0);

    const res = importOpenSpecChange(CHANGE, { cwd: repoDir, actor: 'coordinator' });
    assert.equal(res.epicCreated, true);
    assert.ok(res.epicId);
    assert.equal(res.createdTasks.length, 3);
    assert.equal(res.reusedTasks.length, 0);
    assert.equal(res.wiredDependencies.length, 2);

    epicId = res.epicId;
    task11Id = res.createdTasks.find((t) => t.taskId === '1.1')?.beadId ?? '';
    task12Id = res.createdTasks.find((t) => t.taskId === '1.2')?.beadId ?? '';
    task21Id = res.createdTasks.find((t) => t.taskId === '2.1')?.beadId ?? '';
    assert.ok(task11Id && task12Id && task21Id);

    const all = listAllBeads({ cwd: repoDir });
    assert.equal(all.length, 4);
    const epic = all.find((i) => i.id === epicId);
    assert.equal(epic?.issue_type, 'epic');
    assert.equal(epic?.spec_id, `openspec:${CHANGE}`);
    const t11 = all.find((i) => i.id === task11Id);
    assert.equal(t11?.spec_id, `openspec:${CHANGE}#1.1`);
  });

  it('3. Repeats the import and confirms zero duplicate issues', () => {
    const res = importOpenSpecChange(CHANGE, { cwd: repoDir, actor: 'coordinator' });
    assert.equal(res.epicCreated, false);
    assert.equal(res.epicId, epicId);
    assert.equal(res.createdTasks.length, 0);
    assert.equal(res.reusedTasks.length, 3);
    assert.equal(listAllBeads({ cwd: repoDir }).length, 4);
  });

  it('4, 5 & 8. Verifies blocking dependencies, independent ready discovery, and blocked tasks stay unavailable', () => {
    const readyRaw = run('bd', ['ready', '--json'], repoDir);
    const ready = parseJson<Array<{ id: string }>>(readyRaw);
    const readyIds = new Set(ready.map((r) => r.id));

    assert.equal(readyIds.has(task11Id), true, '1.1 should be ready');
    assert.equal(readyIds.has(task12Id), true, '1.2 should be ready');
    assert.equal(readyIds.has(task21Id), false, '2.1 must remain blocked while 1.1 & 1.2 are open');
  });

  it('6. Verifies atomic claim behavior with distinct actors', () => {
    run('bd', ['update', task11Id, '--claim', '--actor', 'worker-alpha'], repoDir);

    // Competing actor cannot claim an already-claimed issue
    assert.throws(() => {
      run('bd', ['update', task11Id, '--claim', '--actor', 'worker-beta'], repoDir);
    });

    // Same actor re-claiming is idempotent
    run('bd', ['update', task11Id, '--claim', '--actor', 'worker-alpha'], repoDir);
  });

  it('7. Verifies shared Beads visibility across Git worktrees', () => {
    worktreeDir = path.join(tmpRoot, 'wt-worker-alpha');
    run('git', ['worktree', 'add', '-b', 'feat/task-1-1', worktreeDir], repoDir);

    const wtIssues = listAllBeads({ cwd: worktreeDir });
    const wtTask11 = wtIssues.find((i) => i.id === task11Id);
    assert.ok(wtTask11, 'Worktree must see shared Beads database');
    assert.equal(wtTask11.status, 'in_progress');
  });

  it('9. Verifies partial completion reconciliation keeps deliverable unchecked', () => {
    // Add a second Beads subtask mapped to deliverable 1.2 to test multi-bead partial completion
    const subOut = run(
      'bd',
      [
        'create',
        '--title',
        '[sample-feature 1.2] Follow-up edge cases',
        '--type',
        'task',
        '--parent',
        epicId,
        '--spec-id',
        `openspec:${CHANGE}#1.2`,
        '--metadata',
        JSON.stringify({ openspec_change: CHANGE, openspec_kind: 'task', openspec_task: '1.2' }),
        '--json',
      ],
      repoDir,
    );
    task12SubId = parseJson<{ id: string }>(subOut).id;

    // Close only the first Bead for 1.2 with verified flags; second remains open
    run(
      'bd',
      [
        'update',
        task12Id,
        '--set-metadata',
        'integration_verified=true',
        '--set-metadata',
        'acceptance_verified=true',
      ],
      repoDir,
    );
    run('bd', ['close', task12Id], repoDir);

    const rec = reconcileOpenSpecChange(CHANGE, { cwd: repoDir });
    const item12 = rec.items.find((i) => i.taskId === '1.2');
    assert.equal(item12?.nextChecked, false);
    assert.equal(item12?.beadIds.length, 2);
    const tasksMd = fs.readFileSync(path.join(repoDir, 'openspec', 'changes', CHANGE, 'tasks.md'), 'utf8');
    assert.match(tasksMd, /- \[ \] 1\.2 Build independent helper/);
  });

  it('13. Verifies a failed integration cannot mark work complete', () => {
    run(
      'bd',
      [
        'update',
        task11Id,
        '--set-metadata',
        'integration_verified=false',
        '--set-metadata',
        'acceptance_verified=true',
      ],
      repoDir,
    );
    run('bd', ['close', task11Id, '--actor', 'worker-alpha'], repoDir);

    const rec = reconcileOpenSpecChange(CHANGE, { cwd: repoDir });
    const item11 = rec.items.find((i) => i.taskId === '1.1');
    assert.equal(item11?.nextChecked, false);
    assert.match(item11?.reason ?? '', /integration failed/i);
  });

  it('10 & 14. Verifies completed deliverable reconciliation and idempotent repeated reconciliation', () => {
    run(
      'bd',
      [
        'update',
        task11Id,
        '--set-metadata',
        'integration_verified=true',
        '--set-metadata',
        'acceptance_verified=true',
      ],
      repoDir,
    );
    run(
      'bd',
      [
        'update',
        task12SubId,
        '--set-metadata',
        'integration_verified=true',
        '--set-metadata',
        'acceptance_verified=true',
      ],
      repoDir,
    );
    run('bd', ['close', task12SubId], repoDir);

    const rec1 = reconcileOpenSpecChange(CHANGE, { cwd: repoDir });
    assert.equal(rec1.changed, true);
    assert.equal(rec1.items.find((i) => i.taskId === '1.1')?.nextChecked, true);
    assert.equal(rec1.items.find((i) => i.taskId === '1.2')?.nextChecked, true);
    assert.equal(rec1.items.find((i) => i.taskId === '2.1')?.nextChecked, false);

    // Deliverable 2.1 should now be unblocked in bd ready!
    const readyIds = new Set(
      parseJson<Array<{ id: string }>>(run('bd', ['ready', '--json'], repoDir)).map((r) => r.id),
    );
    assert.equal(readyIds.has(task21Id), true, '2.1 should unblock after 1.1 & 1.2 close');

    // Scenario 14: repeated reconciliation produces zero changes
    const tasksPath = path.join(repoDir, 'openspec', 'changes', CHANGE, 'tasks.md');
    const before = fs.readFileSync(tasksPath, 'utf8');
    const rec2 = reconcileOpenSpecChange(CHANGE, { cwd: repoDir });
    const after = fs.readFileSync(tasksPath, 'utf8');
    assert.equal(rec2.changed, false);
    assert.equal(after, before);
  });

  it('11. Verifies reopening and invalidation unticks previously checked deliverable', () => {
    run('bd', ['reopen', task11Id], repoDir);
    const rec = reconcileOpenSpecChange(CHANGE, { cwd: repoDir });
    assert.equal(rec.changed, true);
    assert.equal(rec.items.find((i) => i.taskId === '1.1')?.nextChecked, false);

    const tasksMd = fs.readFileSync(path.join(repoDir, 'openspec', 'changes', CHANGE, 'tasks.md'), 'utf8');
    assert.match(tasksMd, /- \[ \] 1\.1 Build core module/);
  });

  it('12. Verifies changed specifications import only new deliverables without duplicating existing ones', () => {
    const tasksPath = path.join(repoDir, 'openspec', 'changes', CHANGE, 'tasks.md');
    fs.appendFileSync(tasksPath, '- [ ] 2.2 Add post-integration telemetry check (depends: 2.1)\n');

    const res = importOpenSpecChange(CHANGE, { cwd: repoDir, actor: 'coordinator' });
    assert.equal(res.epicCreated, false);
    assert.equal(res.reusedTasks.length, 3);
    assert.equal(res.createdTasks.length, 1);
    assert.equal(res.createdTasks[0]?.taskId, '2.2');
    assert.equal(
      res.wiredDependencies.some((d) => d.taskId === '2.2' && d.dependsOnTaskId === '2.1'),
      true,
    );
  });

  it('15. Verifies scenario-to-test traceability (valid, missing file, and skipped evidence rejected)', () => {
    const testFile = path.join(repoDir, 'tests', 'sample.test.ts');
    fs.mkdirSync(path.dirname(testFile), { recursive: true });
    fs.writeFileSync(testFile, 'export const ok = true;\n');

    const verifPath = path.join(repoDir, 'openspec', 'changes', CHANGE, 'verification.md');
    fs.writeFileSync(
      verifPath,
      [
        '| Scenario | Verification | Bead | Evidence |',
        '|---|---|---|---|',
        `| S-001 | tests/sample.test.ts | ${task11Id} | CI pass |`,
        '',
      ].join('\n'),
    );
    const okRes = checkVerificationTrace(CHANGE, repoDir);
    assert.equal(okRes.exists, true);
    assert.equal(okRes.rows.length, 1);
    assert.equal(okRes.errors.length, 0);

    fs.appendFileSync(verifPath, `| S-002 | tests/does-not-exist.test.ts | ${task12Id} | skipped |\n`);
    const badRes = checkVerificationTrace(CHANGE, repoDir);
    assert.equal(badRes.errors.length, 2);
  });

  it('16. Verifies Beads gate check and stale-lease reclaim commands run cleanly in isolated repo', () => {
    const gateOut = run('bd', ['gate', 'check', '--dry-run'], repoDir);
    assert.match(gateOut, /No open gates found|gate/i);

    const reclaimOut = run('bd', ['reclaim', '--older-than', '24h'], repoDir);
    assert.equal(typeof reclaimOut, 'string');
  });

  it('17. Verifies preserveChecked (plan sync default) never unticks finished [x] tasks in tasks.md', () => {
    const tasksPath = path.join(repoDir, 'openspec', 'changes', CHANGE, 'tasks.md');
    // Manually tick 1.1 (whose linked bead was reopened in test 11) and leave 2.1 unchecked.
    const before = fs
      .readFileSync(tasksPath, 'utf8')
      .replace('- [ ] 1.1 Build core module', '- [x] 1.1 Build core module');
    fs.writeFileSync(tasksPath, before, 'utf8');

    const rec = reconcileOpenSpecChange(CHANGE, { cwd: repoDir, preserveChecked: true });
    const item11 = rec.items.find((i) => i.taskId === '1.1');
    assert.equal(item11?.previousChecked, true);
    assert.equal(item11?.nextChecked, true);
    assert.match(item11?.reason ?? '', /preserved existing \[x\]/i);

    const after = fs.readFileSync(tasksPath, 'utf8');
    assert.match(after, /- \[x\] 1\.1 Build core module/);
  });
});
