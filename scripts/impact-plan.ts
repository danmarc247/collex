#!/usr/bin/env node
/**
 * Dependency-aware impact collector, OPA Rego v1 policy evaluator, and controlled
 * verification executor (`scripts/impact-plan.ts`).
 *
 * Read-only by default (`npm run impact`, `npm run verify:plan`).
 * Only `--execute` runs approved check identifiers from the fixed `CHECK_REGISTRY`.
 * Never executes arbitrary shell commands supplied by policy data.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface CheckCommand {
  readonly cmd: string;
  readonly args: readonly string[];
  readonly description: string;
}

/** Controlled command registry: policy outputs ONLY check IDs from this fixed allowlist. */
export const CHECK_REGISTRY: Readonly<Record<string, CheckCommand>> = {
  typecheck: { cmd: 'npm', args: ['run', 'typecheck'], description: 'TypeScript 7.1.2 type check' },
  lint: { cmd: 'npm', args: ['run', 'lint'], description: 'Biome lint and format check' },
  architecture_check: {
    cmd: 'npm',
    args: ['run', 'architecture:check'],
    description: 'dependency-cruiser architectural boundary check',
  },
  unit_tests: { cmd: 'npm', args: ['test'], description: 'Vitest unit & Node integration tests' },
  browser_tests: {
    cmd: 'npm',
    args: ['run', 'test:browser'],
    description: 'Vitest Chromium browser integration tests',
  },
  visual_check: {
    cmd: 'npm',
    args: ['run', 'test:smoke'],
    description: 'Playwright WebGL2 boot & visual smoke check',
  },
  build: { cmd: 'npm', args: ['run', 'build'], description: 'Vite production bundle build' },
  e2e_tests: { cmd: 'npm', args: ['run', 'test:e2e'], description: 'Playwright E2E acceptance suite' },
  story_build: {
    cmd: 'npm',
    args: ['run', 'story:build'],
    description: 'Compile Ink story scripts to public/story/collex.json',
  },
  story_tests: {
    cmd: 'npx',
    args: ['vitest', 'run', 'tests/unit/story/'],
    description: 'Ink story compilation, director & triad unit tests',
  },
  asset_validation: {
    cmd: 'npx',
    args: ['vitest', 'run', 'tests/unit/level/tilesetProps.test.ts', 'tests/unit/actors/'],
    description: 'Asset manifest, prop & actor GLB validation tests',
  },
  openspec_validate: {
    cmd: 'npx',
    args: ['openspec', 'validate', '--all'],
    description: 'OpenSpec structural specification validation',
  },
  spec_trace: {
    cmd: 'npm',
    args: ['run', 'spec:trace'],
    description: 'OpenSpec verification.md scenario-to-test traceability check',
  },
  engineering_consistency: {
    cmd: 'npx',
    args: ['vitest', 'run', 'tests/unit/workflow/'],
    description: 'Engineering workflow, bridge & policy consistency checks',
  },
  policy_test: {
    cmd: 'npm',
    args: ['run', 'policy:test'],
    description: 'Native OPA Rego v1 policy unit tests',
  },
  workflow_integration: {
    cmd: 'npx',
    args: ['vitest', 'run', 'tests/unit/workflow/'],
    description: 'Isolated OpenSpec + Beads + OPA workflow integration tests',
  },
  dependency_audit: {
    cmd: 'npm',
    args: ['run', 'architecture:check'],
    description: 'Dependency graph & boundary compatibility check',
  },
};

export interface ImpactInput {
  changed_files: string[];
  added_files: string[];
  renamed_files: string[];
  deleted_files: string[];
  git_base: string;
  git_head: string;
  working_tree_dirty: boolean;
  affected_projects: string[];
  static_dependency_paths: Record<string, string[]>;
  recorded_test_dependencies: Record<string, string[]>;
  openspec_scenarios: string[];
  architecture_constraints: string[];
  evidence_fresh: boolean;
  evidence_complete: boolean;
  execution_context: 'local' | 'ci';
  owner_instructions: string[];
}

export interface VerificationPlan {
  policy_version: string;
  permitted: boolean;
  impact_classification: 'verified_no_impact' | 'scoped_impact' | 'unknown_impact' | 'incomplete_analysis';
  required_checks: string[];
  excluded_checks: Array<{ check: string; reason: string }>;
  reasons: string[];
  supporting_evidence: Record<string, unknown>;
  unresolved_dependencies: string[];
  required_human_decisions: string[];
  evidence_freshness: Record<string, unknown>;
}

function resolveOpaBin(cwd: string): string {
  const local = path.join(cwd, '.tools', 'bin', process.platform === 'win32' ? 'opa.exe' : 'opa');
  if (fs.existsSync(local)) return local;
  return 'opa';
}

function resolveNxBin(cwd: string): string | null {
  const rootBin = path.join(cwd, 'node_modules', '.bin', process.platform === 'win32' ? 'nx.cmd' : 'nx');
  if (fs.existsSync(rootBin)) return rootBin;
  const local = path.join(
    cwd,
    '.tools',
    'nx',
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'nx.cmd' : 'nx',
  );
  return fs.existsSync(local) ? local : null;
}

function collectGitFiles(
  cwd: string,
  base: string,
): {
  changed: string[];
  added: string[];
  renamed: string[];
  deleted: string[];
  dirty: boolean;
  head: string;
} {
  let head = 'HEAD';
  try {
    head = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
  } catch {
    head = 'unknown';
  }

  const changed = new Set<string>();
  const added = new Set<string>();
  const renamed = new Set<string>();
  const deleted = new Set<string>();

  try {
    const diffOut = execFileSync('git', ['diff', '--name-status', base], {
      cwd,
      encoding: 'utf8',
    });
    for (const line of diffOut.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const parts = line.split('\t');
      const status = parts[0] ?? '';
      const file = parts[parts.length - 1] ?? '';
      if (!file) continue;
      changed.add(file);
      if (status.startsWith('A')) added.add(file);
      else if (status.startsWith('R')) renamed.add(file);
      else if (status.startsWith('D')) deleted.add(file);
    }
  } catch {
    // Base may not exist in shallow/fresh repo; rely on working tree below.
  }

  let dirty = false;
  try {
    const statusOut = execFileSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' });
    for (const line of statusOut.split(/\r?\n/)) {
      if (!line.trim()) continue;
      dirty = true;
      const code = line.slice(0, 2);
      const file = line
        .slice(3)
        .trim()
        .replace(/^.* -> /, '');
      if (!file) continue;
      changed.add(file);
      if (code.includes('?') || code.includes('A')) added.add(file);
      if (code.includes('D')) deleted.add(file);
      if (code.includes('R')) renamed.add(file);
    }
  } catch {
    dirty = false;
  }

  return {
    changed: [...changed].sort(),
    added: [...added].sort(),
    renamed: [...renamed].sort(),
    deleted: [...deleted].sort(),
    dirty,
    head,
  };
}

function collectNxAffected(cwd: string, files: string[]): { projects: string[]; ok: boolean } {
  const nxBin = resolveNxBin(cwd);
  if (!nxBin || files.length === 0) {
    return { projects: [], ok: nxBin !== null };
  }
  try {
    const out = execFileSync(
      nxBin,
      ['show', 'projects', '--affected', `--files=${files.join(',')}`, '--json'],
      {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, NX_DAEMON: 'false', NX_NO_CLOUD: 'true', NX_INTERACTIVE: 'false' },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    ).trim();
    const start = out.indexOf('[');
    if (start === -1) return { projects: [], ok: false };
    const parsed = JSON.parse(out.slice(start)) as unknown;
    return { projects: Array.isArray(parsed) ? (parsed as string[]).sort() : [], ok: true };
  } catch {
    return { projects: [], ok: false };
  }
}

function collectVitestRecordedDeps(
  cwd: string,
  files: string[],
): {
  records: Record<string, string[]>;
  available: boolean;
} {
  const vitestCacheRoot = path.join(cwd, 'node_modules', '.vite', 'vitest');
  const candidates: string[] = [path.join(vitestCacheRoot, 'dependencies.json')];
  if (fs.existsSync(vitestCacheRoot)) {
    for (const entry of fs.readdirSync(vitestCacheRoot, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        candidates.push(path.join(vitestCacheRoot, entry.name, 'dependencies.json'));
      }
    }
  }
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) return { records: {}, available: false };

  try {
    const raw = JSON.parse(fs.readFileSync(found, 'utf8')) as {
      version?: number;
      projects?: Record<string, { modules?: string[]; files?: Record<string, { deps?: number[] }> }>;
    };
    const records: Record<string, string[]> = {};
    if (raw.version === 2 && raw.projects) {
      for (const proj of Object.values(raw.projects)) {
        const mods = proj.modules ?? [];
        const testFiles = proj.files ?? {};
        for (const file of files) {
          const normalized = file.replace(/\\/g, '/');
          const matched = new Set<string>(records[file] ?? []);
          for (const [testPath, entry] of Object.entries(testFiles)) {
            const deps = entry.deps ?? [];
            if (deps.some((idx) => mods[idx]?.replace(/\\/g, '/').endsWith(normalized))) {
              matched.add(testPath.replace(/\\/g, '/'));
            }
          }
          if (matched.size > 0) records[file] = [...matched].sort();
        }
      }
    }
    return { records, available: true };
  } catch {
    return { records: {}, available: false };
  }
}

export function buildImpactInput(opts: {
  cwd?: string;
  base?: string;
  files?: string[];
  context?: 'local' | 'ci';
}): ImpactInput {
  const cwd = opts.cwd ?? process.cwd();
  const base = opts.base ?? 'HEAD';
  const explicit = opts.files && opts.files.length > 0;
  const git = explicit
    ? {
        changed: [...new Set(opts.files)].sort(),
        added: [] as string[],
        renamed: [] as string[],
        deleted: [] as string[],
        dirty: false,
        head: 'explicit',
      }
    : collectGitFiles(cwd, base);

  const nx = collectNxAffected(cwd, git.changed);
  const vitest = collectVitestRecordedDeps(cwd, git.changed);

  return {
    changed_files: git.changed,
    added_files: git.added,
    renamed_files: git.renamed,
    deleted_files: git.deleted,
    git_base: base,
    git_head: git.head,
    working_tree_dirty: git.dirty,
    affected_projects: nx.projects,
    static_dependency_paths: {},
    recorded_test_dependencies: vitest.records,
    openspec_scenarios: [],
    architecture_constraints: [
      'sim-no-three',
      'sim-no-engine-or-game',
      'engine-no-game',
      'no-webgl-legacy-three-root',
      'no-dev-deps-in-src',
    ],
    evidence_fresh: true,
    evidence_complete: nx.ok,
    execution_context: opts.context ?? (process.env.CI ? 'ci' : 'local'),
    owner_instructions: [],
  };
}

export function evaluateVerificationPlan(input: ImpactInput, cwd = process.cwd()): VerificationPlan {
  const opaBin = resolveOpaBin(cwd);
  const policyDir = path.join(cwd, 'engineering', 'policies');
  const raw = execFileSync(
    opaBin,
    ['eval', '--data', policyDir, '--stdin-input', '--format', 'raw', 'data.collex.verification.plan'],
    {
      cwd,
      input: JSON.stringify(input),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  ).trim();
  return JSON.parse(raw) as VerificationPlan;
}

export function resolveApprovedCommands(checkIds: readonly string[]): Array<{
  id: string;
  command: CheckCommand;
}> {
  const resolved: Array<{ id: string; command: CheckCommand }> = [];
  for (const id of checkIds) {
    const entry = CHECK_REGISTRY[id];
    if (!entry) {
      throw new Error(`Refusing to execute unregistered check identifier: "${id}"`);
    }
    resolved.push({ id, command: entry });
  }
  return resolved;
}

function parseCliArgs(argv: string[]): {
  base?: string;
  files?: string[];
  json: boolean;
  execute: boolean;
} {
  let base: string | undefined;
  let files: string[] | undefined;
  let json = false;
  let execute = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') json = true;
    else if (arg === '--execute') execute = true;
    else if (arg === '--base' && argv[i + 1]) {
      base = argv[++i];
    } else if (arg?.startsWith('--base=')) {
      base = arg.slice('--base='.length);
    } else if (arg === '--files' && argv[i + 1]) {
      files = argv[++i]
        ?.split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg?.startsWith('--files=')) {
      files = arg
        .slice('--files='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return { base, files, json, execute };
}

function main(): void {
  const parsed = parseCliArgs(process.argv.slice(2));
  const input = buildImpactInput({ base: parsed.base, files: parsed.files });
  const plan = evaluateVerificationPlan(input);

  if (parsed.json || !parsed.execute) {
    console.log(
      JSON.stringify(
        { input_summary: { files: input.changed_files, affected_projects: input.affected_projects }, plan },
        null,
        2,
      ),
    );
  }

  if (parsed.execute) {
    if (!plan.permitted) {
      console.error('Verification execution not permitted by policy.');
      process.exit(1);
    }
    const commands = resolveApprovedCommands(plan.required_checks);
    for (const { id, command } of commands) {
      console.log(`\n=== Executing approved check: ${id} (${command.cmd} ${command.args.join(' ')}) ===`);
      execFileSync(command.cmd, [...command.args], { stdio: 'inherit' });
    }
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
