/**
 * Architecture boundaries (ARCHITECTURE.md, "Modularity rules"; AGENTS.md rules 1, 3 to 5).
 *
 * Walks src/, parses every import and fails, naming file, line and import, when:
 *
 * (a) a file under src/sim imports `three`, a browser-only package, src/engine or src/game;
 * (b) the engine imports game code or the HUD imports the story runtime;
 * (c) a third-party library that has an adapter is imported anywhere but its adapter file,
 *     or a package with no adapter and no "core" status is imported at all;
 * (d) `Math.random(` or `Date.now(` appears in code (not comments) under src/sim;
 * (e) anything imports the bare `three` entry instead of `three/webgpu`, `three/tsl` or `three/addons/*`.
 *
 * Violations that exist today are listed in ALLOWLIST below, each with a reason and a gap number
 * in ARCHITECTURE.md. The test passes on them and fails on every new one. An allowlist entry that
 * no longer matches anything also fails, so the list only shrinks.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../../..');
const SRC = join(ROOT, 'src');

/** One library and the only file (or folder, ending in `/`) allowed to import it. */
const ADAPTERS: Readonly<Record<string, readonly string[]>> = {
  '@yantra-core/sutra': ['src/sim/ai/sutraRules.ts', 'src/sim/npc/'],
  yuka: ['src/sim/ai/yukaAgent.ts', 'src/sim/npc/'],
  'rot-js': ['src/sim/level/rotAdapter.ts'],
  '@homie-rocks/scatter': ['src/sim/level/scatterAdapter.ts'],
  'pure-rand': ['src/sim/rng.ts'],
  'simplex-noise': ['src/sim/level/generate.ts'],
  'three.quarks': ['src/game/view/fx/quarks.ts'],
  'tsl-textures': ['src/engine/materials/tslTextures.ts'],
  'camera-controls': ['src/engine/cameraRig.ts'],
  'stats-gl': ['src/engine/statsOverlay.ts'],
  'three-mesh-bvh': ['src/engine/physics/bvh.ts'],
  flatbush: ['src/sim/spatial/flatbushIndex.ts'],
  d3: [
    'src/game/hud/inventoryViz.ts',
    'src/game/hud/character/d3Adapter.ts',
    'src/game/hud/debug/d3Graph.ts',
  ],
  gsap: ['src/engine/gsapUi.ts', 'src/engine/gsapThree.ts', 'src/engine/motion.ts'],
  '@fontsource/noto-sans': ['src/game/hud/index.ts'],
  inkjs: ['src/game/story/index.ts'],
  tone: ['src/engine/audio/boot.ts'],
  zzfx: ['src/engine/audio/boot.ts'],
  xstate: ['src/game/flow.ts', 'src/game/hud/overlayMachine.ts'],
  'tracery-grammar': ['src/sim/lore/traceryLore.ts', 'src/sim/npc/'],
  zustand: ['src/game/hud/index.ts'],
  nanoevents: ['src/engine/bus.ts'],
  'idb-keyval': ['src/game/storage.ts'],
};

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

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
    )
    .sort();
}

/** Blanks comments, keeping line breaks so line numbers stay right. */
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

function imports(code: string): { spec: string; line: number }[] {
  const out: { spec: string; line: number }[] = [];
  for (const re of IMPORT_PATTERNS) {
    for (const m of code.matchAll(re)) {
      out.push({ spec: m[1] ?? '', line: code.slice(0, m.index).split('\n').length });
    }
  }
  return out;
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
    if (existsSync(c) && statSync(c).isFile()) return relative(ROOT, c);
  }
  return null;
}

const matches = (a: Allowed, file: string, target: string) =>
  a.target === target && (a.file.endsWith('/') ? file.startsWith(a.file) : a.file === file);

function scan(): { violations: Violation[]; used: Set<Allowed> } {
  const violations: Violation[] = [];
  const used = new Set<Allowed>();
  const report = (v: Violation) => {
    const hit = ALLOWLIST.find((a) => matches(a, v.file, v.target));
    if (hit) used.add(hit);
    else violations.push(v);
  };
  for (const abs of walk(SRC)) {
    const file = relative(ROOT, abs);
    const code = stripComments(readFileSync(abs, 'utf8'));
    const inSim = file.startsWith('src/sim/');
    const inEngine = file.startsWith('src/engine/');
    for (const { spec, line } of imports(code)) {
      if (spec.startsWith('.')) {
        const target = resolveLocal(abs, spec);
        if (!target) continue;
        const layer = target.split('/').slice(0, 2).join('/');
        if (inSim && (layer === 'src/engine' || layer === 'src/game'))
          report({ file, line, spec, target: layer, rule: '(a) src/sim imports another layer' });
        if (file.startsWith('src/game/hud/') && target.startsWith('src/game/story/'))
          report({ file, line, spec, target, rule: 'HUD must use the story contract' });
        if (inEngine && layer === 'src/game')
          report({ file, line, spec, target: layer, rule: '(b) src/engine imports src/game' });
        continue;
      }
      if (spec.startsWith('node:')) continue;
      const pkg = packageOf(spec);
      if (spec === 'three')
        report({
          file,
          line,
          spec,
          target: pkg,
          rule: "(e) bare 'three': use three/webgpu, three/tsl or three/addons",
        });
      if (inSim && BROWSER_ONLY.has(pkg))
        report({ file, line, spec, target: pkg, rule: '(a) src/sim imports a browser-only package' });
      const adapters = ADAPTERS[pkg];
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
          rule: '(c) package has no adapter: add one and list it here',
        });
      }
    }
    if (inSim) {
      code.split('\n').forEach((text, i) => {
        for (const [re, what] of [
          [/\bMath\.random\s*\(/, 'Math.random('],
          [/\bDate\.now\s*\(/, 'Date.now('],
        ] as const) {
          if (re.test(text))
            report({
              file,
              line: i + 1,
              spec: what,
              target: what,
              rule: '(d) wall clock or unseeded random in src/sim',
            });
        }
      });
    }
  }
  return { violations, used };
}

describe('architecture boundaries', () => {
  const { violations, used } = scan();

  test('no new boundary violations (fix the import, do not extend the allowlist)', () => {
    const lines = violations.map((v) => `${v.file}:${v.line} imports '${v.spec}': ${v.rule}`);
    expect(lines, `New architecture violations:\n${lines.join('\n')}`).toEqual([]);
  });

  test('every committed allowlist entry still matches a real violation', () => {
    const stale = ALLOWLIST.filter((a) => !a.inFlight && !used.has(a)).map((a) => `${a.file} -> ${a.target}`);
    expect(stale, `Fixed, so remove from ALLOWLIST and from the gaps list:\n${stale.join('\n')}`).toEqual([]);
  });

  test('every installed library in ADAPTERS has its adapter file', () => {
    const pkgJson = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    const installed = new Set(Object.keys(pkgJson.dependencies ?? {}));
    const missing = Object.entries(ADAPTERS)
      .filter(([pkg]) => installed.has(pkg))
      .flatMap(([pkg, files]) => files.map((f) => [pkg, f] as const))
      .filter(([, f]) => !f.endsWith('/') && !existsSync(join(ROOT, f)))
      .map(([pkg, f]) => `${pkg}: ${f}`);
    expect(missing, `Adapter files that do not exist:\n${missing.join('\n')}`).toEqual([]);
  });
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
  const ids = new Set(screens.map(({ file }) => relative(ROOT, file)));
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
      if (target && ids.has(target)) violations.push([relative(ROOT, file), line, target]);
    }
  }
  expect(violations).toEqual([]);
});

test('frame presentation stays independent of full simulation snapshots', () => {
  // A summary walks every paint cell and enemy. Only explicit snapshots need that work.
  const presentation = readFileSync(join(SRC, 'game/game/present.ts'), 'utf8');
  expect(presentation).not.toContain('sim/summary');
});
