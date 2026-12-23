import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../../..');
const SRC = join(ROOT, 'src');

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? walk(join(dir, entry.name))
        : /\.(?:[cm]?ts|[cm]?js|tsx|jsx)$/.test(entry.name)
          ? [join(dir, entry.name)]
          : [],
    )
    .sort();
}

function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, (_m, pre: string) => pre);
}

const IMPORT_PATTERNS = [
  /\b(?:import|export)\s+(?:type\s+)?[^'"`;]*?\sfrom\s+['"]([^'"]+)['"]/g,
  /\bimport\s+['"]([^'"]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

function collectImportSpecifiers(code: string): { spec: string; line: number }[] {
  const out: { spec: string; line: number }[] = [];
  for (const re of IMPORT_PATTERNS) {
    for (const m of code.matchAll(re)) {
      out.push({
        spec: m[1] ?? '',
        line: code.slice(0, m.index).split('\n').length,
      });
    }
  }
  return out;
}

const ADAPTERS = ['src/game/hud/character/d3Adapter.ts', 'src/game/hud/debug/d3Graph.ts'];

describe('D3 adapter hygiene', () => {
  test('direct D3 packages and declarations match the adapters exactly', () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    const used = new Set(
      ADAPTERS.flatMap((path) =>
        collectImportSpecifiers(stripComments(readFileSync(join(ROOT, path), 'utf8')))
          .map(({ spec }) => spec)
          .filter((spec) => spec.startsWith('d3-')),
      ),
    );
    const direct = Object.keys(manifest.dependencies).filter((name) => /^d3(?:-|$)/.test(name));
    const types = Object.keys(manifest.devDependencies).filter((name) => /^@types\/d3(?:-|$)/.test(name));
    expect(direct.sort()).toEqual([...used].sort());
    expect(types.sort()).toEqual([...used].sort().map((name) => `@types/${name}`));
  });

  test("zero modules under src/ import from the 'd3' root barrel", () => {
    const violations: string[] = [];
    for (const absPath of walk(SRC)) {
      const code = stripComments(readFileSync(absPath, 'utf8'));
      for (const { spec, line } of collectImportSpecifiers(code)) {
        if (spec === 'd3' || spec.startsWith('d3/')) {
          violations.push(`${relative(ROOT, absPath)}:${line} imports '${spec}'`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test('d3-* sub-packages are only imported in the d3 adapters', () => {
    const violations: string[] = [];
    for (const absPath of walk(SRC)) {
      const relPath = relative(ROOT, absPath);
      if (ADAPTERS.includes(relPath)) continue;
      const code = stripComments(readFileSync(absPath, 'utf8'));
      for (const { spec, line } of collectImportSpecifiers(code)) {
        if (spec.startsWith('d3-')) {
          violations.push(`${relPath}:${line} imports '${spec}' outside the d3 adapters`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test('librarySamples.ts routes D3 imports through ../character/d3Adapter', () => {
    const librarySamplesPath = join(SRC, 'game/hud/debug/librarySamples.ts');
    const code = stripComments(readFileSync(librarySamplesPath, 'utf8'));
    const specs = collectImportSpecifiers(code).map((entry) => entry.spec);
    expect(specs).toContain('../character/d3Adapter');
    expect(specs).not.toContain('d3');
  });

  test('d3Adapter.ts exports narrow D3 symbols required by librarySamples.ts', () => {
    const adapterPath = join(SRC, 'game/hud/character/d3Adapter.ts');
    const code = stripComments(readFileSync(adapterPath, 'utf8'));
    const specs = collectImportSpecifiers(code).map((entry) => entry.spec);
    expect(specs.every((spec) => spec.startsWith('d3-'))).toBe(true);
    expect(code).toContain('curveLinearClosed');
    expect(code).toContain('lineRadial');
    expect(code).toContain('scaleLinear');
  });
});
