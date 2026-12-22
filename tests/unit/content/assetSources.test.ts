import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

/** Every shipped asset has a proven origin: AGENTS.md rule 7. */
const ROOT = resolve(import.meta.dirname, '../../..');
/** Build settings, not an asset. */
const NOT_AN_ASSET = new Set(['public/assets/project.json']);

const FILES = readdirSync(join(ROOT, 'public/assets'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) =>
    join(entry.parentPath, entry.name)
      .slice(ROOT.length + 1)
      .replaceAll('\\', '/'),
  )
  .filter((file) => !NOT_AN_ASSET.has(file));

/** Files whose origin nobody recorded. They are to be replaced (Collex-kubw); this list may only get shorter. */
const UNPROVEN = [
  'bloom_triptych',
  'cyanotype_cells',
  'ferrofluid_wave',
  'projection_waterfall',
  'scanline_monolith',
  'subdeck_media',
  'turing_medallion',
].map((name) => `public/assets/murals/mural_${name}.webp`);

interface Row {
  readonly line: number;
  readonly cells: readonly string[];
  readonly patterns: readonly string[];
}

/** Paths in a cell, `{a,b}` and `*` included. */
const pathsIn = (cell: string): string[] => cell.match(/public\/assets\/(?:\{[^}]*\}|[^\s,(){}`])+/g) ?? [];

const ROWS: Row[] = readFileSync(join(ROOT, 'assets-src/SOURCES.md'), 'utf8')
  .split('\n')
  .map((text, i) => ({ text, line: i + 1 }))
  .filter(({ text }) => text.startsWith('|') && !/^\|\s*(-|File or pack)/.test(text))
  .map(({ text, line }) => {
    const cells = text
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    return { line, cells, patterns: pathsIn(cells[0] ?? '') };
  });

/** `*` stays inside its folder, a path that ends in `/` covers the folder. */
function matcher(pattern: string): RegExp {
  const body = pattern
    .replace(/[.+^$()|[\]\\]/g, '\\$&')
    .replace(
      /\{([^}]*)\}/g,
      (_, names: string) =>
        `(${names
          .split(',')
          .map((n) => n.trim())
          .join('|')})`,
    )
    .replaceAll('*', '[^/]*');
  return new RegExp(`^${body}${pattern.endsWith('/') ? '.*' : ''}$`);
}

const isUnproven = (row: Row): boolean => row.cells[3] === 'not proven';

const PATTERNS = ROWS.flatMap((row) => row.patterns.map((p) => ({ line: row.line, p, re: matcher(p) })));

describe('assets-src/SOURCES.md', () => {
  test('every file under public/assets has a line', () => {
    expect(FILES.length).toBeGreaterThan(400);
    expect(FILES.filter((file) => !PATTERNS.some(({ re }) => re.test(file)))).toEqual([]);
  });

  test('every line names a file that is shipped', () => {
    const dead = PATTERNS.filter(({ re }) => !FILES.some((file) => re.test(file)));
    expect(dead.map(({ line, p }) => `${line}: ${p}`)).toEqual([]);
    expect(ROWS.filter((row) => row.patterns.length === 0).map((row) => row.line)).toEqual([]);
  });

  test('every line has a source, an address, a licence and a date', () => {
    const bad = ROWS.filter((row) => !isUnproven(row)).filter(({ cells }) => {
      const [, source, url, licence, addedBy, date] = cells;
      const own = url === 'local (project-authored)';
      return !(
        cells.length === 6 &&
        source &&
        (own || /^https:\/\/\S+/.test(url ?? '')) &&
        /^(CC0|AGPL-3\.0)/.test(licence ?? '') &&
        addedBy &&
        /^\d{4}-\d{2}-\d{2}$/.test(date ?? '')
      );
    });
    expect(bad.map((row) => `${row.line}: ${row.cells.join(' | ')}`)).toEqual([]);
  });

  test('no further file has an unproven origin', () => {
    expect(ROWS.filter(isUnproven).flatMap((row) => row.patterns)).toEqual(UNPROVEN);
  });

  test('a line for our own work names the script that makes it', () => {
    const own = ROWS.filter((row) => row.cells[2] === 'local (project-authored)');
    expect(own.length).toBeGreaterThan(0);
    const scripts = new Set(readdirSync(join(ROOT, 'scripts')));
    const without = own.filter((row) => {
      const script = /`scripts\/([\w.-]+)`/.exec(row.cells[1] ?? '')?.[1];
      return !script || !scripts.has(script);
    });
    expect(without.map((row) => row.line)).toEqual([]);
  });
});
