import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type EvidenceRecord,
  evaluateEvidenceFreshness,
  reconcileChangeEvidence,
  validateEvidenceRecord,
} from '../../../scripts/evidence-reconcile.ts';
import type { SemanticEdge } from '../../../scripts/semantic-deps.ts';
import type { BeadsIssue } from '../../../scripts/spec-beads-bridge.ts';

const tmpDirs: string[] = [];

function makeFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-evrec-'));
  tmpDirs.push(dir);
  return dir;
}

function writeFile(root: string, rel: string, content: string): void {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function validEvidence(overrides: Partial<EvidenceRecord> = {}): EvidenceRecord {
  return {
    schema_version: '1.0.0',
    change: 'demo-change',
    git_head: '089070d',
    recorded_at: '2026-12-20T22:00:00Z',
    covered_files: ['src/game/hud/bars.ts'],
    checks: [{ check_id: 'unit_tests', status: 'passed', command: 'npm test', duration_ms: 420 }],
    scenarios: [
      {
        scenario: 'Health bar reflects live Health trait',
        verification_target: 'tests/unit/hud/bars.test.ts',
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

describe('evidence reconciliation (scripts/evidence-reconcile.ts)', () => {
  it('validates complete evidence records and rejects malformed records missing required fields', () => {
    const ok = validateEvidenceRecord(validEvidence());
    expect(ok.change).toBe('demo-change');

    expect(() =>
      validateEvidenceRecord({
        schema_version: '1.0.0',
        change: 'broken',
        recorded_at: '2026-12-20T22:00:00Z',
        covered_files: [],
        scenarios: [],
      }),
    ).toThrow();
  });

  it('invalidates previously passing evidence when an upstream semantic producer or covered file changes', () => {
    const semanticEdges: SemanticEdge[] = [
      {
        channel_kind: 'ecs_trait',
        symbol: 'Health',
        producer: 'src/sim/systems/combat.ts',
        consumer: 'src/game/hud/bars.ts',
        confidence: 'high',
      },
    ];

    const staleSemantic = evaluateEvidenceFreshness(validEvidence(), {
      changedSinceHead: ['src/sim/systems/combat.ts'],
      semanticEdges,
    });
    expect(staleSemantic.stale).toBe(true);
    expect(staleSemantic.fresh).toBe(false);
    expect(staleSemantic.integrationVerified).toBe(false);
    expect(staleSemantic.acceptanceVerified).toBe(false);
    expect(staleSemantic.staleReasons[0]).toContain('Semantic upstream producer modified');

    const staleDirect = evaluateEvidenceFreshness(validEvidence(), {
      changedSinceHead: ['src/game/hud/bars.ts'],
      semanticEdges,
    });
    expect(staleDirect.stale).toBe(true);
    expect(staleDirect.staleReasons[0]).toContain('Direct covered/target file modified');
  });

  it('leaves evidence fresh when only unrelated files changed', () => {
    const semanticEdges: SemanticEdge[] = [
      {
        channel_kind: 'ecs_trait',
        symbol: 'Health',
        producer: 'src/sim/systems/combat.ts',
        consumer: 'src/game/hud/bars.ts',
        confidence: 'high',
      },
    ];

    const res = evaluateEvidenceFreshness(validEvidence(), {
      changedSinceHead: ['README.md', 'src/engine/audio/music.ts'],
      semanticEdges,
    });
    expect(res.stale).toBe(false);
    expect(res.fresh).toBe(true);
    expect(res.integrationVerified).toBe(true);
    expect(res.acceptanceVerified).toBe(true);
  });

  it('unticks previously checked deliverables on stale or failed evidence in dry-run and apply modes', () => {
    const root = makeFixture();
    const tasksRel = 'openspec/changes/demo-change/tasks.md';
    writeFile(root, tasksRel, '# Tasks\n\n- [x] 1.1 Wire health bar\n');

    const beads: BeadsIssue[] = [
      { id: 'Collex-demo', title: 'OpenSpec: demo-change', status: 'open', spec_id: 'openspec:demo-change' },
      {
        id: 'Collex-demo.1',
        title: '1.1 Wire health bar',
        status: 'closed',
        spec_id: 'openspec:demo-change#1.1',
      },
    ];

    const dry = reconcileChangeEvidence('demo-change', {
      cwd: root,
      dryRun: true,
      evidence: validEvidence(),
      beads,
      changedSinceHead: ['src/game/hud/bars.ts'],
      semanticEdges: [],
    });
    expect(dry.changed).toBe(true);
    expect(dry.items[0]?.action).toBe('untick');
    expect(fs.readFileSync(path.join(root, tasksRel), 'utf8')).toContain('- [x] 1.1');

    const applied = reconcileChangeEvidence('demo-change', {
      cwd: root,
      dryRun: false,
      evidence: validEvidence(),
      beads,
      changedSinceHead: ['src/game/hud/bars.ts'],
      semanticEdges: [],
    });
    expect(applied.changed).toBe(true);
    expect(fs.readFileSync(path.join(root, tasksRel), 'utf8')).toContain('- [ ] 1.1');
  });

  it('ticks deliverables when Beads are closed and evidence is fresh, and is idempotent on repeat runs', () => {
    const root = makeFixture();
    const tasksRel = 'openspec/changes/demo-change/tasks.md';
    writeFile(root, tasksRel, '# Tasks\n\n- [ ] 1.1 Wire health bar\n');

    const beads: BeadsIssue[] = [
      { id: 'Collex-demo', title: 'OpenSpec: demo-change', status: 'open', spec_id: 'openspec:demo-change' },
      {
        id: 'Collex-demo.1',
        title: '1.1 Wire health bar',
        status: 'closed',
        spec_id: 'openspec:demo-change#1.1',
      },
    ];

    const first = reconcileChangeEvidence('demo-change', {
      cwd: root,
      dryRun: false,
      evidence: validEvidence(),
      beads,
      changedSinceHead: [],
      semanticEdges: [],
    });
    expect(first.changed).toBe(true);
    expect(first.items[0]?.action).toBe('tick');
    expect(fs.readFileSync(path.join(root, tasksRel), 'utf8')).toContain('- [x] 1.1');

    const second = reconcileChangeEvidence('demo-change', {
      cwd: root,
      dryRun: false,
      evidence: validEvidence(),
      beads,
      changedSinceHead: [],
      semanticEdges: [],
    });
    expect(second.changed).toBe(false);
    expect(second.items[0]?.action).toBe('unchanged');
  });
});
