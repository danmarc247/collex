#!/usr/bin/env node
/**
 * Evidence Ledger & Reconciliation Engine (`scripts/evidence-reconcile.ts`).
 *
 * Bridges machine-verifiable check/scenario evidence (`engineering/evidence/<change>.json`),
 * static + semantic upstream dependency invalidation, Beads task state, OPA Rego v1
 * acceptance policies (`engineering/policies/evidence.rego`, `acceptance.rego`), and
 * OpenSpec `tasks.md` acceptance checkboxes.
 *
 * Read-only `--dry-run` by default; pass `--apply` to mutate `tasks.md`.
 * Pass `--explain <change-or-concept>` to print a human-readable reconciliation report.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { extractSemanticDependencies, type SemanticEdge } from './semantic-deps.ts';
import {
  buildSemanticGraph,
  type SemanticConcept,
  type SemanticGraph,
  traverseDownstream,
} from './semantic-registry.ts';
import { type BeadsIssue, listAllBeads, parseTasksMarkdown, resolveChange } from './spec-beads-bridge.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export type ClaimState =
  'verified' | 'missing' | 'stale' | 'failed' | 'inconclusive' | 'manual_required' | 'superseded';

export type AcceptanceVerdict =
  'verified' | 'stale' | 'failed' | 'missing_evidence' | 'manual_required' | 'open_beads';

export type ProposedAction =
  | 'accept'
  | 'reopen_acceptance_and_spawn_verification'
  | 'fix_failed_checks'
  | 'await_human_approval'
  | 'collect_evidence'
  | 'complete_open_beads';

export interface AcceptanceClaim {
  id: string;
  state: ClaimState;
  reason?: string;
  approved?: boolean;
  approver?: string;
  required?: boolean;
  task_id?: string;
}

export interface AcceptancePolicyInput {
  beads: Array<{ id: string; status: string }>;
  evidence_present: boolean;
  integration_valid: boolean;
  evidence_stale?: boolean;
  checks?: Array<{ check_id: string; status: string }>;
  scenarios?: Array<{ scenario: string; status: string; approved?: boolean }>;
  claims?: AcceptanceClaim[];
  blocking_dependencies?: string[];
  manual_approvals_missing?: string[];
  require_scenarios?: boolean;
}

export interface AcceptanceDecision {
  accepted: boolean;
  verdict: AcceptanceVerdict;
  preserve_closed_implementation_beads: boolean;
  proposed_action: ProposedAction;
  invalidated_claims: string[];
  valid_claims: string[];
  failed_claims: string[];
  missing_claims: string[];
  missing_approvals: string[];
  reasons: string[];
}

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
  verdict?: AcceptanceVerdict;
  proposedAction?: ProposedAction;
  preserveClosedImplementationBeads?: boolean;
  decision?: AcceptanceDecision;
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
  claims?: AcceptanceClaim[];
  blockingDependencies?: string[];
  manualApprovalsMissing?: string[];
  bdBin?: string;
}

export interface ExplainClaimDetail {
  id: string;
  state: ClaimState;
  reason: string;
}

export interface ExplainEvidenceOptions {
  cwd?: string;
  proposedChange?: string;
  claims?: AcceptanceClaim[];
  beads?: Array<{ id: string; status: string }>;
  evidence?: EvidenceRecord | null;
  changedSinceHead?: string[];
  semanticEdges?: SemanticEdge[];
  staticEdges?: Array<{ from: string; to: string }>;
  blockingDependencies?: string[];
  bdBin?: string;
}

export interface EvidenceExplainReport {
  target: string;
  kind: 'change' | 'concept' | 'claims';
  decision: AcceptanceDecision;
  invalidatedClaims: ExplainClaimDetail[];
  validClaims: ExplainClaimDetail[];
  missingApprovals: ExplainClaimDetail[];
  failedClaims: ExplainClaimDetail[];
  preservedImplementationBeads: string[];
  proposedActionSummary: string;
  formatted: string;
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

function resolveOpaBin(cwd: string): string {
  const candidates = [path.join(cwd, '.tools', 'bin', 'opa'), path.join(REPO_ROOT, '.tools', 'bin', 'opa')];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'opa';
}

function resolvePolicyDir(cwd: string): string {
  const localDir = path.join(cwd, 'engineering', 'policies');
  if (fs.existsSync(path.join(localDir, 'acceptance.rego'))) return localDir;
  return path.join(REPO_ROOT, 'engineering', 'policies');
}

export const OPA_EVAL_TIMEOUT_MS = 15_000;

export function evaluateAcceptanceViaOpa(
  input: AcceptancePolicyInput,
  cwd = process.cwd(),
  timeoutMs = OPA_EVAL_TIMEOUT_MS,
): AcceptanceDecision {
  const opaBin = resolveOpaBin(cwd);
  const policyDir = resolvePolicyDir(cwd);
  let raw: string;
  try {
    raw = execFileSync(
      opaBin,
      ['eval', '--data', policyDir, '--stdin-input', '--format', 'raw', 'data.collex.acceptance.decision'],
      {
        cwd,
        input: JSON.stringify(input),
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: timeoutMs,
      },
    ).trim();
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | null)?.code;
    if (code === 'ETIMEDOUT') {
      throw new Error(`OPA acceptance evaluation timed out after ${timeoutMs}ms (${opaBin})`);
    }
    throw err;
  }
  return JSON.parse(raw) as AcceptanceDecision;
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

function formatDecisionReason(
  decision: AcceptanceDecision,
  evidence: EvidenceRecord | null,
  freshness: FreshnessResult | null,
  linked: readonly BeadsIssue[],
): string {
  if (!evidence || !freshness) {
    return 'no structured evidence record found';
  }
  switch (decision.verdict) {
    case 'stale': {
      const detail = freshness.staleReasons.join('; ') || decision.invalidated_claims.join(', ');
      return `evidence stale (${detail}); preserving closed implementation Beads for targeted verification`;
    }
    case 'failed': {
      const detail =
        freshness.failedChecks.join(', ') || decision.failed_claims.join(', ') || 'verification check failed';
      return `failed/skipped checks: ${detail}`;
    }
    case 'manual_required':
      return `missing required human approval: ${decision.missing_approvals.join(', ')}`;
    case 'open_beads': {
      const openIds = linked.filter((b) => b.status !== 'closed').map((b) => b.id);
      if (openIds.length > 0) return `linked Beads still open: ${openIds.join(', ')}`;
      return decision.reasons.join('; ');
    }
    case 'missing_evidence':
      return `incomplete scenario evidence: ${freshness.incompleteScenarios.join(', ') || decision.missing_claims.join(', ') || 'missing required evidence'}`;
    case 'verified':
      return `all linked Beads closed and fresh passing evidence verified at ${evidence.git_head}`;
  }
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

    const taskScenarios = evidence?.scenarios.filter((s) => s.task_id === d.taskId) ?? [];
    const scopedScenarios = taskScenarios.length > 0 ? taskScenarios : (evidence?.scenarios ?? []);
    const taskClaims = (opts.claims ?? []).filter((c) => c.task_id === undefined || c.task_id === d.taskId);

    const policyInput: AcceptancePolicyInput = {
      beads: linked.map((b) => ({ id: b.id, status: b.status })),
      evidence_present: evidence !== null && freshness !== null,
      integration_valid: freshness ? freshness.integrationVerified : false,
      evidence_stale: freshness ? freshness.stale : false,
      checks: evidence?.checks.map((c) => ({ check_id: c.check_id, status: c.status })) ?? [],
      scenarios: scopedScenarios.map((s) => ({ scenario: s.scenario, status: s.status })),
      claims: taskClaims,
      blocking_dependencies: opts.blockingDependencies ?? [],
      manual_approvals_missing: opts.manualApprovalsMissing ?? [],
      require_scenarios: evidence !== null,
    };

    const decision = evaluateAcceptanceViaOpa(policyInput, cwd);
    const nextChecked = decision.accepted;
    const reason = formatDecisionReason(decision, evidence, freshness, linked);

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
      verdict: decision.verdict,
      proposedAction: decision.proposed_action,
      preserveClosedImplementationBeads: decision.preserve_closed_implementation_beads,
      decision,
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

function summarizeProposedAction(action: ProposedAction): string {
  switch (action) {
    case 'reopen_acceptance_and_spawn_verification':
      return 'Reopen acceptance / Retain implementation history / Require targeted verification';
    case 'accept':
      return 'Accept deliverable / Retain verified evidence';
    case 'await_human_approval':
      return 'Block autonomous acceptance / Await human approval';
    case 'fix_failed_checks':
      return 'Block acceptance / Fix failed checks and re-verify';
    case 'complete_open_beads':
      return 'Block acceptance / Complete open implementation Beads';
    case 'collect_evidence':
      return 'Block acceptance / Collect structured verification evidence';
  }
}

export function formatExplainReport(report: Omit<EvidenceExplainReport, 'formatted'>): string {
  const lines: string[] = [
    `Evidence Reconciliation Report: ${report.target}`,
    `Verdict: ${report.decision.verdict} (accepted: ${report.decision.accepted})`,
    `Proposed Action: ${report.proposedActionSummary}`,
  ];

  if (
    report.decision.preserve_closed_implementation_beads &&
    report.preservedImplementationBeads.length > 0
  ) {
    lines.push(`Implementation Beads: Retained closed (${report.preservedImplementationBeads.join(', ')})`);
  }

  lines.push(`Invalidated Claims (${report.invalidatedClaims.length}):`);
  if (report.invalidatedClaims.length === 0) {
    lines.push('  - none');
  } else {
    for (const c of report.invalidatedClaims) {
      lines.push(`  - ${c.id} [${c.state}]: ${c.reason}`);
    }
  }

  lines.push(`Still-Valid Claims (${report.validClaims.length}):`);
  if (report.validClaims.length === 0) {
    lines.push('  - none');
  } else {
    for (const c of report.validClaims) {
      lines.push(`  - ${c.id} [${c.state}]: ${c.reason}`);
    }
  }

  if (report.missingApprovals.length > 0) {
    lines.push(`Missing Approvals (${report.missingApprovals.length}):`);
    for (const c of report.missingApprovals) {
      lines.push(`  - ${c.id} [${c.state}]: ${c.reason}`);
    }
  }

  if (report.failedClaims.length > 0) {
    lines.push(`Failed Claims (${report.failedClaims.length}):`);
    for (const c of report.failedClaims) {
      lines.push(`  - ${c.id} [${c.state}]: ${c.reason}`);
    }
  }

  if (report.decision.reasons.length > 0) {
    lines.push('Policy Reasons:');
    for (const r of report.decision.reasons) {
      lines.push(`  - ${r}`);
    }
  }

  return lines.join('\n');
}

function loadSemanticGraphForExplain(cwd: string): SemanticGraph | null {
  const roots = [cwd, REPO_ROOT];
  for (const root of roots) {
    const generatedPath = path.join(root, 'engineering', 'semantics', 'generated', 'graph.json');
    if (fs.existsSync(generatedPath)) {
      return JSON.parse(fs.readFileSync(generatedPath, 'utf8')) as SemanticGraph;
    }
    if (fs.existsSync(path.join(root, 'engineering', 'semantics', 'concepts'))) {
      return buildSemanticGraph(root);
    }
  }
  return null;
}

function normalizeClaimId(conceptId: string): string {
  return conceptId.replace(/-/g, '.');
}

function findConceptMatch(graph: SemanticGraph, target: string): SemanticConcept | undefined {
  const normalizedTarget = normalizeClaimId(target);
  return graph.concepts.find(
    (c) =>
      c.id === target || normalizeClaimId(c.id) === normalizedTarget || c.implementation.symbol === target,
  );
}

export function explainEvidence(target: string, opts: ExplainEvidenceOptions = {}): EvidenceExplainReport {
  const cwd = opts.cwd ?? process.cwd();

  // Case 1: Explicit claims supplied directly
  if (opts.claims) {
    const beads = opts.beads ?? [{ id: 'impl-history', status: 'closed' }];
    const hasStale = opts.claims.some((c) => c.state === 'stale' || c.state === 'superseded');
    const decision = evaluateAcceptanceViaOpa(
      {
        beads,
        evidence_present: true,
        integration_valid: !hasStale && !opts.claims.some((c) => c.state === 'failed'),
        evidence_stale: hasStale,
        claims: opts.claims,
        blocking_dependencies: opts.blockingDependencies ?? [],
      },
      cwd,
    );
    return buildExplainReportFromClaims(target, 'claims', opts.claims, beads, decision);
  }

  // Case 2: OpenSpec change name
  const tasksPath = path.join(cwd, 'openspec', 'changes', target, 'tasks.md');
  if (fs.existsSync(tasksPath)) {
    const reconciled = reconcileChangeEvidence(target, {
      cwd,
      dryRun: true,
      evidence: opts.evidence,
      changedSinceHead: opts.changedSinceHead,
      semanticEdges: opts.semanticEdges,
      staticEdges: opts.staticEdges,
      blockingDependencies: opts.blockingDependencies,
      bdBin: opts.bdBin,
    });
    const claims: AcceptanceClaim[] = reconciled.items.map((item) => ({
      id: `${target}#${item.taskId}`,
      state:
        item.verdict === 'verified'
          ? 'verified'
          : item.verdict === 'stale'
            ? 'stale'
            : item.verdict === 'failed'
              ? 'failed'
              : item.verdict === 'manual_required'
                ? 'manual_required'
                : 'missing',
      reason: item.reason,
    }));
    const beads =
      opts.beads ??
      reconciled.items
        .flatMap((i) => i.beadIds)
        .map((id) => ({
          id,
          status: 'closed',
        }));
    const hasStale = Boolean(reconciled.freshness?.stale);
    const decision = evaluateAcceptanceViaOpa(
      {
        beads: beads.length > 0 ? beads : [{ id: `${target}-impl`, status: 'closed' }],
        evidence_present: reconciled.evidenceFound,
        integration_valid: reconciled.freshness?.integrationVerified ?? false,
        evidence_stale: hasStale,
        claims,
        blocking_dependencies: opts.blockingDependencies ?? [],
      },
      cwd,
    );
    return buildExplainReportFromClaims(target, 'change', claims, beads, decision);
  }

  // Case 3: Semantic concept or tuning symbol (e.g. RATING.stillSteps, rating.stillness.threshold)
  const graph = loadSemanticGraphForExplain(cwd);
  const concept = graph ? findConceptMatch(graph, target) : undefined;
  if (graph && concept) {
    const traversal = traverseDownstream(graph, concept.id);
    const conceptById = new Map(graph.concepts.map((c) => [c.id, c]));
    const hopByTarget = new Map<string, (typeof traversal.hops)[number]>();
    for (const hop of traversal.hops) {
      if (!hopByTarget.has(hop.to)) hopByTarget.set(hop.to, hop);
    }

    const changeNote = opts.proposedChange
      ? `${concept.implementation.symbol} changed (${opts.proposedChange})`
      : `${concept.implementation.symbol} modified in ${concept.implementation.file}`;

    const claims: AcceptanceClaim[] = [
      {
        id: normalizeClaimId(concept.id),
        state: 'stale',
        reason: changeNote,
      },
    ];

    const affectedIds = new Set<string>([concept.id]);
    const touchedDomains = new Set<string>([concept.domain]);

    for (const reachableId of traversal.reachable_concept_ids) {
      affectedIds.add(reachableId);
      const reachableConcept = conceptById.get(reachableId);
      if (reachableConcept) touchedDomains.add(reachableConcept.domain);
      const hop = hopByTarget.get(reachableId);
      claims.push({
        id: normalizeClaimId(reachableId),
        state: 'stale',
        reason: hop
          ? `Downstream of ${concept.implementation.symbol} via ${hop.verb}: ${hop.description}`
          : `Transitively affected by ${concept.implementation.symbol}`,
      });
    }

    for (const c of graph.concepts) {
      if (touchedDomains.has(c.domain) && !affectedIds.has(c.id)) {
        claims.push({
          id: normalizeClaimId(c.id),
          state: 'verified',
          reason: `Unaffected by ${concept.implementation.symbol} change; prior evidence remains valid`,
        });
      }
    }

    const beads = opts.beads ?? [{ id: `${concept.domain}-impl-history`, status: 'closed' }];
    const decision = evaluateAcceptanceViaOpa(
      {
        beads,
        evidence_present: true,
        integration_valid: false,
        evidence_stale: true,
        claims,
        blocking_dependencies: opts.blockingDependencies ?? [],
      },
      cwd,
    );
    return buildExplainReportFromClaims(target, 'concept', claims, beads, decision);
  }

  throw new Error(`Target "${target}" not found as an OpenSpec change or semantic concept/symbol.`);
}

function buildExplainReportFromClaims(
  target: string,
  kind: 'change' | 'concept' | 'claims',
  claims: readonly AcceptanceClaim[],
  beads: ReadonlyArray<{ id: string; status: string }>,
  decision: AcceptanceDecision,
): EvidenceExplainReport {
  const claimMap = new Map(claims.map((c) => [c.id, c]));
  const toDetail = (id: string, fallbackState: ClaimState, fallbackReason: string): ExplainClaimDetail => {
    const found = claimMap.get(id);
    return {
      id,
      state: found?.state ?? fallbackState,
      reason: found?.reason ?? fallbackReason,
    };
  };

  const invalidatedClaims = decision.invalidated_claims.map((id) =>
    toDetail(id, 'stale', 'Upstream dependency or covered file modified'),
  );
  const validClaims = decision.valid_claims.map((id) =>
    toDetail(id, 'verified', 'Prior verification evidence remains valid'),
  );
  const missingApprovals = decision.missing_approvals.map((id) =>
    toDetail(id, 'manual_required', 'Awaiting required human approval'),
  );
  const failedClaims = decision.failed_claims.map((id) =>
    toDetail(id, 'failed', 'Verification check or claim failed'),
  );
  const preservedImplementationBeads = decision.preserve_closed_implementation_beads
    ? beads.filter((b) => b.status === 'closed').map((b) => b.id)
    : [];
  const proposedActionSummary = summarizeProposedAction(decision.proposed_action);

  const base: Omit<EvidenceExplainReport, 'formatted'> = {
    target,
    kind,
    decision,
    invalidatedClaims,
    validClaims,
    missingApprovals,
    failedClaims,
    preservedImplementationBeads,
    proposedActionSummary,
  };

  return {
    ...base,
    formatted: formatExplainReport(base),
  };
}

function main(): void {
  const args = process.argv.slice(2);
  const explainIdx = args.indexOf('--explain');
  if (explainIdx !== -1) {
    const target = args[explainIdx + 1] ?? args.find((a) => !a.startsWith('-'));
    if (!target) {
      console.error(
        'Usage: node scripts/evidence-reconcile.ts --explain <change-or-concept> [--change <desc>] [--json]',
      );
      process.exit(1);
    }
    const changeIdx = args.indexOf('--change');
    const proposedChange = changeIdx !== -1 ? args[changeIdx + 1] : undefined;
    const report = explainEvidence(target, { proposedChange });
    if (args.includes('--json')) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(report.formatted);
    }
    return;
  }

  const change = args.find((a) => !a.startsWith('-'));
  if (!change) {
    console.error(
      'Usage: node scripts/evidence-reconcile.ts <change> [--dry-run | --apply] | --explain <change-or-concept>',
    );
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
