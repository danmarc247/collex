import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type EvidenceRecord,
  evaluateAcceptanceViaOpa,
  explainEvidence,
  reconcileChangeEvidence,
} from '../../../scripts/evidence-reconcile.ts';
import type { BeadsIssue } from '../../../scripts/spec-beads-bridge.ts';

const tmpDirs: string[] = [];

function makeFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-accrec-'));
  tmpDirs.push(dir);
  return dir;
}

function writeFile(root: string, rel: string, content: string): void {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function passingEvidence(overrides: Partial<EvidenceRecord> = {}): EvidenceRecord {
  return {
    schema_version: '1.0.0',
    change: 'p4-demo',
    git_head: '089070d',
    recorded_at: '2026-12-20T22:00:00Z',
    covered_files: ['src/sim/tuning/index.ts'],
    checks: [{ check_id: 'unit_tests', status: 'passed', command: 'npm test', duration_ms: 310 }],
    scenarios: [
      {
        scenario: 'Stillness friction threshold verified',
        verification_target: 'tests/unit/sim/rating.test.ts',
        status: 'passed',
        task_id: '1.1',
      },
    ],
    ...overrides,
  };
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('OPA-driven acceptance reconciliation (P4)', () => {
  it('evaluates all acceptance verdicts deterministically via OPA', () => {
    const verified = evaluateAcceptanceViaOpa({
      beads: [{ id: 'Collex-ll36.1', status: 'closed' }],
      evidence_present: true,
      integration_valid: true,
      checks: [{ check_id: 'unit_tests', status: 'passed' }],
      claims: [{ id: 'rating.friction.maximum', state: 'verified' }],
    });
    expect(verified.accepted).toBe(true);
    expect(verified.verdict).toBe('verified');
    expect(verified.proposed_action).toBe('accept');

    const failed = evaluateAcceptanceViaOpa({
      beads: [{ id: 'Collex-ll36.1', status: 'closed' }],
      evidence_present: true,
      integration_valid: false,
      checks: [{ check_id: 'unit_tests', status: 'failed' }],
      claims: [{ id: 'rating.stillness.threshold', state: 'failed' }],
    });
    expect(failed.accepted).toBe(false);
    expect(failed.verdict).toBe('failed');
    expect(failed.proposed_action).toBe('fix_failed_checks');

    const missing = evaluateAcceptanceViaOpa({
      beads: [{ id: 'Collex-ll36.1', status: 'closed' }],
      evidence_present: false,
      integration_valid: false,
    });
    expect(missing.accepted).toBe(false);
    expect(missing.verdict).toBe('missing_evidence');
    expect(missing.proposed_action).toBe('collect_evidence');

    const openBeads = evaluateAcceptanceViaOpa({
      beads: [{ id: 'Collex-ll36.1', status: 'in_progress' }],
      evidence_present: true,
      integration_valid: true,
      checks: [{ check_id: 'unit_tests', status: 'passed' }],
      claims: [{ id: 'rating.friction.maximum', state: 'verified' }],
    });
    expect(openBeads.accepted).toBe(false);
    expect(openBeads.verdict).toBe('open_beads');
    expect(openBeads.proposed_action).toBe('complete_open_beads');
  });

  it('blocks autonomous acceptance when a manual_required approval is missing even if automated tests pass', () => {
    const root = makeFixture();
    const tasksRel = 'openspec/changes/p4-demo/tasks.md';
    writeFile(root, tasksRel, '# Tasks\n\n- [ ] 1.1 Tune stillness threshold\n');

    const beads: BeadsIssue[] = [
      { id: 'Collex-p4', title: 'OpenSpec: p4-demo', status: 'open', spec_id: 'openspec:p4-demo' },
      {
        id: 'Collex-p4.1',
        title: '1.1 Tune stillness threshold',
        status: 'closed',
        spec_id: 'openspec:p4-demo#1.1',
      },
    ];

    const blocked = reconcileChangeEvidence('p4-demo', {
      cwd: root,
      dryRun: false,
      evidence: passingEvidence(),
      beads,
      changedSinceHead: [],
      semanticEdges: [],
      claims: [
        { id: 'rating.friction.maximum', state: 'verified', task_id: '1.1' },
        { id: 'balance.stillness.signoff', state: 'manual_required', approved: false, task_id: '1.1' },
      ],
    });

    expect(blocked.changed).toBe(false);
    expect(blocked.items[0]?.nextChecked).toBe(false);
    expect(blocked.items[0]?.verdict).toBe('manual_required');
    expect(blocked.items[0]?.proposedAction).toBe('await_human_approval');
    expect(blocked.items[0]?.decision?.missing_approvals).toEqual(['balance.stillness.signoff']);
    expect(fs.readFileSync(path.join(root, tasksRel), 'utf8')).toContain('- [ ] 1.1');

    const approved = reconcileChangeEvidence('p4-demo', {
      cwd: root,
      dryRun: false,
      evidence: passingEvidence(),
      beads,
      changedSinceHead: [],
      semanticEdges: [],
      claims: [
        { id: 'rating.friction.maximum', state: 'verified', task_id: '1.1' },
        { id: 'balance.stillness.signoff', state: 'manual_required', approved: true, task_id: '1.1' },
      ],
    });

    expect(approved.changed).toBe(true);
    expect(approved.items[0]?.nextChecked).toBe(true);
    expect(approved.items[0]?.verdict).toBe('verified');
    expect(fs.readFileSync(path.join(root, tasksRel), 'utf8')).toContain('- [x] 1.1');
  });

  it('explainEvidence distinguishes rating.stillness.threshold as invalidated vs rating.friction.maximum as still valid while preserving closed implementation Beads', () => {
    const report = explainEvidence('RATING.stillSteps', {
      proposedChange: '480 -> 960',
      beads: [
        { id: 'Collex-impl.1', status: 'closed' },
        { id: 'Collex-impl.2', status: 'closed' },
      ],
    });

    expect(report.kind).toBe('concept');
    expect(report.decision.accepted).toBe(false);
    expect(report.decision.verdict).toBe('stale');
    expect(report.decision.preserve_closed_implementation_beads).toBe(true);
    expect(report.decision.proposed_action).toBe('reopen_acceptance_and_spawn_verification');

    const invalidatedIds = report.invalidatedClaims.map((c) => c.id);
    const validIds = report.validClaims.map((c) => c.id);
    expect(invalidatedIds).toContain('rating.stillness.threshold');
    expect(validIds).toContain('rating.friction.maximum');
    expect(invalidatedIds).not.toContain('rating.friction.maximum');

    expect(report.preservedImplementationBeads).toEqual(['Collex-impl.1', 'Collex-impl.2']);
    expect(report.proposedActionSummary).toBe(
      'Reopen acceptance / Retain implementation history / Require targeted verification',
    );
    expect(report.formatted).toContain('rating.stillness.threshold');
    expect(report.formatted).toContain('rating.friction.maximum');
    expect(report.formatted).toContain(
      'Reopen acceptance / Retain implementation history / Require targeted verification',
    );
    expect(report.formatted).toContain('Collex-impl.1, Collex-impl.2');
  });

  it('reopens acceptance on stale evidence while preserving closed implementation Beads and remains idempotent across dry-run and apply', () => {
    const root = makeFixture();
    const tasksRel = 'openspec/changes/p4-demo/tasks.md';
    writeFile(root, tasksRel, '# Tasks\n\n- [x] 1.1 Tune stillness threshold\n');

    const beads: BeadsIssue[] = [
      { id: 'Collex-p4', title: 'OpenSpec: p4-demo', status: 'open', spec_id: 'openspec:p4-demo' },
      {
        id: 'Collex-p4.1',
        title: '1.1 Tune stillness threshold',
        status: 'closed',
        spec_id: 'openspec:p4-demo#1.1',
      },
    ];

    const dry = reconcileChangeEvidence('p4-demo', {
      cwd: root,
      dryRun: true,
      evidence: passingEvidence(),
      beads,
      changedSinceHead: ['src/sim/tuning/index.ts'],
      semanticEdges: [],
    });
    expect(dry.changed).toBe(true);
    expect(dry.items[0]?.action).toBe('untick');
    expect(dry.items[0]?.verdict).toBe('stale');
    expect(dry.items[0]?.preserveClosedImplementationBeads).toBe(true);
    expect(dry.items[0]?.proposedAction).toBe('reopen_acceptance_and_spawn_verification');
    expect(fs.readFileSync(path.join(root, tasksRel), 'utf8')).toContain('- [x] 1.1');

    const firstApply = reconcileChangeEvidence('p4-demo', {
      cwd: root,
      dryRun: false,
      evidence: passingEvidence(),
      beads,
      changedSinceHead: ['src/sim/tuning/index.ts'],
      semanticEdges: [],
    });
    expect(firstApply.changed).toBe(true);
    expect(firstApply.items[0]?.action).toBe('untick');
    expect(fs.readFileSync(path.join(root, tasksRel), 'utf8')).toContain('- [ ] 1.1');

    const secondApply = reconcileChangeEvidence('p4-demo', {
      cwd: root,
      dryRun: false,
      evidence: passingEvidence(),
      beads,
      changedSinceHead: ['src/sim/tuning/index.ts'],
      semanticEdges: [],
    });
    expect(secondApply.changed).toBe(false);
    expect(secondApply.items[0]?.action).toBe('unchanged');
    expect(fs.readFileSync(path.join(root, tasksRel), 'utf8')).toContain('- [ ] 1.1');
  });
});
