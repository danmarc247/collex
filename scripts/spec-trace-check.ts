#!/usr/bin/env node
/**
 * Scenario-to-test traceability verifier (`scripts/spec-trace-check.ts`).
 *
 * Inspects `openspec/changes/<change>/verification.md` markdown tables:
 *   | Scenario | Verification | Bead | Evidence |
 * Ensures every referenced test file path exists on disk and every row has a
 * non-empty Scenario ID, Verification target, and Evidence state.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface TraceRow {
  scenario: string;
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
}

const FILE_REF_RE = /(?:tests|src|scripts|engineering|docs|openspec|story|public)\/[A-Za-z0-9_./-]+\.[\w]+/g;

export function checkVerificationTrace(change: string, cwd = process.cwd()): TraceResult {
  const verificationFile = path.join(cwd, 'openspec', 'changes', change, 'verification.md');
  const gaps: string[] = [];
  const root = path.join(cwd, 'openspec', 'changes', change, 'specs');
  const expected = new Set<string>();
  if (fs.existsSync(root))
    for (const file of fs.readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('spec.md')) continue;
      for (const match of fs
        .readFileSync(path.join(root, file), 'utf8')
        .matchAll(/^####\s+Scenario:\s*(.+)$/gm)) {
        if (match[1]) expected.add(match[1].trim());
      }
    }
  if (!fs.existsSync(verificationFile)) {
    gaps.push(`${change}: missing verification.md (${expected.size} scenarios)`);
    return { change, verificationFile, exists: false, rows: [], errors: [], gaps };
  }
  const content = fs.readFileSync(verificationFile, 'utf8');
  const lines = content.split(/\r?\n/);
  const rows: TraceRow[] = [];
  const errors: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('|') || !line.endsWith('|')) continue;
    const cells = line
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());

    const [scenario, verification, bead, evidence] = cells;
    if (!scenario || !verification || !bead || !evidence) {
      errors.push(`${change}: incomplete verification row`);
      continue;
    }
    if (scenario.toLowerCase() === 'scenario' || /^-+$/.test(scenario.replace(/\s+/g, ''))) {
      continue;
    }
    if (!expected.delete(scenario)) gaps.push(`${change}: unmatched or duplicate scenario ${scenario}`);
    const referencedFiles = [...new Set(verification.match(FILE_REF_RE) ?? [])];
    const missingFiles = referencedFiles.filter((rel) => !fs.existsSync(path.join(cwd, rel)));
    for (const missing of missingFiles) {
      errors.push(`${change} [${scenario}]: referenced test file does not exist: ${missing}`);
    }
    if (!referencedFiles.length && !/^manual\b/i.test(verification))
      gaps.push(`${change} [${scenario}]: no concrete verification target`);
    if (
      !/\b(pass(?:ed)?|approved)\b/i.test(evidence) ||
      !/\b(?:[a-f0-9]{7,40}|\d{4}-\d{2}-\d{2}|run[- #]+\d+)\b/i.test(evidence) ||
      /pending|unverified/i.test(evidence)
    )
      gaps.push(`${change} [${scenario}]: missing run, revision or dated approval`);
    if (/\b(skipped|failed|failure|fail|blocked)\b/i.test(evidence)) {
      errors.push(`${change} [${scenario}]: failed or skipped test cannot satisfy verification evidence`);
    }
    rows.push({ scenario, verification, bead, evidence, referencedFiles, missingFiles });
  }

  for (const name of expected) gaps.push(`${change}: missing scenario ${name}`);
  return { change, verificationFile, exists: true, rows, errors, gaps };
}

function main(): void {
  const strict = process.argv.includes('--strict');
  const args = process.argv.slice(2).filter((a) => a !== '--strict');
  const cwd = process.cwd();
  let changes: string[] = [];
  if (args.includes('--all') || args.length === 0) {
    const root = path.join(cwd, 'openspec', 'changes');
    if (fs.existsSync(root)) {
      changes = fs
        .readdirSync(root, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name !== 'archive')
        .map((d) => d.name)
        .sort();
    }
  } else {
    changes = args.filter((a) => !a.startsWith('-'));
  }

  const reports = changes.map((c) => checkVerificationTrace(c, cwd));
  const results = reports.filter((r) => r.exists);
  const gaps = reports.flatMap((r) => r.gaps);
  const allErrors = results.flatMap((r) => r.errors);
  console.log(
    JSON.stringify(
      {
        totalChanges: reports.length,
        gapCount: gaps.length,
        gaps: strict ? gaps : undefined,
        checkedChanges: results.length,
        totalRows: results.reduce((n, r) => n + r.rows.length, 0),
        errors: allErrors,
      },
      null,
      2,
    ),
  );
  if (allErrors.length > 0 || (strict && gaps.length > 0)) process.exit(1);
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
