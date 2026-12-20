#!/usr/bin/env node
/**
 * Evidence Ledger & Reconciliation Engine (`scripts/evidence-reconcile.ts`).
 *
 * Bridges machine-verifiable check/scenario evidence (`engineering/evidence/<change>.json`),
 * static + semantic upstream dependency invalidation, Beads task state, and
 * OpenSpec `tasks.md` acceptance checkboxes.
 *
 * Read-only `--dry-run` by default; pass `--apply` to mutate `tasks.md`.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { extractSemanticDependencies, type SemanticEdge } from './semantic-deps.ts';
import { type BeadsIssue, listAllBeads, parseTasksMarkdown, resolveChange } from './spec-beads-bridge.ts';

export interface EvidenceCheck {
  check_id: string;
  status: 'passed' | 'failed' | 'skipped';
  command: string;
  duration_ms?: number;
}

export interface EvidenceScenario {
  scenario: string;
  verification_target: string;
  status: 'passed' | 'failed' | 'skipped' | 'pending';
  bead_id?: string;
  task_id?: string;
}

export interface EvidenceRecord {
  schema_version: '1.0.0';
  change: string;
  git_head: string;
  recorded_at: string;
  covered_files: string[];
  checks: EvidenceCheck[];
  scenarios: EvidenceScenario[];
}

export interface FreshnessResult {
  fresh: boolean;
  stale: boolean;
  integrationVerified: boolean;
  acceptanceVerified: boolean;
  staleReasons: string[];
  failedChecks: string[];
  incompleteScenarios: string[];
}

export interface EvidenceReconcileItem {
  taskId: string;
  previousChecked: boolean;
  nextChecked: boolean;
  action: 'tick' | 'untick' | 'unchanged';
  reason: string;
  beadIds: string[];
}

export interface EvidenceReconcileResult {
  change: string;
  dryRun: boolean;
  changed: boolean;
  evidenceFound: boolean;
  freshness: FreshnessResult | null;
  items: EvidenceReconcileItem[];
  missingLinks: string[];
}

export interface ReconcileEvidenceOptions {
  cwd?: string;
  dryRun?: boolean;
  evidence?: EvidenceRecord | null;
  beads?: BeadsIssue[];
  changedSinceHead?: string[];
  semanticEdges?: SemanticEdge[];
  staticEdges?: Array<{ from: string; to: string }>;
  bdBin?: string;
}

const evidenceSchemaUrl = new URL('../engineering/schemas/evidence-record.schema.json', import.meta.url);
const evidenceSchema = z.fromJSONSchema(JSON.parse(fs.readFileSync(evidenceSchemaUrl, 'utf8')));

export function validateEvidenceRecord(value: unknown): EvidenceRecord {
  return evidenceSchema.parse(value) as EvidenceRecord;
}

export function evidenceFilePath(change: string, cwd = process.cwd()): string {
  return path.join(cwd, 'engineering', 'evidence', `${change}.json`);
}

export function loadEvidenceRecord(change: string, cwd = process.cwd()): EvidenceRecord | null {
  const file = evidenceFilePath(change, cwd);
  if (!fs.existsSync(file)) return null;
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
  return validateEvidenceRecord(parsed);
}

export function saveEvidenceRecord(record: EvidenceRecord, cwd = process.cwd()): string {
  const validated = validateEvidenceRecord(record);
  const file = evidenceFilePath(validated.change, cwd);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(validated, null, 2)}\n`, 'utf8');
  return file;
}

function toPosix(rel: string): string {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '');
}

export function collectChangedFilesSince(gitHead: string, cwd = process.cwd()): string[] {
  const changed = new Set<string>();
  try {
    const diffOut = execFileSync('git', ['--no-optional-locks', 'diff', '--name-only', `${gitHead}..HEAD`], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    for (const line of diffOut.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed) changed.add(toPosix(trimmed));
    }
  } catch {
    // If git_head is not reachable in this repo, treat as unverifiable/changed.
    changed.add(`__unreachable_git_head__:${gitHead}`);
  }
  try {
    const statusOut = execFileSync(
      'git',
      ['--no-optional-locks', 'status', '--porcelain=v1', '--untracked-files=no'],
      { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    );
    for (const line of statusOut.split(/\r?\n/)) {
      const file = line.slice(3).trim();
      if (file) changed.add(toPosix(file));
    }
  } catch {
    // Ignore status errors in non-git temp fixtures
  }
  return [...changed].sort();
}

export function evaluateEvidenceFreshness(
  record: EvidenceRecord,
  opts: {
    changedSinceHead: readonly string[];
    semanticEdges?: readonly SemanticEdge[];
    staticEdges?: ReadonlyArray<{ from: string; to: string }>;
  },
): FreshnessResult {
  const validated = validateEvidenceRecord(record);
  const changedSet = new Set(opts.changedSinceHead.map(toPosix));

  const failedChecks = validated.checks
    .filter((c) => c.status !== 'passed')
    .map((c) => `${c.check_id}:${c.status}`);
  const incompleteScenarios = validated.scenarios
    .filter((s) => s.status !== 'passed')
    .map((s) => `${s.scenario}:${s.status}`);

  const watchedTargets = new Set<string>([
    ...validated.covered_files.map(toPosix),
    ...validated.scenarios.map((s) => toPosix(s.verification_target)),
  ]);

  const staleReasons: string[] = [];

  for (const file of changedSet) {
    if (file.startsWith('__unreachable_git_head__:')) {
      staleReasons.push(`Recorded git_head ${validated.git_head} is not reachable in current repository.`);
      continue;
    }
    if (watchedTargets.has(file)) {
      staleReasons.push(`Direct covered/target file modified since ${validated.git_head}: ${file}`);
    }
  }

  // Check static upstream dependencies: if a watched target imports a changed file (`from` imports `to`)
  for (const edge of opts.staticEdges ?? []) {
    const from = toPosix(edge.from);
    const to = toPosix(edge.to);
    if (watchedTargets.has(from) && changedSet.has(to)) {
      staleReasons.push(`Static upstream dependency modified: ${to} (imported by ${from})`);
    }
  }

  // Check semantic upstream dependencies: if a changed producer feeds a watched consumer
  for (const edge of opts.semanticEdges ?? []) {
    const producer = toPosix(edge.producer);
    const consumer = toPosix(edge.consumer);
    if (watchedTargets.has(consumer) && changedSet.has(producer)) {
      staleReasons.push(
        `Semantic upstream producer modified [${edge.channel_kind}:${edge.symbol}]: ${producer} -> ${consumer}`,
      );
    }
  }

  const dedupReasons = [...new Set(staleReasons)].sort();
  const stale = dedupReasons.length > 0;
  const fresh = !stale;
  const integrationVerified = fresh && failedChecks.length === 0;
  const acceptanceVerified =
    integrationVerified && validated.scenarios.length > 0 && incompleteScenarios.length === 0;

  return {
    fresh,
    stale,
    integrationVerified,
    acceptanceVerified,
    staleReasons: dedupReasons,
    failedChecks,
    incompleteScenarios,
  };
}

export function reconcileChangeEvidence(
  change: string,
  opts: ReconcileEvidenceOptions = {},
): EvidenceReconcileResult {
  const cwd = opts.cwd ?? process.cwd();
  const dryRun = opts.dryRun ?? true;
  const tasksPath = path.join(cwd, 'openspec', 'changes', change, 'tasks.md');
  if (!fs.existsSync(tasksPath)) {
    throw new Error(`OpenSpec tasks file not found: ${tasksPath}`);
  }

  const content = fs.readFileSync(tasksPath, 'utf8');
  const lines = content.split(/\r?\n/);
  const deliverables = parseTasksMarkdown(content);

  const evidence = opts.evidence !== undefined ? opts.evidence : loadEvidenceRecord(change, cwd);
  const beads = opts.beads ?? listAllBeads({ cwd, bdBin: opts.bdBin });
  const { tasks: byTaskId } = resolveChange(change, beads);

  let freshness: FreshnessResult | null = null;
  if (evidence) {
    const changedSinceHead = opts.changedSinceHead ?? collectChangedFilesSince(evidence.git_head, cwd);
    const semanticEdges = opts.semanticEdges ?? extractSemanticDependencies(cwd);
    freshness = evaluateEvidenceFreshness(evidence, {
      changedSinceHead,
      semanticEdges,
      staticEdges: opts.staticEdges ?? [],
    });
  }

  const items: EvidenceReconcileItem[] = [];
  const missingLinks: string[] = [];
  let changed = false;

  for (const d of deliverables) {
    const linked = byTaskId.get(d.taskId) ?? [];
    const beadIds = linked.map((b) => b.id);
    if (linked.length === 0) {
      missingLinks.push(d.taskId);
      const nextChecked = freshness ? (freshness.acceptanceVerified ? d.checked : false) : d.checked;
      const action = nextChecked === d.checked ? 'unchanged' : nextChecked ? 'tick' : 'untick';
      if (action !== 'unchanged') {
        changed = true;
        const line = lines[d.lineIndex];
        if (line !== undefined) {
          lines[d.lineIndex] = line.replace(/^(\s*-\s*\[)[ xX](\])/, `$1${nextChecked ? 'x' : ' '}$2`);
        }
      }
      items.push({
        taskId: d.taskId,
        previousChecked: d.checked,
        nextChecked,
        action,
        reason: freshness?.stale
          ? `missing Bead link; evidence stale (${freshness.staleReasons[0]})`
          : 'missing Bead link',
        beadIds,
      });
      continue;
    }

    const allClosed = linked.every((b) => b.status === 'closed');
    const taskScenarios = evidence?.scenarios.filter((s) => s.task_id === d.taskId) ?? [];
    const taskScenariosPass = taskScenarios.length === 0 || taskScenarios.every((s) => s.status === 'passed');

    let nextChecked = false;
    let reason = '';

    if (!evidence || !freshness) {
      nextChecked = false;
      reason = 'no structured evidence record found';
    } else if (freshness.stale) {
      nextChecked = false;
      reason = `evidence stale: ${freshness.staleReasons.join('; ')}`;
    } else if (!freshness.integrationVerified) {
      nextChecked = false;
      reason = `failed/skipped checks: ${freshness.failedChecks.join(', ')}`;
    } else if (!allClosed) {
      const openIds = linked.filter((b) => b.status !== 'closed').map((b) => b.id);
      nextChecked = false;
      reason = `linked Beads still open: ${openIds.join(', ')}`;
    } else if (!freshness.acceptanceVerified || !taskScenariosPass) {
      nextChecked = false;
      reason = `incomplete scenario evidence: ${freshness.incompleteScenarios.join(', ') || 'task scenario not passed'}`;
    } else {
      nextChecked = true;
      reason = `all linked Beads closed and fresh passing evidence verified at ${evidence.git_head}`;
    }

    const action = nextChecked === d.checked ? 'unchanged' : nextChecked ? 'tick' : 'untick';
    if (action !== 'unchanged') {
      changed = true;
      const line = lines[d.lineIndex];
      if (line !== undefined) {
        lines[d.lineIndex] = line.replace(/^(\s*-\s*\[)[ xX](\])/, `$1${nextChecked ? 'x' : ' '}$2`);
      }
    }

    items.push({
      taskId: d.taskId,
      previousChecked: d.checked,
      nextChecked,
      action,
      reason,
      beadIds,
    });
  }

  if (changed && !dryRun) {
    fs.writeFileSync(tasksPath, lines.join('\n'), 'utf8');
  }

  return {
    change,
    dryRun,
    changed,
    evidenceFound: evidence !== null,
    freshness,
    items,
    missingLinks,
  };
}

function main(): void {
  const args = process.argv.slice(2);
  const change = args.find((a) => !a.startsWith('-'));
  if (!change) {
    console.error('Usage: node scripts/evidence-reconcile.ts <change> [--dry-run | --apply]');
    process.exit(1);
  }
  const apply = args.includes('--apply');
  const result = reconcileChangeEvidence(change, { dryRun: !apply });
  console.log(JSON.stringify(result, null, 2));
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
