#!/usr/bin/env node
/**
 * Architecture report: parses the imports of every `src/**\/*.ts` file and prints, as Markdown
 * tables on stdout, the numbers that ARCHITECTURE.md quotes in its generated sections:
 *
 * - module catalogue (folders two levels deep under src/, file count, lines, entry file);
 * - folder-to-folder dependency edges and the Mermaid graph for them;
 * - cycles between folders;
 * - layer boundary violations (sim -> engine/game/three/DOM, engine -> game);
 * - deep imports that bypass a folder's index.ts;
 * - third-party packages and the files that import them;
 * - files over 400 lines.
 *
 * It never writes into the repository. Usage:
 *
 *   npm run arch:report                 # report on ./src
 *   node scripts/arch-report.mjs <root> # report on <root>/src (for example a `git archive` copy)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { layerViolation } from './architecture-layers.ts';
import { countLines } from './file-size-check.ts';

// Piping into `head` closes stdout early; that is not an error.
process.stdout.on('error', (err) => {
  if (err.code === 'EPIPE') process.exit(0);
  throw err;
});

const ROOT = resolve(process.argv[2] ?? '.');
const SRC = join(ROOT, 'src');
const BIG_FILE = 400;

/** Every .ts file under `dir`, sorted, as absolute paths. */
function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out.sort();
}

/** Removes block and line comments, keeping line breaks so line numbers stay right. */
export function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, (_m, pre) => pre);
}

/** All module specifiers in `text`, with the 1-based line where each appears. */
export function parseImports(text) {
  const code = stripComments(text);
  const found = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?[^'"`;]*?\sfrom\s+['"]([^'"]+)['"]/g,
    /\bimport\s+['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const re of patterns) {
    for (const m of code.matchAll(re)) {
      const line = code.slice(0, m.index).split('\n').length;
      found.push({ spec: m[1], line });
    }
  }
  return found.sort((a, b) => a.line - b.line);
}

/** Resolves a relative specifier to a src-relative .ts path, or null. */
function resolveLocal(fromFile, spec) {
  const base = resolve(dirname(fromFile), spec);
  for (const c of [base, `${base}.ts`, join(base, 'index.ts')]) {
    if (existsSync(c) && statSync(c).isFile()) return relative(SRC, c).split(sep).join('/');
  }
  return null;
}

/** Package name of a bare specifier: `three/webgpu` -> `three`, `@a/b/c` -> `@a/b`. */
export function packageOf(spec) {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** Folder key two levels deep: `sim/level/x.ts` -> `sim/level`, `sim/rng.ts` -> `sim`. */
export function folderOf(srcRel) {
  const parts = srcRel.split('/');
  return parts.length >= 3 ? `${parts[0]}/${parts[1]}` : parts[0];
}

const layerOf = (srcRel) => srcRel.split('/')[0];

const files = walk(SRC).map((abs) => {
  const rel = relative(SRC, abs).split(sep).join('/');
  const text = readFileSync(abs, 'utf8');
  return { abs, rel, lines: countLines(text), imports: parseImports(text) };
});

const folders = new Map();
const edges = new Map();
const packages = new Map();
const violations = [];
const deep = [];

for (const f of files) {
  const from = folderOf(f.rel);
  const fo = folders.get(from) ?? { files: 0, lines: 0, entry: '-' };
  fo.files += 1;
  fo.lines += f.lines;
  folders.set(from, fo);
  for (const { spec, line } of f.imports) {
    if (spec.startsWith('.')) {
      const target = resolveLocal(f.abs, spec);
      if (!target) continue;
      const to = folderOf(target);
      const rule = layerViolation(f.rel, target);
      if (rule) violations.push({ file: f.rel, line, spec, rule });
      if (to !== from) {
        const key = `${from} -> ${to}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
        // Deep import: into a sub-folder (two levels) that has an index.ts, but not via it.
        const targetDepth = target.split('/').length;
        const hasIndex = existsSync(join(SRC, to, 'index.ts'));
        if (to.includes('/') && hasIndex && !target.endsWith(`${to}/index.ts`) && targetDepth >= 3)
          deep.push({ file: f.rel, line, target });
      }
    } else {
      const pkg = packageOf(spec);
      if (layerOf(f.rel) === 'shared')
        violations.push({ file: f.rel, line, spec, rule: `shared imports ${pkg}` });
      if (spec.startsWith('node:')) continue;
      const users = packages.get(pkg) ?? new Set();
      users.add(f.rel);
      packages.set(pkg, users);
      if (
        layerOf(f.rel) === 'sim' &&
        (pkg === 'three' || ['zzfx', 'tone', 'idb-keyval', 'stats-gl'].includes(pkg))
      )
        violations.push({ file: f.rel, line, spec, rule: `sim imports ${pkg}` });
    }
  }
}
for (const [name, fo] of folders) {
  if (existsSync(join(SRC, name, 'index.ts'))) fo.entry = `src/${name}/index.ts`;
}

/** Strongly connected components of the folder graph with more than one member. */
function folderCycles() {
  const adj = new Map();
  for (const key of edges.keys()) {
    const [a, b] = key.split(' -> ');
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push(b);
  }
  let index = 0;
  const idx = new Map();
  const low = new Map();
  const stack = [];
  const on = new Set();
  const out = [];
  const visit = (v) => {
    idx.set(v, index);
    low.set(v, index);
    index += 1;
    stack.push(v);
    on.add(v);
    for (const w of adj.get(v) ?? []) {
      if (!idx.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v), low.get(w)));
      } else if (on.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
    }
    if (low.get(v) === idx.get(v)) {
      const comp = [];
      let w;
      do {
        w = stack.pop();
        on.delete(w);
        comp.push(w);
      } while (w !== v);
      if (comp.length > 1) out.push(comp.sort());
    }
  };
  for (const v of [...folders.keys()].sort()) if (!idx.has(v)) visit(v);
  return out;
}

const print = (s = '') => process.stdout.write(`${s}\n`);
const mermaidId = (name) => name.replace(/[^A-Za-z0-9]/g, '_');

print(`# Architecture report for ${relative(process.cwd(), SRC) || 'src'}`);
print();
print(`${files.length} TypeScript files, ${files.reduce((n, f) => n + f.lines, 0)} lines.`);
print();
print('## Module catalogue');
print();
print('| Folder | Files | Lines | Entry |');
print('|---|---:|---:|---|');
for (const name of [...folders.keys()].sort()) {
  const fo = folders.get(name);
  print(`| \`src/${name}\` | ${fo.files} | ${fo.lines} | ${fo.entry === '-' ? '-' : `\`${fo.entry}\``} |`);
}
print();
print('## Folder dependencies (import statements per edge)');
print();
print('| From | To | Imports |');
print('|---|---|---:|');
for (const [key, n] of [...edges].sort()) {
  const [a, b] = key.split(' -> ');
  print(`| \`${a}\` | \`${b}\` | ${n} |`);
}
print();
print('Mermaid, layer level (folders collapsed to their top-level layer):');
print();
const layerEdges = new Map();
for (const [key, n] of edges) {
  const [a, b] = key.split(' -> ').map((x) => x.split('/')[0]);
  if (a !== b) layerEdges.set(`${a} -> ${b}`, (layerEdges.get(`${a} -> ${b}`) ?? 0) + n);
}
print('```mermaid');
print('flowchart LR');
for (const [key, n] of [...layerEdges].sort()) {
  const [a, b] = key.split(' -> ');
  print(`  ${mermaidId(a)} -->|${n}| ${mermaidId(b)}`);
}
print('```');
print();
print('## Folder cycles');
print();
const cycles = folderCycles();
if (cycles.length === 0) print('None.');
for (const c of cycles) print(`- ${c.map((x) => `\`${x}\``).join(', ')}`);
print();
print('## Layer boundary violations');
print();
if (violations.length === 0) print('None.');
for (const v of violations) print(`- \`src/${v.file}:${v.line}\` imports \`${v.spec}\` (${v.rule})`);
print();
print('## Deep imports that bypass an index.ts');
print();
if (deep.length === 0) print('None.');
for (const d of deep) print(`- \`src/${d.file}:${d.line}\` -> \`src/${d.target}\``);
print();
print('## Third-party packages and the files that import them');
print();
print('| Package | Files |');
print('|---|---|');
for (const pkg of [...packages.keys()].sort()) {
  const users = [...packages.get(pkg)].sort();
  print(`| \`${pkg}\` | ${users.map((u) => `\`src/${u}\``).join(', ')} |`);
}
print();
print(`## Files over ${BIG_FILE} lines`);
print();
print('| File | Lines |');
print('|---|---:|');
for (const f of files.filter((x) => x.lines > BIG_FILE).sort((a, b) => b.lines - a.lines))
  print(`| \`src/${f.rel}\` | ${f.lines} |`);
