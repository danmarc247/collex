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
import { z } from 'zod';
import { extractSemanticDependencies, querySemanticImpact, type SemanticEdge } from './semantic-deps.ts';
import {
  buildSemanticGraph,
  type SemanticConcept,
  type SemanticRelationship,
  traverseDownstream,
} from './semantic-registry.ts';

function contract(name: string) {
  const url = new URL(`../engineering/schemas/${name}.schema.json`, import.meta.url);
  return z.fromJSONSchema(JSON.parse(fs.readFileSync(url, 'utf8')));
}
const inputSchema = contract('impact-input');
const planSchema = contract('verification-plan');
type Edge = {
  from: string;
  to: string;
  dependency_types: string[];
  type_only: boolean;
  unresolved: boolean;
  circular: boolean;
};
type Violation = { from: string; to: string; rule: string; severity: string };
type Observation = { test_file: string; modules: string[]; stale: boolean; recorded_at: string };
type Scenario = { change: string; scenario: string; verification_targets: string[] };
type Rename = { from: string; to: string };

export interface CheckCommand {
  readonly cmd: string;
  readonly args: readonly string[];
  readonly description: string;
  readonly env?: Readonly<Record<string, string>>;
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
    env: {
      OPENSPEC_TELEMETRY: '0',
      OPENSPEC_NO_UPDATE_CHECK: '1',
      DO_NOT_TRACK: '1',
    },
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

export interface SemanticImpactSummary {
  changedConcepts: string[];
  affectedConcepts: string[];
  directImpact: string[];
  indirectImpact: string[];
  causalPaths: string[];
  expectedUnaffected: string[];
  unresolvedRelationships: string[];
  touchedVerbs: string[];
  graphComplete: boolean;
}

export interface EvidenceImpactSummary {
  invalidatedEvidence: string[];
  missingEvidence: string[];
  reusableEvidence: string[];
}

export interface WorkImpactSummary {
  affectedBeads: string[];
  conflictingClaims: string[];
  blockedDeliverables: string[];
}

export interface ImpactInput {
  changed_files: string[];
  added_files: string[];
  renamed_files: Rename[];
  deleted_files: string[];
  git_base: string;
  git_head: string;
  working_tree_dirty: boolean;
  affected_projects: string[];
  nx_tasks: Record<string, unknown>;
  static_dependency_paths: Edge[];
  semantic_dependency_paths?: SemanticEdge[];
  recorded_test_dependencies: Observation[];
  openspec_scenarios: Scenario[];
  architecture_constraints: {
    dependency_cruiser_available: boolean;
    nx_available: boolean;
    vitest_deps_available?: boolean;
    violations: Violation[];
  };
  evidence_fresh: boolean;
  evidence_complete: boolean;
  execution_context: {
    mode: 'local' | 'ci';
    stale_sources: string[];
    missing_tools: string[];
    changed_symbols?: Record<string, string[]>;
  };
  owner_instructions: { block_execution?: boolean; require_full_verify?: boolean };
  semantic_impact?: SemanticImpactSummary;
  evidence_impact?: EvidenceImpactSummary;
  work_impact?: WorkImpactSummary;
}

export interface VerificationPlan {
  policy_version: string;
  permitted: boolean;
  impact_classification: 'verified_no_impact' | 'scoped_impact' | 'unknown_impact' | 'incomplete_analysis';
  required_checks: string[];
  excluded_checks: Array<{ check: string; reason: string }>;
  reasons: string[];
  supporting_evidence: Array<{ kind: string; summary: string; paths?: string[] }>;
  unresolved_dependencies: Array<{ target: string; reason: string; source?: string }>;
  required_human_decisions: Array<{ id: string; reason: string; files?: string[]; symbols?: string[] }>;
  evidence_freshness: Record<string, unknown>;
  semantic_impact?: SemanticImpactSummary;
  evidence_impact?: EvidenceImpactSummary;
  work_impact?: WorkImpactSummary;
}

export interface SymbolImpactExplanation {
  symbol: string;
  conceptId: string;
  domain: string;
  file: string;
  proposedValue?: string;
  directImpact: string[];
  indirectImpact: string[];
  causalPaths: string[];
  expectedUnaffected: string[];
  touchedVerbs: string[];
  requiredVerification: string[];
  evidenceTargets: string[];
  humanReview: {
    required: boolean;
    reasons: string[];
    decisions: VerificationPlan['required_human_decisions'];
  };
  semanticImpact: SemanticImpactSummary;
  plan: VerificationPlan;
}

function resolveOpaBin(cwd: string): string {
  const local = path.join(cwd, '.tools', 'bin', process.platform === 'win32' ? 'opa.exe' : 'opa');
  if (fs.existsSync(local)) return local;
  return 'opa';
}

function resolveNxBin(cwd: string): string | null {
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

function collectGitFiles(cwd: string, base: string) {
  const git = (...args: string[]) =>
    execFileSync('git', ['--no-optional-locks', ...args], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    });
  const changed = new Set<string>(),
    added = new Set<string>(),
    deleted = new Set<string>();
  const renamed: Rename[] = [];
  const head = git('rev-parse', 'HEAD').trim();
  let complete = true;
  try {
    const fields = git('diff', '--name-status', '-z', '--find-renames', '--end-of-options', base, '--').split(
      '\0',
    );
    for (let i = 0; i < fields.length - 1; ) {
      const status = fields[i++] ?? '';
      const file = fields[i++] ?? '';
      changed.add(file);
      if (status.startsWith('R')) {
        const to = fields[i++] ?? '';
        renamed.push({ from: file, to });
        changed.add(to);
      } else if (status === 'A') added.add(file);
      else if (status === 'D') deleted.add(file);
    }
  } catch {
    complete = false;
  }
  const status = git('status', '--porcelain=v1', '--no-renames', '-z', '--untracked-files=all');
  for (const entry of status.split('\0').filter(Boolean)) {
    const file = entry.slice(3),
      code = entry.slice(0, 2);
    changed.add(file);
    if (/[?A]/.test(code)) added.add(file);
    if (code.includes('D')) deleted.add(file);
  }
  return {
    changed: [...changed].sort(),
    added: [...added].sort(),
    deleted: [...deleted].sort(),
    renamed,
    head,
    dirty: !!status,
    complete,
  };
}

function collectNxAffected(cwd: string, files: string[]) {
  const bin = resolveNxBin(cwd);
  const empty = { projects: [] as string[], ok: false, explanation: {} };
  if (!bin || files.length === 0) return { ...empty, ok: !!bin };
  try {
    const args = [
      'affected',
      '-t',
      'typecheck',
      'lint',
      'lint-all',
      'architecture-check',
      'test-unit',
      'test-browser',
      'test-e2e',
      'build',
      'story-build',
      'assets-build',
      'spec-trace',
      'openspec-validate',
      'policy-test',
      '--explain=stdout',
      `--files=${files.join(',')}`,
    ];
    const out = execFileSync(bin, args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      env: {
        ...process.env,
        NODE_PATH: path.join(cwd, '.tools/nx/node_modules'),
        NX_DAEMON: 'false',
        NX_ISOLATE_PLUGINS: 'false',
        NX_NO_CLOUD: 'true',
        NX_INTERACTIVE: 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const explanation = z
      .object({
        affected: z.record(z.string(), z.array(z.unknown())),
        upstream: z.record(z.string(), z.unknown()),
        touched: z.array(z.string()),
      })
      .parse(JSON.parse(out));
    const projects = [
      ...new Set(Object.keys(explanation.affected).map((id) => id.split(':')[0] ?? id)),
    ].sort();
    return { projects, ok: true, explanation };
  } catch {
    return empty;
  }
}

interface CruiseReport {
  modules: Array<{
    source: string;
    dependencies: Array<{
      resolved: string;
      dependencyTypes: string[];
      couldNotResolve: boolean;
      circular: boolean;
      dynamic: boolean;
    }>;
  }>;
  summary: { violations: Array<{ from: string; to: string; rule: { name: string; severity: string } }> };
}

export interface DependencyScan {
  report: CruiseReport;
  roots: string[];
}

/** One dependency-cruiser run over the whole tree. Callers with many questions about one tree pass it on. */
export function scanDependencies(cwd: string): DependencyScan {
  const bin = path.join(
    cwd,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'depcruise.cmd' : 'depcruise',
  );
  const roots = [
    'src',
    'tests',
    'scripts',
    'vite.config.ts',
    'vitest.config.ts',
    'vitest.browser.config.ts',
    'playwright.config.ts',
  ].filter((f) => fs.existsSync(path.join(cwd, f)));
  if (!roots.length) throw Error('Missing graph roots');
  const args = [...roots, '--config', '.dependency-cruiser.cjs', '--no-cache', '--output-type', 'json'];
  let raw: string;
  try {
    raw = execFileSync(bin, args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    // A boundary violation can set a nonzero exit code while still yielding a report.
    const output = (error as { stdout?: string }).stdout;
    if (!output) throw error;
    raw = output;
  }
  return { report: JSON.parse(raw) as CruiseReport, roots };
}

function collectGraph(cwd: string, files: string[], scan?: DependencyScan) {
  const edges: Edge[] = [];
  const violations: Violation[] = [];
  try {
    const { report, roots } = scan ?? scanDependencies(cwd);
    for (const v of report.summary.violations)
      violations.push({ from: v.from, to: v.to, rule: v.rule.name, severity: v.rule.severity });
    const reverse = new Map<string, Edge[]>();
    const sources = new Set<string>();
    for (const mod of report.modules) {
      sources.add(mod.source);
      for (const d of mod.dependencies) {
        const edge = {
          from: mod.source,
          to: d.resolved,
          dependency_types: d.dynamic ? [...d.dependencyTypes, 'dynamic'] : d.dependencyTypes,
          type_only: d.dependencyTypes.includes('type-only'),
          unresolved: !!d.couldNotResolve,
          circular: !!d.circular,
        };
        const incoming = reverse.get(edge.to) ?? [];
        incoming.push(edge);
        reverse.set(edge.to, incoming);
      }
    }
    // Preserve actual edges, including cycles. Rego computes reachability over this slice.
    const seen = new Set(files);
    for (const to of seen)
      for (const edge of reverse.get(to) ?? []) {
        edges.push(edge);
        seen.add(edge.from);
      }
    for (const [to, incoming] of reverse)
      if (!seen.has(to))
        for (const edge of incoming) if (files.includes(edge.from) || edge.unresolved) edges.push(edge);
    const ok =
      roots.every((root) => [...sources].some((f) => f === root || f.startsWith(`${root}/`))) &&
      files.every((f) => !/^(src|tests|scripts)\/.*\.[cm]?[jt]sx?$/.test(f) || sources.has(f));
    return { edges, violations, ok };
  } catch {
    return { edges: [], violations, ok: false };
  }
}

const cacheEntry = z.object({
  at: z.number().int().positive().max(8640000000000000),
  deps: z.array(z.number().int().nonnegative()),
});
const cacheSchema = z.object({
  version: z.literal(2),
  projects: z.record(
    z.string(),
    z.object({
      modules: z.array(z.string().min(1)),
      config: cacheEntry,
      files: z.record(z.string(), cacheEntry),
    }),
  ),
});

export function collectVitestRecordedDeps(cwd: string, files: string[]) {
  const root = path.join(cwd, 'node_modules', '.vite', 'vitest');
  const records: Observation[] = [];
  const covered = new Set<string>();
  let available = false;
  let stale = false;
  const times = new Map<string, number>();
  function modified(file: string) {
    if (!times.has(file))
      times.set(file, fs.statSync(path.resolve(cwd, file), { throwIfNoEntry: false })?.mtimeMs ?? Infinity);
    return times.get(file) ?? Infinity;
  }
  const normalize = (f: string) => path.relative(cwd, path.resolve(cwd, f)).replaceAll('\\', '/');
  try {
    const paths = [
      root,
      ...fs
        .readdirSync(root, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => path.join(root, d.name)),
    ];
    for (const dir of paths) {
      const file = path.join(dir, 'dependencies.json');
      if (!fs.existsSync(file)) continue;
      const cache = cacheSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
      for (const project of Object.values(cache.projects)) {
        const names = project.modules.map(normalize);
        for (const [test, entry] of Object.entries(project.files)) {
          const test_file = normalize(test);
          const modules = [
            ...new Set(
              [...project.config.deps, ...entry.deps].map((i) => {
                const name = names[i];
                if (!name) throw Error('Invalid Vitest dependency index');
                return name;
              }),
            ),
          ].sort();
          const obsolete =
            entry.at > Date.now() ||
            [test_file, 'vitest.config.ts', 'package-lock.json', 'tsconfig.json', ...modules].some(
              (f) => modified(f) > entry.at,
            );
          stale ||= obsolete;
          covered.add(test_file);
          if (files.some((f) => modules.includes(f)))
            records.push({
              test_file,
              modules,
              stale: obsolete,
              recorded_at: new Date(entry.at).toISOString(),
            });
        }
      }
    }
    const tests = fs
      .readdirSync(path.join(cwd, 'tests/unit'), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.test.ts'));
    available = tests.length > 0 && tests.every((t) => covered.has(normalize(`tests/unit/${t}`)));
  } catch {
    available = false;
  }
  return { records, available, stale };
}

function collectScenarios(cwd: string, targets: Set<string>) {
  const root = path.join(cwd, 'openspec/changes');
  const scenarios: Scenario[] = [];
  if (!fs.existsSync(root)) return scenarios;
  for (const change of fs.readdirSync(root).sort()) {
    const table = path.join(root, change, 'verification.md');
    if (change === 'archive' || !fs.existsSync(table)) continue;
    for (const row of fs.readFileSync(table, 'utf8').split(/\r?\n/)) {
      const [, scenario, verification] = row
        .trim()
        .split('|')
        .map((v) => v.trim());
      if (!scenario || !verification) continue;
      const refs = verification.match(/[\w.-]+(?:\/[\w.-]+)*\.[a-z0-9]+/gi) ?? [];
      if (refs.some((f) => targets.has(f))) scenarios.push({ change, scenario, verification_targets: refs });
    }
  }
  return scenarios;
}

export function buildImpactInput(opts: {
  cwd?: string;
  base?: string;
  files?: string[];
  context?: 'local' | 'ci';
  /** A scan of `cwd` made before, to answer several questions about the same tree. */
  scan?: DependencyScan;
}): ImpactInput {
  const cwd = opts.cwd ?? process.cwd();
  const base = opts.base ?? 'HEAD';
  const explicit = opts.files && opts.files.length > 0;
  const git = explicit
    ? {
        changed: [...new Set(opts.files)].sort(),
        added: [] as string[],
        renamed: [] as Rename[],
        complete: true,
        deleted: [] as string[],
        dirty: false,
        head: 'explicit',
      }
    : collectGitFiles(cwd, base);

  const nx = collectNxAffected(cwd, git.changed);
  const vitest = collectVitestRecordedDeps(cwd, git.changed);

  const graph = collectGraph(cwd, git.changed, opts.scan);
  const semanticEdges =
    git.changed.length > 0
      ? querySemanticImpact(extractSemanticDependencies(cwd), git.changed).impactedEdges
      : [];
  const targets = new Set([
    ...git.changed,
    ...graph.edges.map((e) => e.from),
    ...semanticEdges.map((e) => e.consumer),
    ...vitest.records.map((r) => r.test_file),
  ]);
  const scenarios = collectScenarios(cwd, targets);
  // Node recordings are supplementary for executable inputs. A prose or spec edit
  // needs no warm game cache, but any actual consumer we observed still counts.
  const runtime =
    git.changed.some((f) => !f.endsWith('.md') && !f.startsWith('engineering/')) || vitest.records.length > 0;
  const missing: string[] = [];
  if (!git.complete) missing.push('git_base');
  if (git.deleted.length || git.renamed.length) missing.push('base_graph');
  if (!nx.ok) missing.push('nx');
  if (!graph.ok) missing.push('dependency_cruiser');
  if (runtime && !vitest.available) missing.push('vitest_recorded_deps');
  const stale = runtime && vitest.stale ? ['recorded_test_dependencies'] : [];
  return {
    changed_files: git.changed,
    added_files: git.added,
    renamed_files: git.renamed,
    deleted_files: git.deleted,
    git_base: base,
    git_head: git.head,
    working_tree_dirty: git.dirty,
    affected_projects: nx.projects,
    nx_tasks: nx.explanation,
    static_dependency_paths: graph.edges,
    semantic_dependency_paths: semanticEdges,
    recorded_test_dependencies: vitest.records,
    openspec_scenarios: scenarios,
    architecture_constraints: {
      dependency_cruiser_available: graph.ok,
      nx_available: nx.ok,
      ...(runtime ? { vitest_deps_available: vitest.available } : {}),
      violations: graph.violations,
    },
    evidence_fresh: stale.length === 0,
    evidence_complete: missing.length === 0,
    execution_context: {
      mode: opts.context ?? (process.env.CI ? 'ci' : 'local'),
      missing_tools: missing,
      stale_sources: stale,
    },
    owner_instructions: {},
  };
}

export function validatePlan(value: unknown): VerificationPlan {
  const plan = planSchema.parse(value) as VerificationPlan;
  resolveApprovedCommands(plan.required_checks);
  if (plan.excluded_checks.some((item) => plan.required_checks.includes(item.check)))
    throw Error('Conflicting check selection');
  if (
    plan.impact_classification === 'verified_no_impact' &&
    (plan.required_checks.length ||
      plan.unresolved_dependencies.length ||
      !plan.evidence_freshness.complete ||
      !plan.evidence_freshness.fresh)
  )
    throw Error('Unsupported no-impact decision');
  if (plan.permitted && !plan.required_checks.length && plan.impact_classification !== 'verified_no_impact')
    throw Error('Unsafe empty plan');
  return plan;
}

export const OPA_EVAL_TIMEOUT_MS = 15_000;

export function evaluateVerificationPlan(
  input: ImpactInput,
  cwd = process.cwd(),
  timeoutMs = OPA_EVAL_TIMEOUT_MS,
): VerificationPlan {
  const validated = inputSchema.parse(input);
  const opaBin = resolveOpaBin(cwd);
  const policyDir = path.join(cwd, 'engineering', 'policies');
  let raw: string;
  try {
    raw = execFileSync(
      opaBin,
      ['eval', '--data', policyDir, '--stdin-input', '--format', 'raw', 'data.collex.verification.plan'],
      {
        cwd,
        input: JSON.stringify(validated),
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: timeoutMs,
      },
    ).trim();
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | null)?.code;
    if (code === 'ETIMEDOUT') {
      throw new Error(`OPA verification plan evaluation timed out after ${timeoutMs}ms (${opaBin})`);
    }
    throw err;
  }
  return validatePlan(JSON.parse(raw));
}

export function resolveApprovedCommands(checkIds: readonly string[]): Array<{
  id: string;
  command: CheckCommand;
}> {
  const resolved: Array<{ id: string; command: CheckCommand }> = [];
  for (const id of checkIds) {
    const entry = CHECK_REGISTRY[id];
    if (!Object.hasOwn(CHECK_REGISTRY, id) || !entry) {
      throw new Error(`Refusing to execute unregistered check identifier: "${id}"`);
    }
    resolved.push({ id, command: entry });
  }
  return resolved;
}

export function explainSymbolImpact(
  symbol: string,
  opts: { proposedValue?: string; cwd?: string; scan?: DependencyScan } = {},
): SymbolImpactExplanation {
  const cwd = opts.cwd ?? process.cwd();
  const graph = buildSemanticGraph(cwd);
  const traversal = traverseDownstream(graph, symbol);

  const conceptById = new Map<string, SemanticConcept>(graph.concepts.map((c) => [c.id, c]));
  const startConcept = conceptById.get(traversal.start_concept_id);
  if (!startConcept) {
    throw new Error(`Resolved concept '${traversal.start_concept_id}' not found in semantic graph`);
  }

  const adjacency = new Map<string, SemanticRelationship[]>();
  const relById = new Map<string, SemanticRelationship>();
  for (const rel of graph.relationships) {
    relById.set(rel.id, rel);
    const list = adjacency.get(rel.from) ?? [];
    list.push(rel);
    adjacency.set(rel.from, list);
  }
  for (const list of adjacency.values()) {
    list.sort((a, b) => `${a.to}:${a.verb}:${a.id}`.localeCompare(`${b.to}:${b.verb}:${b.id}`));
  }

  const minDepth = new Map<string, number>([[startConcept.id, 0]]);
  const shortestPath = new Map<string, string[]>([[startConcept.id, [startConcept.id]]]);
  const queue: string[] = [startConcept.id];

  while (queue.length > 0) {
    const curr = queue.shift();
    if (!curr) continue;
    const currDepth = minDepth.get(curr) ?? 0;
    const currPath = shortestPath.get(curr) ?? [curr];
    for (const rel of adjacency.get(curr) ?? []) {
      if (!minDepth.has(rel.to)) {
        minDepth.set(rel.to, currDepth + 1);
        shortestPath.set(rel.to, [...currPath, rel.to]);
        queue.push(rel.to);
      }
    }
  }

  const directImpact: string[] = [];
  const indirectImpact: string[] = [];
  for (const id of traversal.reachable_concept_ids) {
    const depth = minDepth.get(id) ?? Infinity;
    const concept = conceptById.get(id);
    if (depth === 1 || (depth === 2 && concept?.domain === startConcept.domain)) {
      directImpact.push(id);
    } else {
      indirectImpact.push(id);
    }
  }
  directImpact.sort((a, b) => a.localeCompare(b));
  indirectImpact.sort((a, b) => a.localeCompare(b));

  const causalPaths = traversal.reachable_concept_ids
    .map((id) => (shortestPath.get(id) ?? [startConcept.id, id]).join(' -> '))
    .sort((a, b) => a.localeCompare(b));

  const affectedSet = new Set<string>([startConcept.id, ...traversal.reachable_concept_ids]);
  const touchedDomains = new Set<string>();
  for (const id of affectedSet) {
    const domain = conceptById.get(id)?.domain;
    if (domain) touchedDomains.add(domain);
  }

  const expectedUnaffected = graph.concepts
    .filter((c) => touchedDomains.has(c.domain) && !affectedSet.has(c.id))
    .map((c) => c.id)
    .sort((a, b) => a.localeCompare(b));

  const touchedVerbs = [...new Set(traversal.hops.map((h) => h.verb))].sort((a, b) => a.localeCompare(b));

  const evidenceTargetSet = new Set<string>([startConcept.implementation.file]);
  for (const id of traversal.reachable_concept_ids) {
    const file = conceptById.get(id)?.implementation.file;
    if (file) evidenceTargetSet.add(file);
  }
  for (const hop of traversal.hops) {
    const rel = relById.get(hop.relationship_id);
    for (const ev of rel?.evidence ?? []) {
      evidenceTargetSet.add(ev);
    }
  }
  const evidenceTargets = [...evidenceTargetSet].sort((a, b) => a.localeCompare(b));

  const semanticImpact: SemanticImpactSummary = {
    changedConcepts: [startConcept.id],
    affectedConcepts: [...traversal.reachable_concept_ids].sort((a, b) => a.localeCompare(b)),
    directImpact,
    indirectImpact,
    causalPaths,
    expectedUnaffected,
    unresolvedRelationships: [],
    touchedVerbs,
    graphComplete: true,
  };

  const baseInput = buildImpactInput({
    cwd,
    files: [startConcept.implementation.file],
    scan: opts.scan,
  });
  const impactInput: ImpactInput = {
    ...baseInput,
    execution_context: {
      ...baseInput.execution_context,
      changed_symbols: {
        [startConcept.implementation.file]: [startConcept.implementation.symbol],
      },
    },
    semantic_impact: semanticImpact,
  };
  const plan = evaluateVerificationPlan(impactInput, cwd);

  const isBalanceConcept =
    startConcept.kind === 'tuning_constant' ||
    (startConcept.tags ?? []).some((t) => ['tuning', 'balance', 'pacing'].includes(t));
  const reviewReasons = plan.required_human_decisions.map((d) => d.reason);
  if (isBalanceConcept && reviewReasons.length === 0) {
    reviewReasons.push(
      `${startConcept.implementation.symbol} (${startConcept.id}) is a gameplay tuning/balance parameter and requires owner review.`,
    );
  }

  return {
    symbol: startConcept.implementation.symbol,
    conceptId: startConcept.id,
    domain: startConcept.domain,
    file: startConcept.implementation.file,
    ...(opts.proposedValue !== undefined ? { proposedValue: opts.proposedValue } : {}),
    directImpact,
    indirectImpact,
    causalPaths,
    expectedUnaffected,
    touchedVerbs,
    requiredVerification: [...plan.required_checks],
    evidenceTargets,
    humanReview: {
      required: isBalanceConcept || plan.required_human_decisions.length > 0,
      reasons: reviewReasons,
      decisions: plan.required_human_decisions,
    },
    semanticImpact,
    plan,
  };
}

function formatSymbolExplanation(exp: SymbolImpactExplanation, cwd = process.cwd()): string {
  const graph = buildSemanticGraph(cwd);
  const conceptById = new Map<string, SemanticConcept>(graph.concepts.map((c) => [c.id, c]));
  const lines: string[] = [];
  const valSuffix = exp.proposedValue !== undefined ? ` -> proposed value: ${exp.proposedValue}` : '';
  lines.push(`Semantic Impact Explanation: ${exp.symbol} (${exp.conceptId})${valSuffix}`);
  lines.push(`Source: ${exp.file} | Domain: ${exp.domain} | Touched verbs: ${exp.touchedVerbs.join(', ')}`);
  lines.push('');
  lines.push('Direct impact:');
  for (const id of exp.directImpact) {
    const c = conceptById.get(id);
    lines.push(`  - ${id}${c ? ` (${c.implementation.symbol} in ${c.implementation.file})` : ''}`);
  }
  lines.push('');
  lines.push('Indirect impact:');
  for (const id of exp.indirectImpact) {
    const c = conceptById.get(id);
    lines.push(`  - ${id}${c ? ` (${c.implementation.symbol} in ${c.implementation.file})` : ''}`);
  }
  lines.push('');
  lines.push('Causal paths:');
  for (const chain of exp.causalPaths) {
    lines.push(`  - ${chain}`);
  }
  lines.push('');
  lines.push('Expected unaffected:');
  for (const id of exp.expectedUnaffected) {
    const c = conceptById.get(id);
    const detail = c?.invariant ? ` [invariant: ${c.invariant}]` : c ? ` (${c.title})` : '';
    lines.push(`  - ${id}${detail}`);
  }
  lines.push('');
  lines.push(`Required verification: ${exp.requiredVerification.join(', ') || 'none'}`);
  lines.push(`Evidence targets: ${exp.evidenceTargets.join(', ')}`);
  lines.push(`Human review required: ${exp.humanReview.required ? 'yes' : 'no'}`);
  for (const reason of exp.humanReview.reasons) {
    lines.push(`  - ${reason}`);
  }
  return lines.join('\n');
}

function parseCliArgs(argv: string[]): {
  base?: string;
  files?: string[];
  symbol?: string;
  proposedValue?: string;
  explain: boolean;
  json: boolean;
  execute: boolean;
} {
  let base: string | undefined;
  let files: string[] | undefined;
  let symbol: string | undefined;
  let proposedValue: string | undefined;
  let explain = false;
  let json = false;
  let execute = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') json = true;
    else if (arg === '--execute') execute = true;
    else if (arg === '--explain') explain = true;
    else if (arg === '--base' && argv[i + 1]) {
      base = argv[++i];
    } else if (arg?.startsWith('--base=')) {
      base = arg.slice('--base='.length);
    } else if (arg === '--symbol' && argv[i + 1]) {
      symbol = argv[++i];
    } else if (arg?.startsWith('--symbol=')) {
      symbol = arg.slice('--symbol='.length);
    } else if (arg === '--proposed-value' && argv[i + 1]) {
      proposedValue = argv[++i];
    } else if (arg?.startsWith('--proposed-value=')) {
      proposedValue = arg.slice('--proposed-value='.length);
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
  return { base, files, symbol, proposedValue, explain, json, execute };
}

function main(): void {
  const parsed = parseCliArgs(process.argv.slice(2));
  if (parsed.symbol) {
    const explanation = explainSymbolImpact(parsed.symbol, { proposedValue: parsed.proposedValue });
    if (parsed.json) {
      console.log(JSON.stringify(explanation, null, 2));
    } else {
      console.log(formatSymbolExplanation(explanation));
    }
    return;
  }

  const input = buildImpactInput({ base: parsed.base, files: parsed.files });
  const plan = evaluateVerificationPlan(input);

  if (parsed.json || !parsed.execute) {
    console.log(
      JSON.stringify(
        {
          input_summary: { files: input.changed_files, affected_projects: input.affected_projects },
          input,
          plan,
        },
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
      execFileSync(command.cmd, [...command.args], {
        stdio: 'inherit',
        env: command.env ? { ...process.env, ...command.env } : process.env,
      });
    }
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
