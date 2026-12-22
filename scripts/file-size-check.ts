/**
 * File size check, part of `npm run architecture:check`.
 *
 * A file in `src/` has at most 500 lines. Files that were larger when the check was added have a
 * stored limit in `engineering/file-size-limits.json`: they may shrink but not grow.
 *
 *   npm run size:check                  fail on new large files, on growth and on outdated limits
 *   npm run size:check -- --write       lower limits to the current size; never raises or adds one
 *   npm run size:check -- --rebaseline  store all limits anew; only right after merging a branch that
 *                                       started before the check came to main (c4dfddc)
 *
 * Reasons for this design: `design.md` section 6 of the change
 * `long-term-architecture-modularity-and-dereferencing`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAX_LINES = 500;
/** A stored limit has to be lowered once the file is this many lines below it. */
export const LIMIT_SLACK = 50;
export const LIMITS_FILE = 'engineering/file-size-limits.json';
/** The commit on main that brought the check; only branches from before it may store new limits. */
const CHECK_SINCE = 'c4dfddc';
const SOURCE_FILE = /\.(ts|tsx|css)$/;

/** Path relative to the repository root, with its number of lines. */
export type LineCounts = Readonly<Record<string, number>>;

export interface SizeReport {
  /** Files above 500 lines that have no stored limit. */
  tooLarge: { file: string; lines: number }[];
  /** Files above their stored limit. */
  grown: { file: string; lines: number; limit: number }[];
  /** Limits that are no longer needed or far too high; `lines` is null when the file is gone. */
  outdated: { file: string; lines: number | null; limit: number }[];
  ok: boolean;
}

export function countLines(text: string): number {
  if (text === '') return 0;
  const breaks = text.split('\n').length - 1;
  return text.endsWith('\n') ? breaks : breaks + 1;
}

const byPath = (counts: LineCounts): [string, number][] =>
  Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

export function compareSizes(sizes: LineCounts, limits: LineCounts): SizeReport {
  const tooLarge: SizeReport['tooLarge'] = [];
  const grown: SizeReport['grown'] = [];
  const outdated: SizeReport['outdated'] = [];
  for (const [file, lines] of byPath(sizes)) {
    const limit = limits[file];
    if (limit === undefined) {
      if (lines > MAX_LINES) tooLarge.push({ file, lines });
    } else if (lines > limit) {
      grown.push({ file, lines, limit });
    }
  }
  for (const [file, limit] of byPath(limits)) {
    const lines = sizes[file] ?? null;
    if (lines === null || lines <= MAX_LINES || lines <= limit - LIMIT_SLACK) {
      outdated.push({ file, lines, limit });
    }
  }
  return { tooLarge, grown, outdated, ok: tooLarge.length + grown.length + outdated.length === 0 };
}

/** Lowers limits to the current size and drops the ones no longer needed. Never raises or adds one. */
export function lowerLimits(sizes: LineCounts, limits: LineCounts): Record<string, number> {
  const lowered: Record<string, number> = {};
  for (const [file, limit] of byPath(limits)) {
    const lines = sizes[file];
    if (lines !== undefined && lines > MAX_LINES) lowered[file] = Math.min(lines, limit);
  }
  return lowered;
}

/** Stores the current size of every file above 500 lines, also where that raises a limit. */
export function storeAllLimits(sizes: LineCounts): Record<string, number> {
  return Object.fromEntries(byPath(sizes).filter(([, lines]) => lines > MAX_LINES));
}

function readSizes(root: string): LineCounts {
  const sizes: Record<string, number> = {};
  for (const entry of readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })) {
    if (!SOURCE_FILE.test(entry)) continue;
    const file = `src/${entry.replaceAll('\\', '/')}`;
    sizes[file] = countLines(readFileSync(join(root, file), 'utf8'));
  }
  return sizes;
}

function printReport(report: SizeReport, checked: number, stored: number): void {
  if (report.ok) {
    console.log(
      `File sizes: ${checked} files checked, ${stored} with a stored limit above ${MAX_LINES} lines.`,
    );
    return;
  }
  for (const { file, lines } of report.tooLarge) {
    console.error(`${file}: ${lines} lines, a new file may have ${MAX_LINES}. Split it by meaning.`);
  }
  for (const { file, lines, limit } of report.grown) {
    console.error(`${file}: ${lines} lines, its limit is ${limit}. Put the new code into its own module.`);
  }
  if (report.tooLarge.length + report.grown.length > 0) {
    console.error(
      `Do not raise the limit. Only after merging a branch that started before ${CHECK_SINCE}: npm run size:check -- --rebaseline`,
    );
  }
  for (const { file, lines, limit } of report.outdated) {
    console.error(
      `${file}: ${lines === null ? 'no longer exists' : `${lines} lines`}, the stored limit ${limit} is outdated. Run: npm run size:check -- --write`,
    );
  }
}

function main(args: readonly string[]): number {
  const unknown = args.filter((arg) => arg !== '--write' && arg !== '--rebaseline');
  if (unknown.length > 0) {
    console.error(`Unknown option: ${unknown.join(' ')}. Known: --write, --rebaseline.`);
    return 2;
  }
  const root = process.cwd();
  const limitsPath = join(root, LIMITS_FILE);
  const sizes = readSizes(root);
  let limits: LineCounts = existsSync(limitsPath) ? JSON.parse(readFileSync(limitsPath, 'utf8')) : {};
  if (args.length > 0) {
    limits = args.includes('--rebaseline') ? storeAllLimits(sizes) : lowerLimits(sizes, limits);
    writeFileSync(limitsPath, `${JSON.stringify(limits, null, 2)}\n`);
  }
  const report = compareSizes(sizes, limits);
  printReport(report, Object.keys(sizes).length, Object.keys(limits).length);
  return report.ok ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
