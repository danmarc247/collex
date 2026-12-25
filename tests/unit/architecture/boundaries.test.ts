/**
 * Architecture boundaries (ARCHITECTURE.md, "Modularity rules"; AGENTS.md rules 1, 3 to 5).
 *
 * Walks src/, parses every import and fails, naming file, line and import, when:
 *
 * (a) a file under src/sim imports `three`, a browser-only package, src/engine or src/game;
 * (b) the engine imports game code or the HUD imports the story runtime;
 * (c) a third-party library that has an adapter is imported anywhere but its adapter file
 *     (including CSS `@import` and `url(...)` package specifiers), or a package with no adapter
 *     and no "core" status is imported at all;
 * (d) wall-clock, unseeded random, timer, network, crypto, or DOM/host globals (`Math.random(`,
 *     `Date.now(`, `new Date`, `Date(`, `performance`, `crypto`, timers/microtasks, `window`/
 *     `document`/storage/`HTMLElement`/`globalThis`, `fetch(`) appear in code (not comments or
 *     strings) under src/sim;
 * (f) a file reaches past the `index.ts` of another folder into a file that is no contract file
 *     (`types.ts`, `schema.ts` and CONTRACT_FILES in scripts/architecture-layers.ts);
 * (e) anything imports the bare `three` entry instead of `three/webgpu`, `three/tsl` or `three/addons/*`.
 *
 * Violations that exist today are listed in ALLOWLIST below, each with a reason and a gap number
 * in ARCHITECTURE.md. The test passes on them and fails on every new one. An allowlist entry that
 * no longer matches anything also fails, so the list only shrinks.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, test } from 'vitest';

import {
  CONTRACT_FILES,
  deepImport,
  folderOf,
  layerViolation,
  presentationViolation,
} from '../../../scripts/architecture-layers';

const ROOT = resolve(import.meta.dirname, '../../..');
const SRC = join(ROOT, 'src');

/** One library and the only file (or folder, ending in `/`) allowed to import it. */
const ADAPTERS: Readonly<Record<string, readonly string[]>> = JSON.parse(
  readFileSync(join(ROOT, 'engineering/policies/library-adapters.json'), 'utf8'),
);

/** Libraries that are the platform itself and are imported directly, within their layer rules. */
const CORE = new Set(['three', 'koota', 'zod']);

/** Packages that need a browser (DOM, WebAudio, IndexedDB, WebGPU) and never belong in src/sim. */
const BROWSER_ONLY = new Set([
  'three',
  'three.quarks',
  'tsl-textures',
  'camera-controls',
  'three-mesh-bvh',
  'stats-gl',
  'd3',
  'gsap',
  '@fontsource-variable/bodoni-moda',
  '@fontsource/ibm-plex-mono',
  '@fontsource/inter',
  '@fontsource/noto-sans',
  'tone',
  'zzfx',
  'idb-keyval',
  'zustand',
  'nanoevents',
]);

interface Allowed {
  /** src-relative file, or a folder prefix ending in `/`. */
  file: string;
  /** Package name (after `d3-*` folding) or `src/<layer>` for a layer import. */
  target: string;
  /** Gap number in ARCHITECTURE.md and one line of reason. */
  why: string;
  /** Work in the working tree that was not committed when the entry was added; exempt from the stale check. */
  inFlight?: boolean;
}

// ---------------------------------------------------------------------------------------------
// ALLOWLIST: violations that exist today. Remove an entry when its gap is fixed. Never add one
// without adding the matching gap to ARCHITECTURE.md.
// ---------------------------------------------------------------------------------------------
const ALLOWLIST: readonly Allowed[] = [];

interface Violation {
  file: string;
  line: number;
  spec: string;
  target: string;
  rule: string;
}

function walk(dir: string, ext = '.ts'): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name), ext) : e.name.endsWith(ext) ? [join(dir, e.name)] : [],
    )
    .sort();
}

/** Blanks comments, keeping line breaks so line numbers stay right. */
function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, (_m, pre: string) => pre);
}

/** Blanks comments and string literal text (keeping `${...}` template expressions and line breaks). */
function stripCommentsAndStrings(text: string): string {
  const out: string[] = [];
  const templateBraces: number[] = [];
  let inTemplate = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i] ?? '';
    const next = text[i + 1] ?? '';

    if (inTemplate) {
      if (ch === '\\' && i + 1 < text.length) {
        out.push(' ', next === '\n' ? '\n' : ' ');
        i += 2;
      } else if (ch === '`') {
        out.push(' ');
        inTemplate = false;
        i += 1;
      } else if (ch === '$' && next === '{') {
        out.push('  ');
        templateBraces.push(1);
        inTemplate = false;
        i += 2;
      } else {
        out.push(ch === '\n' ? '\n' : ' ');
        i += 1;
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') {
        out.push(' ');
        i += 1;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      out.push('  ');
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        out.push(text[i] === '\n' ? '\n' : ' ');
        i += 1;
      }
      if (i < text.length) {
        out.push('  ');
        i += 2;
      }
      continue;
    }

    if (ch === "'" || ch === '"') {
      const quote = ch;
      out.push(' ');
      i += 1;
      while (i < text.length && text[i] !== quote) {
        if (text[i] === '\\' && i + 1 < text.length) {
          out.push(' ', text[i + 1] === '\n' ? '\n' : ' ');
          i += 2;
        } else {
          out.push(text[i] === '\n' ? '\n' : ' ');
          i += 1;
        }
      }
      if (i < text.length) {
        out.push(' ');
        i += 1;
      }
      continue;
    }

    if (ch === '`') {
      out.push(' ');
      inTemplate = true;
      i += 1;
      continue;
    }

    if (templateBraces.length > 0) {
      if (ch === '{') {
        templateBraces.push((templateBraces.pop() ?? 1) + 1);
        out.push(ch);
        i += 1;
        continue;
      }
      if (ch === '}') {
        const depth = (templateBraces.pop() ?? 1) - 1;
        if (depth === 0) {
          out.push(' ');
          inTemplate = true;
        } else {
          templateBraces.push(depth);
          out.push(ch);
        }
        i += 1;
        continue;
      }
    }

    out.push(ch);
    i += 1;
  }

  return out.join('');
}

const SIM_ISOLATION_RULE =
  '(d) wall clock, timer, host global, network, crypto or unseeded random in src/sim';

const SIM_ISOLATION_PATTERNS: readonly [RegExp, (match: RegExpMatchArray) => string][] = [
  [/\bMath\.random\s*\(/g, () => 'Math.random('],
  [/\bDate\.now\s*\(/g, () => 'Date.now('],
  [/\bnew\s+Date\b/g, () => 'new Date'],
  [/(?<!\.|\bnew\s+)\bDate\s*\(/g, () => 'Date('],
  [/(?<!\.)\bperformance\b(?!\s*\??:)/g, () => 'performance'],
  [/(?<!\.)\bcrypto\b(?!\s*\??:)/g, () => 'crypto'],
  [
    /(?<!\.)\b(setTimeout|setInterval|requestAnimationFrame|cancelAnimationFrame|queueMicrotask)\s*\(/g,
    (m) => `${m[1]}(`,
  ],
  [
    /(?<!\.)\b(window|document|navigator|localStorage|sessionStorage|indexedDB|HTMLElement|globalThis)\b(?!\s*\??:)/g,
    (m) => m[1] ?? m[0],
  ],
  [/(?<!\.)\bfetch\s*\(/g, () => 'fetch('],
];

function checkSimIsolation(file: string, rawCode: string): Violation[] {
  const violations: Violation[] = [];
  const code = stripCommentsAndStrings(rawCode);
  code.split('\n').forEach((text, i) => {
    for (const [re, label] of SIM_ISOLATION_PATTERNS) {
      for (const match of text.matchAll(re)) {
        const what = label(match);
        violations.push({
          file,
          line: i + 1,
          spec: what,
          target: what,
          rule: SIM_ISOLATION_RULE,
        });
      }
    }
  });
  return violations;
}

/** Blanks CSS block comments without touching strings or keeping wrong line numbers. */
function stripCssComments(text: string): string {
  return text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g, (m) =>
    m.startsWith('/*') ? m.replace(/[^\n]/g, ' ') : m,
  );
}

const IMPORT_PATTERNS = [
  /\b(?:import|export)\s+(?:type\s+)?[^'"`;]*?\sfrom\s+['"]([^'"]+)['"]/g,
  /\bimport\s+['"]([^'"]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

function imports(code: string): { spec: string; line: number }[] {
  const out: { spec: string; line: number }[] = [];
  for (const re of IMPORT_PATTERNS) {
    for (const m of code.matchAll(re)) {
      out.push({ spec: m[1] ?? '', line: code.slice(0, m.index).split('\n').length });
    }
  }
  return out;
}

const CSS_SPECIFIER_PATTERNS = [
  /(?<![\w-])@import\s+(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')/gi,
  /(?<![\w-])url\(\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|([^)'"\s]+))\s*\)/gi,
];

const CSS_URL_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

function cssSpecifiers(code: string): { spec: string; line: number }[] {
  const out: { spec: string; line: number }[] = [];
  for (const re of CSS_SPECIFIER_PATTERNS) {
    for (const m of code.matchAll(re)) {
      const spec = m[1] ?? m[2] ?? m[3] ?? '';
      out.push({ spec, line: code.slice(0, m.index).split('\n').length });
    }
  }
  return out;
}

function isCssPackageSpecifier(spec: string): boolean {
  const trimmed = spec.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    CSS_URL_SCHEME.test(trimmed)
  ) {
    return false;
  }
  const clean = trimmed.split(/[?#]/)[0] ?? '';
  if (!clean) return false;
  if (clean.startsWith('@')) return /^@[^/]+\/[^/]+/.test(clean);
  if (clean.includes('/')) return true;
  if (clean.includes('.') && !Object.hasOwn(ADAPTERS, clean) && !CORE.has(clean)) return false;
  return true;
}

function checkCssSource(
  file: string,
  rawCode: string,
  localExists?: (relPath: string) => boolean,
): { violations: Violation[]; packages: Set<string> } {
  const violations: Violation[] = [];
  const packages = new Set<string>();
  const code = stripCssComments(rawCode);
  const inSim = file.startsWith('src/sim/');
  for (const { spec, line } of cssSpecifiers(code)) {
    const trimmed = spec.trim();
    if (!isCssPackageSpecifier(trimmed)) continue;
    const clean = trimmed.split(/[?#]/)[0] ?? '';
    if (localExists?.(clean)) continue;
    if (file.startsWith('src/shared/')) {
      violations.push({ file, line, spec: trimmed, target: trimmed, rule: 'shared imports a package' });
      continue;
    }
    const pkg = packageOf(clean);
    packages.add(pkg);
    if (inSim && BROWSER_ONLY.has(pkg)) {
      violations.push({
        file,
        line,
        spec: trimmed,
        target: pkg,
        rule: '(a) src/sim imports a browser-only package',
      });
    }
    const adapters =
      (Object.hasOwn(ADAPTERS, clean) ? ADAPTERS[clean] : undefined) ??
      (Object.hasOwn(ADAPTERS, pkg) ? ADAPTERS[pkg] : undefined);
    if (adapters) {
      if (!adapters.some((a) => (a.endsWith('/') ? file.startsWith(a) : a === file))) {
        violations.push({
          file,
          line,
          spec: trimmed,
          target: pkg,
          rule:
            adapters.length > 0
              ? `(c) CSS import outside its adapter ${adapters.join(', ')}`
              : '(c) package is forbidden by library-adapters.json',
        });
      }
    } else if (!CORE.has(pkg)) {
      violations.push({
        file,
        line,
        spec: trimmed,
        target: pkg,
        rule: '(c) package has no adapter: register one in library-adapters.json',
      });
    }
  }
  return { violations, packages };
}

function scanCss(): { violations: Violation[]; packagesByFile: Map<string, Set<string>> } {
  const violations: Violation[] = [];
  const packagesByFile = new Map<string, Set<string>>();
  for (const abs of walk(SRC, '.css')) {
    const file = relative(ROOT, abs).split(sep).join('/');
    const localExists = (relPath: string) => {
      const candidate = resolve(dirname(abs), relPath);
      return existsSync(candidate) && statSync(candidate).isFile();
    };
    const result = checkCssSource(file, readFileSync(abs, 'utf8'), localExists);
    violations.push(...result.violations);
    if (result.packages.size > 0) packagesByFile.set(file, result.packages);
  }
  return { violations, packagesByFile };
}

/** `three/webgpu` -> `three`, `@a/b/c` -> `@a/b`, `d3-scale` -> `d3`. */
function packageOf(spec: string): string {
  const parts = spec.split('/');
  const pkg = spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? spec);
  return /^d3(-|$)/.test(pkg) ? 'd3' : pkg;
}

function resolveLocal(fromAbs: string, spec: string): string | null {
  const base = resolve(dirname(fromAbs), spec);
  for (const c of [base, `${base}.ts`, join(base, 'index.ts')]) {
    if (existsSync(c) && statSync(c).isFile()) return relative(ROOT, c).split(sep).join('/');
  }
  return null;
}

const matches = (a: Allowed, file: string, target: string) =>
  a.target === target && (a.file.endsWith('/') ? file.startsWith(a.file) : a.file === file);

const hasIndex = (folder: string) => existsSync(join(SRC, folder, 'index.ts'));

function scan(): { violations: Violation[]; used: Set<Allowed> } {
  const violations: Violation[] = [];
  const used = new Set<Allowed>();
  const report = (v: Violation) => {
    const hit = ALLOWLIST.find((a) => matches(a, v.file, v.target));
    if (hit) used.add(hit);
    else violations.push(v);
  };
  for (const abs of walk(SRC)) {
    const file = relative(ROOT, abs).split(sep).join('/');
    const raw = readFileSync(abs, 'utf8');
    const code = stripComments(raw);
    const inSim = file.startsWith('src/sim/');

    const violation = presentationViolation(file.slice(4), code);
    if (violation) report({ file, line: 1, spec: 'world', target: 'ECS', rule: violation });
    for (const { spec, line } of imports(code)) {
      if (spec.startsWith('.')) {
        const target = resolveLocal(abs, spec);
        if (!target) continue;
        const layer = target.split('/').slice(0, 2).join('/');
        if (inSim && target === 'src/shared/usage.ts' && file !== 'src/sim/core/usage.ts')
          report({ file, line, spec, target, rule: 'Simulation must use the write-only usage adapter' });
        const rule = layerViolation(file.slice(4), target.slice(4));
        if (rule) report({ file, line, spec, target: layer, rule });
        if (deepImport(file.slice(4), target.slice(4), hasIndex))
          report({ file, line, spec, target, rule: `(f) deep import: use ${layer}/index.ts` });
        continue;
      }
      if (file.startsWith('src/shared/'))
        report({ file, line, spec, target: spec, rule: 'shared imports a package' });
      if (spec.startsWith('node:')) continue;
      const pkg = packageOf(spec);
      if (
        pkg === 'three' &&
        spec !== 'three/webgpu' &&
        spec !== 'three/tsl' &&
        !spec.startsWith('three/addons/')
      )
        report({
          file,
          line,
          spec,
          target: pkg,
          rule: '(e) unsupported Three entry: use three/webgpu, three/tsl or three/addons',
        });
      if (inSim && BROWSER_ONLY.has(pkg))
        report({ file, line, spec, target: pkg, rule: '(a) src/sim imports a browser-only package' });
      const adapters = ADAPTERS[spec] ?? ADAPTERS[pkg];
      if (adapters) {
        if (!adapters.some((a) => (a.endsWith('/') ? file.startsWith(a) : a === file)))
          report({
            file,
            line,
            spec,
            target: pkg,
            rule: `(c) import outside its adapter ${adapters.join(', ')}`,
          });
      } else if (!CORE.has(pkg)) {
        report({
          file,
          line,
          spec,
          target: pkg,
          rule: '(c) package has no adapter: register one in library-adapters.json',
        });
      }
    }
    if (inSim) {
      for (const hit of checkSimIsolation(file, raw)) report(hit);
    }
  }
  return { violations, used };
}

describe('architecture boundaries', () => {
  const { violations, used } = scan();
  const pkgJson = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  const installed = new Set(Object.keys(pkgJson.dependencies ?? {}).map(packageOf));

  test('no new boundary violations (fix the import, do not extend the allowlist)', () => {
    const lines = violations.map((v) => `${v.file}:${v.line} imports '${v.spec}': ${v.rule}`);
    expect(lines, `New architecture violations:\n${lines.join('\n')}`).toEqual([]);
  });

  test('every committed allowlist entry still matches a real violation', () => {
    const stale = ALLOWLIST.filter((a) => !a.inFlight && !used.has(a)).map((a) => `${a.file} -> ${a.target}`);
    expect(stale, `Fixed, so remove from ALLOWLIST and from the gaps list:\n${stale.join('\n')}`).toEqual([]);
  });

  test('every installed library in ADAPTERS has its adapter file', () => {
    const missing = Object.entries(ADAPTERS)
      .filter(([pkg]) => installed.has(packageOf(pkg)))
      .flatMap(([pkg, files]) => files.map((f) => [pkg, f] as const))
      .filter(([, f]) => !f.endsWith('/') && !existsSync(join(ROOT, f)))
      .map(([pkg, f]) => `${pkg}: ${f}`);
    expect(missing, `Adapter files that do not exist:\n${missing.join('\n')}`).toEqual([]);
  });

  test('every runtime dependency in package.json is accounted for in ADAPTERS or CORE', () => {
    const unregistered = [...installed]
      .filter((pkg) => !Object.hasOwn(ADAPTERS, pkg) && !CORE.has(pkg))
      .sort();
    expect(
      unregistered,
      `Runtime dependencies missing from library-adapters.json or CORE:\n${unregistered.join('\n')}`,
    ).toEqual([]);
  });

  test('CSS @import and url() package specifiers stay inside their adapters', () => {
    const { violations: cssViolations, packagesByFile } = scanCss();
    const lines = cssViolations.map((v) => `${v.file}:${v.line} references '${v.spec}': ${v.rule}`);
    expect(lines, `CSS adapter violations:\n${lines.join('\n')}`).toEqual([]);
    expect([...(packagesByFile.get('src/game/hud/fonts.css') ?? [])].sort()).toEqual([
      '@fontsource-variable/bodoni-moda',
      '@fontsource/ibm-plex-mono',
      '@fontsource/inter',
      '@fontsource/noto-sans',
    ]);
  });
});

test('CSS scanner enforces adapter allowlists and ignores non-package URLs', () => {
  const allowedCss = [
    '/* @import "@rogue/commented.css"; url("@fontsource/inter/commented.woff2") */',
    '@import "./styles/base.css";',
    '@import "../base.css";',
    '@import "/root.css";',
    '@import "local.css";',
    '@import "https://example.com/a.css";',
    '@import "http://example.com/b.css";',
    '.icon { background: url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\'/%3E"); }',
    '.clip { clip-path: url(#mask); background: url(icon.svg); }',
    '@font-face { src: url("@fontsource/inter/files/inter-latin-400-normal.woff2") format("woff2"); }',
  ].join('\n');
  expect(checkCssSource('src/game/hud/fonts.css', allowedCss).violations).toEqual([]);

  const outsideAdapter = [
    '@import "@fontsource/inter/400.css";',
    "@import '@fontsource/ibm-plex-mono/400.css';",
    '@import url("@fontsource-variable/bodoni-moda/index.css");',
    '@font-face { src: url(@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2); }',
    ".fx { background: url( 'd3-scale/theme.css?inline' ); }",
  ].join('\n');
  const outsideViolations = checkCssSource('src/game/hud/hud.css', outsideAdapter).violations;
  expect(outsideViolations.map((v) => [v.line, v.target])).toEqual([
    [1, '@fontsource/inter'],
    [2, '@fontsource/ibm-plex-mono'],
    [3, '@fontsource-variable/bodoni-moda'],
    [4, '@fontsource/noto-sans'],
    [5, 'd3'],
  ]);

  const unregistered = '@import "unknown-ui-kit/theme.css";\n.bg { background: url("@acme/icons/a.svg"); }';
  expect(checkCssSource('src/game/hud/hud.css', unregistered).violations.map((v) => v.target)).toEqual([
    'unknown-ui-kit',
    '@acme/icons',
  ]);

  const simBrowserOnly = '@import "@fontsource/inter/400.css";';
  expect(checkCssSource('src/sim/illegal.css', simBrowserOnly).violations.map((v) => v.rule)).toEqual([
    '(a) src/sim imports a browser-only package',
    '(c) CSS import outside its adapter src/game/hud/fonts.css',
  ]);
});

test('sim isolation scanner catches wall-clock, timer, network, crypto and host globals without false positives', () => {
  const open = '$' + '{';
  const allowedSim = [
    '// Math.random() Date.now() new Date() Date() performance.now() crypto.randomUUID()',
    '/* setTimeout(fn, 0) setInterval(fn, 1) requestAnimationFrame(fn) cancelAnimationFrame(1) queueMicrotask(fn) */',
    '/* window document navigator localStorage sessionStorage indexedDB HTMLElement globalThis fetch("/x") */',
    'const prose = \'window document navigator performance crypto Date.now() Math.random() fetch("/a")\';',
    'const more = "new Date() Date() localStorage sessionStorage indexedDB HTMLElement globalThis setTimeout(fn, 0)";',
    `const tpl = \`static text mentioning window, performance, crypto, and \\${open}Date.now()}\`;`,
    `const nested = \`${open}({ performance: 1, crypto: 2 }).performance + state.window + ctx?.document}\`;`,
    'type Config = { performance: number; crypto?: string; window?: number; document?: string; navigator?: boolean; localStorage?: string; sessionStorage?: string; indexedDB?: string; HTMLElement?: string; globalThis?: string };',
    'const obj = { performance: 1, crypto: 2, window: 3, document: 4 };',
    'const calls = api.fetch("/x") + clock.Date() + timer.setTimeout(fn, 0) + host?.crypto;',
  ].join('\n');
  expect(checkSimIsolation('src/sim/allowed.ts', allowedSim)).toEqual([]);

  const disallowedSim = [
    'const a = Math.random();',
    'const b = Date.now();',
    'const c = new Date();',
    'const d = Date();',
    'const e = performance.now();',
    'const f = performance?.now();',
    'const g = crypto.randomUUID();',
    'setTimeout(() => {}, 10);',
    'setInterval(() => {}, 10);',
    'requestAnimationFrame(() => {});',
    'cancelAnimationFrame(1);',
    'queueMicrotask(() => {});',
    'const h = window?.innerWidth;',
    'const i = document.body;',
    'const j = navigator.userAgent;',
    "const k = localStorage.getItem('k');",
    "sessionStorage.setItem('k', 'v');",
    "indexedDB.open('save');",
    'const l = x instanceof HTMLElement;',
    'const m = globalThis.value;',
    "void fetch('/api');",
    `const n = \`id-${open}Date.now()}-${open}window.name}\`;`,
  ].join('\n');
  expect(checkSimIsolation('src/sim/illegal.ts', disallowedSim).map((v) => [v.line, v.target])).toEqual([
    [1, 'Math.random('],
    [2, 'Date.now('],
    [3, 'new Date'],
    [4, 'Date('],
    [5, 'performance'],
    [6, 'performance'],
    [7, 'crypto'],
    [8, 'setTimeout('],
    [9, 'setInterval('],
    [10, 'requestAnimationFrame('],
    [11, 'cancelAnimationFrame('],
    [12, 'queueMicrotask('],
    [13, 'window'],
    [14, 'document'],
    [15, 'navigator'],
    [16, 'localStorage'],
    [17, 'sessionStorage'],
    [18, 'indexedDB'],
    [19, 'HTMLElement'],
    [20, 'globalThis'],
    [21, 'fetch('],
    [22, 'Date.now('],
    [22, 'window'],
  ]);
});

test('a new import past the index of another folder is rejected', () => {
  const yes = () => true;
  expect(deepImport('game/hud/panel.ts', 'sim/systems/rating.ts', hasIndex)).toBe(true);
  expect(deepImport('sim/step.ts', 'sim/enemies/lateZoneBosses.ts', hasIndex)).toBe(true);
  expect(deepImport('game/view/level/index.ts', 'engine/physics/bvh.ts', hasIndex)).toBe(true);
  expect(deepImport('game/game/loop.ts', 'game/hud/settings.ts', hasIndex)).toBe(true);
  expect(deepImport('game/hud/panel.ts', 'sim/systems/index.ts', yes)).toBe(false);
  expect(deepImport('sim/systems/loot.ts', 'sim/systems/rating.ts', yes)).toBe(false);
  expect(deepImport('game/hud/panel.ts', 'sim/level/hubs/types.ts', yes)).toBe(false);
  expect(deepImport('game/hud/panel.ts', 'sim/level/schema.ts', yes)).toBe(false);
  expect(deepImport('game/game/loop.ts', 'game/contracts/hudState.ts', yes)).toBe(false);
  expect(deepImport('game/game/loop.ts', 'game/story/narrator.ts', yes)).toBe(false);
  expect(deepImport('game/hud/panel.ts', 'sim/step.ts', yes)).toBe(false);
});

test('every declared contract file exists and another folder imports it', () => {
  const imported = new Set(
    walk(SRC).flatMap((abs) => {
      const from = folderOf(relative(SRC, abs).split(sep).join('/'));
      return imports(stripComments(readFileSync(abs, 'utf8')))
        .map(({ spec }) => (spec.startsWith('.') ? resolveLocal(abs, spec)?.slice(4) : undefined))
        .filter((target) => target && folderOf(target) !== from);
    }),
  );
  expect(CONTRACT_FILES.filter((file) => !file.endsWith('/') && !imported.has(file))).toEqual([]);
});

test('HUD screens do not import other screens', () => {
  const modules = walk(join(SRC, 'game/hud')).map((file) => ({
    file,
    code: stripComments(readFileSync(file, 'utf8')),
  }));
  // The shared shell is a factory, not a screen.
  const screens = modules.filter(
    ({ file, code }) =>
      file !== join(SRC, 'game/hud/dialog.ts') &&
      /\bcreateDialog\(\s*\{|\brole:\s*['"]dialog['"]|class:\s*['"]minimap-overlay['"]/.test(code),
  );
  const ids = new Set(screens.map(({ file }) => relative(ROOT, file).split(sep).join('/')));
  expect([...ids]).toEqual(
    expect.arrayContaining([
      'src/game/hud/menus/pause.ts',
      'src/game/hud/settings.ts',
      'src/game/hud/stations/index.ts',
      'src/game/hud/inventory/panel.ts',
      'src/game/hud/minimap/overlay.ts',
    ]),
  );
  const violations = [];
  for (const { file, code } of screens) {
    for (const { spec, line } of imports(code)) {
      if (!spec.startsWith('.')) continue;
      const target = resolveLocal(file, spec);
      if (target && ids.has(target))
        violations.push([relative(ROOT, file).split(sep).join('/'), line, target]);
    }
  }
  expect(violations).toEqual([]);
});

test('frame presentation stays independent of full simulation snapshots', () => {
  // A summary walks every paint cell and enemy. Only explicit snapshots need that work.
  const presentation = readFileSync(join(SRC, 'game/game/present.ts'), 'utf8');
  expect(presentation).not.toContain('sim/summary');
});

test('Enforced module boundaries reject clock bypasses and sector-private imports', () => {
  expect(layerViolation('game/hud/panel.ts', 'sim/step.ts')).toBeTruthy();
  expect(layerViolation('game/hud/panel.ts', 'sim/commands.ts')).toBeTruthy();
  expect(layerViolation('game/sectors/sector1.ts', 'game/sectors/sector2.ts')).toBeTruthy();
  expect(layerViolation('sim/sectors/sector1Adapter.ts', 'sim/sectors/sector2Adapter.ts')).toBeTruthy();
  expect(
    layerViolation('sim/systems/flow/sector1/state.ts', 'sim/systems/flow/sector3/state.ts'),
  ).toBeTruthy();
  expect(layerViolation('sim/level/place.ts', 'sim/world/traits.ts')).toBeTruthy();
  expect(layerViolation('sim/enemies/ecology.ts', 'sim/level/schema.ts')).toBeTruthy();
  expect(layerViolation('sim/systems/loot.ts', 'sim/step.ts')).toBeTruthy();
  expect(layerViolation('sim/newFolder/a.ts', 'sim/core/rng.ts')).toBeTruthy();
  expect(layerViolation('sim/level/placement.ts', 'sim/enemies/ecology.ts')).toBeUndefined();
  expect(layerViolation('sim/step.ts', 'sim/world/sim.ts')).toBeUndefined();
  expect(layerViolation('game/sectors/sector1.ts', 'shared/sectorCatalog.ts')).toBeUndefined();
  expect(layerViolation('game/contracts/simTransport.ts', 'sim/step.ts')).toBeUndefined();
  expect(presentationViolation('game/view/actors/index.ts', 'sim.world.query(Enemy)')).toBeTruthy();
  expect(presentationViolation('game/worldUi/menu.ts', 'sim?.world?.get(Run)')).toBeTruthy();
  expect(presentationViolation('game/hud/gear.ts', 'observeInventory(sim)')).toBeUndefined();
});

/** `sim.a.b = x`, `sim.n += 1` and `sim.n++`, but not comparisons, arrow functions or local variables. */
const SIM_WRITE =
  /(?<![\w$])sim(?:\s+as\s+\w+\))?(?:[?!]?\.\w+|\[[^\]]+\])+\s*(?:(?:[-+*/%|&^]|\|\||&&|\?\?)?=(?![=>])|\+\+|--)/g;

test('the game never assigns simulation state, it calls a function of the simulation', () => {
  for (const write of [
    'sim.prologue = x;',
    '(sim as SimInternal).a.b += 1;',
    'deps.sim.level.zoneId ??= y',
    'sim.n++',
  ])
    expect(write.match(SIM_WRITE), write).not.toBeNull();
  for (const read of [
    'if (sim.level.theme === x)',
    'const a = sim.tick;',
    'sim.a <= 3',
    'f(sim, () => sim.b)',
  ])
    expect(read.match(SIM_WRITE), read).toBeNull();

  const writes = [...walk(join(SRC, 'game')), ...walk(join(SRC, 'engine'))].flatMap((file) =>
    [...stripComments(readFileSync(file, 'utf8')).matchAll(SIM_WRITE)].map(
      ([write]) => `${relative(ROOT, file)}: ${write}`,
    ),
  );
  expect(writes).toEqual([]);
});
