#!/usr/bin/env node
/**
 * Scenario-to-test traceability verifier (`scripts/spec-trace-check.ts`).
 *
 * Inspects `openspec/changes/<change>/verification.md` markdown tables:
 *   | Scenario | Verification | Bead | Evidence |
 * Ensures every referenced test file path exists on disk, every scenario is
 * matched (by stable `scenario-id` or heading text), every issue is classified
 * into a deterministic `TraceIssueCategory`, and supports baseline regression
 * gating via `engineering/evidence/trace-baseline.json`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type TraceIssueCategory =
  | 'missing_verification_file'
  | 'missing_scenario_row'
  | 'missing_test_file'
  | 'malformed_evidence'
  | 'failed_or_skipped_evidence'
  | 'manual_verification_pending'
  | 'unmatched_scenario';

export const TRACE_ISSUE_CATEGORIES: readonly TraceIssueCategory[] = [
  'missing_verification_file',
  'missing_scenario_row',
  'missing_test_file',
  'malformed_evidence',
  'failed_or_skipped_evidence',
  'manual_verification_pending',
  'unmatched_scenario',
] as const;

export interface TraceIssue {
  key: string;
  category: TraceIssueCategory;
  severity: 'error' | 'gap';
  change: string;
  scenario?: string;
  message: string;
}

export interface TraceRow {
  scenario: string;
  scenarioId?: string;
  verification: string;
  bead: string;
  evidence: string;
  referencedFiles: string[];
  missingFiles: string[];
}

export interface TraceResult {
  change: string;
  verificationFile: string;
  exists: boolean;
  rows: TraceRow[];
  errors: string[];
  gaps: string[];
  issues: TraceIssue[];
  categoryCounts: Record<TraceIssueCategory, number>;
}

export interface TraceBaseline {
  schema_version: 1;
  recorded_at: string;
  categories: Record<TraceIssueCategory, number>;
  entries: string[];
}

export interface BaselineComparison {
  baselineFile: string;
  inheritedCount: number;
  newRegressions: string[];
  resolvedSinceBaseline: string[];
}

export interface ExpectedScenario {
  title: string;
  rawTitle: string;
  id?: string;
}

const FILE_REF_RE = /(?:tests|src|scripts|engineering|docs|openspec|story|public)\/[A-Za-z0-9_./-]+\.[\w]+/g;
const COMMENT_SCENARIO_ID_RE = /<!--\s*scenario-id\s*:\s*([A-Za-z0-9_.:/-]+)\s*-->/i;
const BRACKET_SCENARIO_ID_RE = /\[\s*(?:scenario-)?id\s*:\s*([A-Za-z0-9_.:/-]+)\s*\]/i;
const STANDALONE_COMMENT_ID_RE = /^\s*<!--\s*scenario-id\s*:\s*([A-Za-z0-9_.:/-]+)\s*-->\s*$/i;
const SCENARIO_HEADING_RE = /^####\s+Scenario:\s*(.+)$/;
const FAILED_OR_SKIPPED_RE = /\b(skipped|failed|failure|fail|blocked)\b/i;
const PASS_OR_APPROVED_RE = /\b(pass(?:ed)?|approved)\b/i;
const REVISION_OR_DATE_RE = /\b(?:[a-f0-9]{7,40}|\d{4}-\d{2}-\d{2}|run[- #]+\d+)\b/i;
const PENDING_OR_UNVERIFIED_RE = /pending|unverified|manual_required/i;

export function emptyCategoryCounts(): Record<TraceIssueCategory, number> {
  return {
    missing_verification_file: 0,
    missing_scenario_row: 0,
    missing_test_file: 0,
    malformed_evidence: 0,
    failed_or_skipped_evidence: 0,
    manual_verification_pending: 0,
    unmatched_scenario: 0,
  };
}

export function summarizeCategoryCounts(issues: readonly TraceIssue[]): Record<TraceIssueCategory, number> {
  const counts = emptyCategoryCounts();
  for (const issue of issues) {
    counts[issue.category] += 1;
  }
  return counts;
}

export function extractScenarioIdAndTitle(raw: string): { id?: string; title: string } {
  let id: string | undefined;
  let cleaned = raw;

  const commentMatch = cleaned.match(COMMENT_SCENARIO_ID_RE);
  if (commentMatch?.[1]) {
    id = commentMatch[1].trim();
    cleaned = cleaned.replace(COMMENT_SCENARIO_ID_RE, '');
  }

  const bracketMatch = cleaned.match(BRACKET_SCENARIO_ID_RE);
  if (bracketMatch?.[1]) {
    if (!id) id = bracketMatch[1].trim();
    cleaned = cleaned.replace(BRACKET_SCENARIO_ID_RE, '');
  }

  const title = cleaned.replace(/\s+/g, ' ').trim();
  return id ? { id, title } : { title };
}

function parseExpectedScenarios(specContent: string): ExpectedScenario[] {
  const lines = specContent.split(/\r?\n/);
  const scenarios: ExpectedScenario[] = [];
  let pendingId: string | undefined;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    const standaloneComment = line.match(STANDALONE_COMMENT_ID_RE);
    if (standaloneComment?.[1]) {
      pendingId = standaloneComment[1].trim();
      continue;
    }

    const headingMatch = line.match(SCENARIO_HEADING_RE);
    if (headingMatch?.[1]) {
      const rawTitle = headingMatch[1].trim();
      const extracted = extractScenarioIdAndTitle(rawTitle);
      let id = extracted.id ?? pendingId;
      pendingId = undefined;

      if (!id && i + 1 < lines.length) {
        const nextLine = lines[i + 1] ?? '';
        const nextComment = nextLine.match(STANDALONE_COMMENT_ID_RE);
        if (nextComment?.[1]) {
          id = nextComment[1].trim();
          i += 1;
        }
      }

      scenarios.push({
        title: extracted.title || rawTitle,
        rawTitle,
        ...(id ? { id } : {}),
      });
      continue;
    }

    if (trimmed.length > 0) {
      pendingId = undefined;
    }
  }

  return scenarios;
}

function makeIssue(
  change: string,
  category: TraceIssueCategory,
  severity: 'error' | 'gap',
  message: string,
  options?: { scenario?: string; keyDetail?: string },
): TraceIssue {
  const detail = options?.keyDetail ?? message;
  return {
    key: `${change}|${category}|${detail}`,
    category,
    severity,
    change,
    ...(options?.scenario ? { scenario: options.scenario } : {}),
    message,
  };
}

function isManualRow(verification: string, evidence: string): boolean {
  return /^manual\b/i.test(verification) || /\bmanual_required\b/i.test(evidence);
}

export function checkVerificationTrace(change: string, cwd = process.cwd()): TraceResult {
  const verificationFile = path.join(cwd, 'openspec', 'changes', change, 'verification.md');
  const gaps: string[] = [];
  const errors: string[] = [];
  const issues: TraceIssue[] = [];
  const root = path.join(cwd, 'openspec', 'changes', change, 'specs');
  const expected: ExpectedScenario[] = [];

  if (fs.existsSync(root)) {
    const specFiles = fs
      .readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('spec.md'))
      .sort();
    for (const file of specFiles) {
      const specContent = fs.readFileSync(path.join(root, file), 'utf8');
      expected.push(...parseExpectedScenarios(specContent));
    }
  }

  if (!fs.existsSync(verificationFile)) {
    const msg = `${change}: missing verification.md (${expected.length} scenarios)`;
    gaps.push(msg);
    issues.push(
      makeIssue(change, 'missing_verification_file', 'gap', msg, {
        keyDetail: `${change}: missing verification.md`,
      }),
    );
    return {
      change,
      verificationFile,
      exists: false,
      rows: [],
      errors,
      gaps,
      issues,
      categoryCounts: summarizeCategoryCounts(issues),
    };
  }

  const content = fs.readFileSync(verificationFile, 'utf8');
  const lines = content.split(/\r?\n/);
  const rows: TraceRow[] = [];
  const remaining = [...expected];
  let tableRowIndex = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('|') || !line.endsWith('|')) continue;
    tableRowIndex += 1;
    const cells = line
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());

    const [scenario, verification, bead, evidence] = cells;
    if (!scenario || !verification || !bead || !evidence) {
      const msg = `${change}: incomplete verification row`;
      errors.push(msg);
      issues.push(
        makeIssue(change, 'malformed_evidence', 'error', msg, {
          keyDetail: `${msg} (row ${tableRowIndex})`,
        }),
      );
      continue;
    }
    if (scenario.toLowerCase() === 'scenario' || /^-+$/.test(scenario.replace(/\s+/g, ''))) {
      continue;
    }

    const parsedRowScenario = extractScenarioIdAndTitle(scenario);
    let matchedIdx = -1;
    if (parsedRowScenario.id) {
      matchedIdx = remaining.findIndex((s) => s.id === parsedRowScenario.id);
    }
    if (matchedIdx === -1) {
      matchedIdx = remaining.findIndex(
        (s) =>
          (s.id !== undefined && s.id === parsedRowScenario.title) ||
          s.title === parsedRowScenario.title ||
          s.rawTitle === scenario,
      );
    }

    let matchedScenarioId = parsedRowScenario.id;
    if (matchedIdx !== -1) {
      const [matched] = remaining.splice(matchedIdx, 1);
      if (!matchedScenarioId && matched?.id) {
        matchedScenarioId = matched.id;
      }
    } else {
      const msg = `${change}: unmatched or duplicate scenario ${scenario}`;
      gaps.push(msg);
      issues.push(makeIssue(change, 'unmatched_scenario', 'gap', msg, { scenario }));
    }

    const referencedFiles = [...new Set(verification.match(FILE_REF_RE) ?? [])];
    const missingFiles = referencedFiles.filter((rel) => !fs.existsSync(path.join(cwd, rel)));
    for (const missing of missingFiles) {
      const msg = `${change} [${scenario}]: referenced test file does not exist: ${missing}`;
      errors.push(msg);
      issues.push(makeIssue(change, 'missing_test_file', 'error', msg, { scenario }));
    }

    const manual = isManualRow(verification, evidence);
    if (!referencedFiles.length && !manual) {
      const msg = `${change} [${scenario}]: no concrete verification target`;
      gaps.push(msg);
      issues.push(makeIssue(change, 'malformed_evidence', 'gap', msg, { scenario }));
    }

    const failedOrSkipped = FAILED_OR_SKIPPED_RE.test(evidence);
    if (failedOrSkipped) {
      const msg = `${change} [${scenario}]: failed or skipped test cannot satisfy verification evidence`;
      errors.push(msg);
      issues.push(makeIssue(change, 'failed_or_skipped_evidence', 'error', msg, { scenario }));
    } else if (
      !PASS_OR_APPROVED_RE.test(evidence) ||
      !REVISION_OR_DATE_RE.test(evidence) ||
      PENDING_OR_UNVERIFIED_RE.test(evidence)
    ) {
      const msg = `${change} [${scenario}]: missing run, revision or dated approval`;
      gaps.push(msg);
      const category: TraceIssueCategory = manual ? 'manual_verification_pending' : 'malformed_evidence';
      issues.push(makeIssue(change, category, 'gap', msg, { scenario }));
    }

    rows.push({
      scenario,
      ...(matchedScenarioId ? { scenarioId: matchedScenarioId } : {}),
      verification,
      bead,
      evidence,
      referencedFiles,
      missingFiles,
    });
  }

  for (const missingScenario of remaining) {
    const label = missingScenario.id
      ? `${missingScenario.title} [id: ${missingScenario.id}]`
      : missingScenario.title;
    const msg = `${change}: missing scenario ${label}`;
    gaps.push(msg);
    issues.push(makeIssue(change, 'missing_scenario_row', 'gap', msg, { scenario: label }));
  }

  return {
    change,
    verificationFile,
    exists: true,
    rows,
    errors,
    gaps,
    issues,
    categoryCounts: summarizeCategoryCounts(issues),
  };
}

export function buildTraceBaseline(
  issues: readonly TraceIssue[],
  recordedAt = new Date().toISOString(),
): TraceBaseline {
  const uniqueByKey = new Map<string, TraceIssue>();
  for (const issue of issues) {
    if (!uniqueByKey.has(issue.key)) {
      uniqueByKey.set(issue.key, issue);
    }
  }
  const sortedKeys = [...uniqueByKey.keys()].sort();
  const dedupedIssues = sortedKeys
    .map((key) => uniqueByKey.get(key))
    .filter((i): i is TraceIssue => i !== undefined);

  return {
    schema_version: 1,
    recorded_at: recordedAt,
    categories: summarizeCategoryCounts(dedupedIssues),
    entries: sortedKeys,
  };
}

/**
 * Drops the number of scenarios from a recorded key. With it, every added scenario meant an edit of the
 * one shared baseline file, and sessions working on different changes collided there.
 */
function stableKey(entry: string): string {
  return entry.replace(/(\|missing_verification_file\|.*missing verification\.md) \(\d+ scenarios\)$/, '$1');
}

export function compareWithBaseline(
  issues: readonly TraceIssue[],
  baseline: TraceBaseline,
  baselineFile: string,
  scopedChanges?: readonly string[],
): BaselineComparison {
  const baselineEntries = [...new Set(baseline.entries.map(stableKey))];
  const baselineSet = new Set(baselineEntries);
  const currentEntries = [...new Set(issues.map((i) => i.key))].sort();
  const currentSet = new Set(currentEntries);

  let inheritedCount = 0;
  const newRegressions: string[] = [];
  for (const entry of currentEntries) {
    if (baselineSet.has(entry)) {
      inheritedCount += 1;
    } else {
      newRegressions.push(entry);
    }
  }

  const scopeSet = scopedChanges ? new Set(scopedChanges) : undefined;
  const resolvedSinceBaseline = baselineEntries
    .filter((entry) => {
      if (scopeSet) {
        const entryChange = entry.split('|')[0] ?? '';
        if (!scopeSet.has(entryChange)) return false;
      }
      return !currentSet.has(entry);
    })
    .sort();

  return {
    baselineFile,
    inheritedCount,
    newRegressions,
    resolvedSinceBaseline,
  };
}

export const DEFAULT_BASELINE_REL_PATH = path.join('engineering', 'evidence', 'trace-baseline.json');

function parseCliArgs(argv: readonly string[]): {
  strict: boolean;
  all: boolean;
  baseline: boolean;
  updateBaseline: boolean;
  baselineFile?: string;
  changes: string[];
} {
  let strict = false;
  let all = false;
  let baseline = false;
  let updateBaseline = false;
  let baselineFile: string | undefined;
  const changes: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;
    if (arg === '--strict') {
      strict = true;
    } else if (arg === '--all') {
      all = true;
    } else if (arg === '--baseline') {
      baseline = true;
    } else if (arg === '--update-baseline') {
      updateBaseline = true;
    } else if (arg === '--baseline-file' && i + 1 < argv.length) {
      baselineFile = argv[i + 1];
      i += 1;
    } else if (!arg.startsWith('-')) {
      changes.push(arg);
    }
  }

  return { strict, all, baseline, updateBaseline, baselineFile, changes };
}

function main(): void {
  const cli = parseCliArgs(process.argv.slice(2));
  const cwd = process.cwd();
  const checkAll = cli.all || cli.changes.length === 0;
  let changes: string[] = [];

  if (checkAll) {
    const root = path.join(cwd, 'openspec', 'changes');
    if (fs.existsSync(root)) {
      changes = fs
        .readdirSync(root, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name !== 'archive')
        .map((d) => d.name)
        .sort();
    }
  } else {
    changes = cli.changes;
  }

  const reports = changes.map((c) => checkVerificationTrace(c, cwd));
  const results = reports.filter((r) => r.exists);
  const gaps = reports.flatMap((r) => r.gaps);
  const allErrors = results.flatMap((r) => r.errors);
  const allIssues = reports.flatMap((r) => r.issues);
  const categoryCounts = summarizeCategoryCounts(allIssues);

  const baselinePath = cli.baselineFile
    ? path.resolve(cwd, cli.baselineFile)
    : path.join(cwd, DEFAULT_BASELINE_REL_PATH);

  if (cli.updateBaseline) {
    const snapshot = buildTraceBaseline(allIssues);
    fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
    fs.writeFileSync(baselinePath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
    console.log(
      JSON.stringify(
        {
          totalChanges: reports.length,
          gapCount: gaps.length,
          checkedChanges: results.length,
          totalRows: results.reduce((n, r) => n + r.rows.length, 0),
          errors: allErrors,
          categoryCounts,
          baselineFile: path.relative(cwd, baselinePath),
          baselineEntryCount: snapshot.entries.length,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (cli.baseline) {
    const hardErrors: string[] = allIssues
      .filter((i) => i.category === 'failed_or_skipped_evidence')
      .map((i) => i.message);

    let comparison: BaselineComparison | undefined;
    try {
      const raw = fs.readFileSync(baselinePath, 'utf8');
      const parsed = JSON.parse(raw) as TraceBaseline;
      if (!parsed || !Array.isArray(parsed.entries)) {
        throw new Error('Baseline file missing valid entries array');
      }
      comparison = compareWithBaseline(
        allIssues,
        parsed,
        path.relative(cwd, baselinePath),
        checkAll ? undefined : changes,
      );
    } catch (err) {
      hardErrors.push(
        `Failed to load baseline ${path.relative(cwd, baselinePath)}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    console.log(
      JSON.stringify(
        {
          totalChanges: reports.length,
          gapCount: gaps.length,
          gaps: cli.strict ? gaps : undefined,
          checkedChanges: results.length,
          totalRows: results.reduce((n, r) => n + r.rows.length, 0),
          errors: hardErrors.length > 0 ? hardErrors : allErrors,
          categoryCounts,
          baselineFile: comparison?.baselineFile ?? path.relative(cwd, baselinePath),
          inheritedCount: comparison?.inheritedCount ?? 0,
          newRegressions: comparison?.newRegressions ?? [],
          resolvedSinceBaseline: comparison?.resolvedSinceBaseline ?? [],
        },
        null,
        2,
      ),
    );

    if (hardErrors.length > 0 || (comparison?.newRegressions.length ?? 0) > 0) {
      process.exit(1);
    }
    return;
  }

  console.log(
    JSON.stringify(
      {
        totalChanges: reports.length,
        gapCount: gaps.length,
        gaps: cli.strict ? gaps : undefined,
        checkedChanges: results.length,
        totalRows: results.reduce((n, r) => n + r.rows.length, 0),
        errors: allErrors,
        categoryCounts,
      },
      null,
      2,
    ),
  );
  if (allErrors.length > 0 || (cli.strict && gaps.length > 0)) process.exit(1);
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
