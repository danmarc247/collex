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
    const code = stripComments(readFileSync(abs, 'utf8'));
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
    const installed = new Set(Object.keys(pkgJson.dependencies ?? {}).map(packageOf));
    const missing = Object.entries(ADAPTERS)
      .filter(([pkg]) => installed.has(packageOf(pkg)))
      .flatMap(([pkg, files]) => files.map((f) => [pkg, f] as const))
      .filter(([, f]) => !f.endsWith('/') && !existsSync(join(ROOT, f)))
      .map(([pkg, f]) => `${pkg}: ${f}`);
    expect(missing, `Adapter files that do not exist:\n${missing.join('\n')}`).toEqual([]);
  });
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
  expect(deepImport('game/game/loop.ts', 'game/hud/state.ts', yes)).toBe(false);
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
