/**
 * File size check (`scripts/file-size-check.ts`, change
 * `long-term-architecture-modularity-and-dereferencing`, task 6.1): a new source file has at most
 * 500 lines, and a file that was larger before the check may shrink but not grow.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  compareSizes,
  countLines,
  LIMIT_SLACK,
  LIMITS_FILE,
  lowerLimits,
  MAX_LINES,
  storeAllLimits,
} from '../../scripts/file-size-check';

const SCRIPT = resolve(import.meta.dirname, '../../scripts/file-size-check.ts');

describe('comparing file sizes with the stored limits', () => {
  test('a file without a stored limit may have 500 lines and no more', () => {
    const report = compareSizes({ 'src/a.ts': MAX_LINES, 'src/b.ts': MAX_LINES + 1 }, {});
    expect(report.tooLarge).toEqual([{ file: 'src/b.ts', lines: 501 }]);
    expect(report.ok).toBe(false);
  });

  test('a large file may stay at its limit or shrink, but not grow', () => {
    const limits = { 'src/same.ts': 900, 'src/smaller.ts': 900, 'src/grown.ts': 900 };
    const report = compareSizes({ 'src/same.ts': 900, 'src/smaller.ts': 890, 'src/grown.ts': 901 }, limits);
    expect(report.grown).toEqual([{ file: 'src/grown.ts', lines: 901, limit: 900 }]);
    expect(report.tooLarge).toEqual([]);
    expect(report.outdated).toEqual([]);
  });

  test('a limit is outdated when the file is gone, small enough, or far below it', () => {
    const limits = { 'src/gone.ts': 900, 'src/small.ts': 520, 'src/split.ts': 900 };
    const report = compareSizes({ 'src/small.ts': 500, 'src/split.ts': 900 - LIMIT_SLACK }, limits);
    expect(report.outdated).toEqual([
      { file: 'src/gone.ts', lines: null, limit: 900 },
      { file: 'src/small.ts', lines: 500, limit: 520 },
      { file: 'src/split.ts', lines: 850, limit: 900 },
    ]);
    expect(report.ok).toBe(false);
  });

  test('lowering limits never raises one and never adds one', () => {
    const limits = { 'src/gone.ts': 900, 'src/grown.ts': 900, 'src/small.ts': 700, 'src/split.ts': 900 };
    const sizes = { 'src/grown.ts': 950, 'src/new.ts': 800, 'src/small.ts': 400, 'src/split.ts': 600 };
    expect(lowerLimits(sizes, limits)).toEqual({ 'src/grown.ts': 900, 'src/split.ts': 600 });
  });

  test('storing all limits lists every file above 500 lines, sorted by path', () => {
    const limits = storeAllLimits({ 'src/z.ts': 501, 'src/a.ts': 800, 'src/m.ts': 500 });
    expect(Object.entries(limits)).toEqual([
      ['src/a.ts', 800],
      ['src/z.ts', 501],
    ]);
  });

  test('lines are counted the same with and without a final line break', () => {
    expect([
      countLines(''),
      countLines('a'),
      countLines('a\n'),
      countLines('a\nb'),
      countLines('a\r\nb\r\n'),
    ]).toEqual([0, 1, 1, 2, 2]);
  });
});

describe('command line', () => {
  const roots: string[] = [];
  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  function project(files: Record<string, number>): string {
    const root = mkdtempSync(join(tmpdir(), 'collex-size-'));
    roots.push(root);
    for (const [file, lines] of Object.entries(files)) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), 'x\n'.repeat(lines));
    }
    return root;
  }
  function writeLimitsFolder(root: string): void {
    mkdirSync(dirname(join(root, LIMITS_FILE)), { recursive: true });
  }
  const run = (cwd: string, ...args: string[]) =>
    spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' });
  const stored = (root: string) => JSON.parse(readFileSync(join(root, LIMITS_FILE), 'utf8')) as unknown;

  test('style sheets and scripts count, other files do not', () => {
    const root = project({
      'src/hud/a.css': 501,
      'src/b.ts': 501,
      'src/data.json': 9000,
      'tests/c.ts': 9000,
    });
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('src/hud/a.css');
    expect(result.stderr).toContain('src/b.ts');
    expect(result.stderr).not.toContain('data.json');
    expect(result.stderr).not.toContain('tests/c.ts');
  });

  test('growth is answered with a new module, and --rebaseline only for branches older than the check', () => {
    const root = project({ 'src/big.ts': 700 });
    writeLimitsFolder(root);
    run(root, '--rebaseline');
    writeFileSync(join(root, 'src/big.ts'), 'x\n'.repeat(701));
    const { stderr } = run(root);
    expect(stderr).toContain(
      'src/big.ts: 701 lines, its limit is 700. Put the new code into its own module.',
    );
    expect(stderr).toContain(
      'Do not raise the limit. Only after merging a branch that started before c4dfddc: npm run size:check -- --rebaseline',
    );
  });

  test('an outdated limit alone does not mention --rebaseline', () => {
    const root = project({ 'src/big.ts': 900 });
    writeLimitsFolder(root);
    run(root, '--rebaseline');
    writeFileSync(join(root, 'src/big.ts'), 'x\n'.repeat(600));
    const { stderr } = run(root);
    expect(stderr).toContain('Run: npm run size:check -- --write');
    expect(stderr).not.toContain('--rebaseline');
  });

  test('--rebaseline stores limits, --write lowers them, and growth fails afterwards', () => {
    const root = project({ 'src/big.ts': 700 });
    writeLimitsFolder(root);
    expect(run(root, '--rebaseline').status).toBe(0);
    expect(stored(root)).toEqual({ 'src/big.ts': 700 });
    expect(run(root).status).toBe(0);

    writeFileSync(join(root, 'src/big.ts'), 'x\n'.repeat(600));
    expect(run(root).status).toBe(1);
    expect(run(root, '--write').status).toBe(0);
    expect(stored(root)).toEqual({ 'src/big.ts': 600 });

    writeFileSync(join(root, 'src/big.ts'), 'x\n'.repeat(601));
    const grown = run(root);
    expect(grown.status).toBe(1);
    expect(grown.stderr).toContain('601');
    expect(run(root, '--write').status).toBe(1);
    expect(stored(root)).toEqual({ 'src/big.ts': 600 });
  });

  test('an unknown option is an error, not a silent pass', () => {
    expect(run(project({ 'src/a.ts': 1 }), '--wrte').status).toBe(2);
  });
});
