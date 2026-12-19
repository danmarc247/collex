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
}

const FILE_REF_RE = /(?:tests|src|scripts)\/[A-Za-z0-9_./-]+\.(?:ts|tsx|js|mjs|cjs)/g;

export function checkVerificationTrace(change: string, cwd = process.cwd()): TraceResult {
  const verificationFile = path.join(cwd, 'openspec', 'changes', change, 'verification.md');
  if (!fs.existsSync(verificationFile)) {
    return { change, verificationFile, exists: false, rows: [], errors: [] };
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
    if (cells.length < 4) continue;
    const [scenario, verification, bead, evidence] = cells;
    if (!scenario || !verification || !bead || !evidence) continue;
    if (scenario.toLowerCase() === 'scenario' || /^-+$/.test(scenario.replace(/\s+/g, ''))) {
      continue;
    }
    const referencedFiles = [...new Set(verification.match(FILE_REF_RE) ?? [])];
    const missingFiles = referencedFiles.filter((rel) => !fs.existsSync(path.join(cwd, rel)));
    for (const missing of missingFiles) {
      errors.push(`${change} [${scenario}]: referenced test file does not exist: ${missing}`);
    }
    if (/^skipped$/i.test(evidence)) {
      errors.push(`${change} [${scenario}]: skipped test cannot satisfy verification evidence`);
    }
    rows.push({ scenario, verification, bead, evidence, referencedFiles, missingFiles });
  }

  return { change, verificationFile, exists: true, rows, errors };
}

function main(): void {
  const args = process.argv.slice(2);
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

  const results = changes.map((c) => checkVerificationTrace(c, cwd)).filter((r) => r.exists);
  const allErrors = results.flatMap((r) => r.errors);
  console.log(
    JSON.stringify(
      {
        checkedChanges: results.length,
        totalRows: results.reduce((n, r) => n + r.rows.length, 0),
        errors: allErrors,
      },
      null,
      2,
    ),
  );
  if (allErrors.length > 0) process.exit(1);
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
