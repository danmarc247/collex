#!/usr/bin/env node
/**
 * Deterministic OpenSpec <-> Beads bridge (`scripts/spec-beads-bridge.ts`).
 *
 * Provides:
 * - `import <change> [--dry-run]`: idempotently creates/reuses one Beads epic per
 *   OpenSpec change and child tasks per deliverable in `openspec/changes/<change>/tasks.md`,
 *   wired with stable `spec_id`, JSON `metadata`, and explicit blocking dependencies.
 *   Detects dependency cycles before any mutation.
 * - `reconcile <change> [--dry-run]`: compares Beads execution state + explicit
 *   integration/acceptance verification metadata against `tasks.md` checkboxes.
 *   Ticks `[x]` only when all linked tasks are closed AND verified; unticks `[ ]`
 *   on reopen/invalidation; never marks failed integration complete; idempotent.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ParsedDeliverable {
  taskId: string;
  title: string;
  checked: boolean;
  dependsOn: string[];
  lineIndex: number;
}

export interface BeadsIssue {
  id: string;
  title: string;
  status: string;
  issue_type?: string;
  parent?: string;
  spec_id?: string;
  external_ref?: string;
  metadata?: Record<string, unknown>;
}

export interface ImportResult {
  change: string;
  dryRun: boolean;
  epicId: string | null;
  epicCreated: boolean;
  createdTasks: Array<{ taskId: string; beadId: string; title: string }>;
  reusedTasks: Array<{ taskId: string; beadId: string; title: string }>;
  wiredDependencies: Array<{ taskId: string; dependsOnTaskId: string }>;
  orphanedBeads: Array<{ taskId: string; beadId: string }>;
}

export interface ReconcileItem {
  taskId: string;
  previousChecked: boolean;
  nextChecked: boolean;
  reason: string;
  beadIds: string[];
}

export interface ReconcileResult {
  change: string;
  dryRun: boolean;
  changed: boolean;
  items: ReconcileItem[];
  missingLinks: string[];
}

export interface BridgeOptions {
  cwd?: string;
  dryRun?: boolean;
  actor?: string;
  bdBin?: string;
  /** When true, never untick tasks that are already `[x]` in `tasks.md`. */
  preserveChecked?: boolean;
}

const TASK_LINE_RE = /^(\s*-\s*\[)([ xX])(\]\s*)(\d+(?:\.\d+)*)\s+(.+)$/;
const DEPENDS_RE = /\(depends:\s*([^)]+)\)\s*$/i;

export function parseTasksMarkdown(content: string): ParsedDeliverable[] {
  const lines = content.split(/\r?\n/);
  const deliverables: ParsedDeliverable[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    const m = TASK_LINE_RE.exec(line);
    if (!m?.[2] || !m[4] || !m[5]) continue;
    const checked = m[2].toLowerCase() === 'x';
    const taskId = m[4].trim();
    let title = m[5].trim();
    const dependsOn: string[] = [];
    const depMatch = DEPENDS_RE.exec(title);
    if (depMatch?.[1]) {
      for (const raw of depMatch[1].split(',')) {
        const dep = raw.trim();
        if (dep) dependsOn.push(dep);
      }
      title = title.slice(0, depMatch.index).trim();
    }
    deliverables.push({ taskId, title, checked, dependsOn, lineIndex: i });
  }
  return deliverables;
}

export function detectDependencyCycles(deliverables: ParsedDeliverable[]): string[] | null {
  const byId = new Map<string, ParsedDeliverable>();
  for (const d of deliverables) byId.set(d.taskId, d);

  const state = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];

  const dfs = (id: string): string[] | null => {
    state.set(id, 'visiting');
    stack.push(id);
    const node = byId.get(id);
    if (node) {
      for (const dep of node.dependsOn) {
        if (!byId.has(dep)) continue;
        const depState = state.get(dep);
        if (depState === 'visiting') {
          const idx = stack.indexOf(dep);
          return [...stack.slice(idx), dep];
        }
        if (!depState) {
          const cycle = dfs(dep);
          if (cycle) return cycle;
        }
      }
    }
    stack.pop();
    state.set(id, 'visited');
    return null;
  };

  for (const d of deliverables) {
    if (!state.has(d.taskId)) {
      const cycle = dfs(d.taskId);
      if (cycle) return cycle;
    }
  }
  return null;
}

function runBd(args: string[], opts: BridgeOptions): string {
  const bin = opts.bdBin ?? 'bd';
  const fullArgs = [...args];
  if (opts.actor) fullArgs.push('--actor', opts.actor);
  return execFileSync(bin, fullArgs, {
    cwd: opts.cwd ?? process.cwd(),
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function parseJsonOutput<T>(raw: string): T {
  const trimmed = raw.trim();
  if (!trimmed) return [] as unknown as T;
  const firstBrace = trimmed.indexOf('{');
  const firstBracket = trimmed.indexOf('[');
  let start = -1;
  if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    start = firstBracket;
  } else if (firstBrace !== -1) {
    start = firstBrace;
  }
  if (start === -1) {
    throw new Error(`Expected JSON output from bd, received: ${trimmed.slice(0, 200)}`);
  }
  return JSON.parse(trimmed.slice(start)) as T;
}

export function listAllBeads(opts: BridgeOptions): BeadsIssue[] {
  const raw = runBd(['list', '--all', '--limit', '0', '--json'], opts);
  const parsed = parseJsonOutput<BeadsIssue[] | { issues?: BeadsIssue[] }>(raw);
  return Array.isArray(parsed) ? parsed : (parsed.issues ?? []);
}

export function epicSpecId(change: string): string {
  return `openspec:${change}`;
}

export function taskSpecId(change: string, taskId: string): string {
  return `openspec:${change}#${taskId}`;
}

function getMetadataField(issue: BeadsIssue, key: string): unknown {
  if (!issue.metadata || typeof issue.metadata !== 'object') return undefined;
  return issue.metadata[key];
}

function isTruthyFlag(value: unknown): boolean {
  return value === true || value === 'true';
}

/** Resolve both generations of IDs without rewriting a live backlog. */
export function resolveChange(change: string, issues: BeadsIssue[]) {
  const spec = epicSpecId(change);
  const roots = issues.filter(
    (i) =>
      i.spec_id === spec ||
      (i.metadata?.openspec_change === change && i.metadata?.openspec_kind === 'epic') ||
      (i.issue_type === 'epic' && !i.id.includes('.') && i.metadata?.change === change),
  );
  if (roots.length > 1) throw Error(`Ambiguous epics for ${change}: ${roots.map((i) => i.id).join(', ')}`);
  const epic = roots[0];
  const tasks = new Map<string, BeadsIssue[]>();
  for (const issue of issues) {
    const explicit = issue.spec_id?.startsWith(`${spec}#`) ? issue.spec_id.slice(spec.length + 1) : undefined;
    const meta = issue.metadata?.openspec_change === change ? issue.metadata.openspec_task : undefined;
    const legacy =
      epic?.metadata?.change === change && issue.id.startsWith(`${epic.id}.`)
        ? /^(\d+\.\d+)\s+(?!execute:|run-tests-\d+|correct-\d+)/.exec(issue.title)?.[1]
        : undefined;
    const keys = new Set(
      [explicit, meta, legacy].filter((v): v is string => typeof v === 'string' && v.length > 0),
    );
    if (keys.size > 1) throw Error(`Conflicting task identifiers on ${issue.id}`);
    for (const key of keys) {
      const bucket = tasks.get(key) ?? [];
      bucket.push(issue);
      tasks.set(key, bucket);
    }
  }
  return { epic, tasks };
}

export function importOpenSpecChange(change: string, opts: BridgeOptions = {}): ImportResult {
  const cwd = opts.cwd ?? process.cwd();
  const dryRun = opts.dryRun ?? false;
  const tasksPath = path.join(cwd, 'openspec', 'changes', change, 'tasks.md');
  if (!fs.existsSync(tasksPath)) {
    throw new Error(`OpenSpec tasks file not found: ${tasksPath}`);
  }

  const deliverables = parseTasksMarkdown(fs.readFileSync(tasksPath, 'utf8'));
  const cycle = detectDependencyCycles(deliverables);
  if (cycle) {
    throw new Error(`Dependency cycle detected in ${change}/tasks.md: ${cycle.join(' -> ')}`);
  }

  const existing = listAllBeads(opts);
  const targetEpicSpec = epicSpecId(change);

  const ids = new Set(deliverables.map((d) => d.taskId));
  if (ids.size !== deliverables.length) throw Error('Duplicate task identifier');
  for (const d of deliverables)
    for (const dep of d.dependsOn) if (!ids.has(dep)) throw Error(`Unknown dependency ${dep}`);
  const { epic: existingEpic, tasks: existingByTaskId } = resolveChange(change, existing);
  if (!existingEpic && existingByTaskId.size) throw Error('Task links exist without an epic');

  let epicId = existingEpic?.id ?? null;
  let epicCreated = false;

  if (!epicId) {
    epicCreated = true;
    if (!dryRun) {
      const meta = JSON.stringify({ openspec_change: change, openspec_kind: 'epic' });
      const out = runBd(
        [
          'create',
          '--title',
          `OpenSpec: ${change}`,
          '--type',
          'epic',
          '--spec-id',
          targetEpicSpec,
          '--metadata',
          meta,
          '--json',
        ],
        opts,
      );
      const created = parseJsonOutput<BeadsIssue>(out);
      epicId = created.id;
    }
  }

  const createdTasks: ImportResult['createdTasks'] = [];
  const reusedTasks: ImportResult['reusedTasks'] = [];
  const taskIdToBeadId = new Map<string, string>();

  for (const d of deliverables) {
    const found = existingByTaskId.get(d.taskId);
    const first = found?.[0];
    if (first) {
      taskIdToBeadId.set(d.taskId, first.id);
      reusedTasks.push({ taskId: d.taskId, beadId: first.id, title: d.title });
      continue;
    }
    if (dryRun) {
      const placeholder = `<new:${d.taskId}>`;
      taskIdToBeadId.set(d.taskId, placeholder);
      createdTasks.push({ taskId: d.taskId, beadId: placeholder, title: d.title });
      continue;
    }
    const meta = JSON.stringify({
      openspec_change: change,
      openspec_kind: 'task',
      openspec_task: d.taskId,
    });
    const createArgs = [
      'create',
      '--title',
      `[${change} ${d.taskId}] ${d.title}`,
      '--type',
      'task',
      '--spec-id',
      taskSpecId(change, d.taskId),
      '--metadata',
      meta,
      '--json',
    ];
    if (epicId) {
      createArgs.push('--parent', epicId);
    }
    const out = runBd(createArgs, opts);
    const created = parseJsonOutput<BeadsIssue>(out);
    taskIdToBeadId.set(d.taskId, created.id);
    createdTasks.push({ taskId: d.taskId, beadId: created.id, title: d.title });
  }

  const wiredDependencies: ImportResult['wiredDependencies'] = [];
  for (const d of deliverables) {
    const childBead = taskIdToBeadId.get(d.taskId);
    if (!childBead) continue;
    for (const depTaskId of d.dependsOn) {
      const depBead = taskIdToBeadId.get(depTaskId);
      if (!depBead) {
        throw new Error(`Deliverable ${d.taskId} in ${change}/tasks.md depends on unknown task ${depTaskId}`);
      }
      wiredDependencies.push({ taskId: d.taskId, dependsOnTaskId: depTaskId });
      if (!dryRun) {
        try {
          runBd(['dep', 'add', childBead, depBead], opts);
        } catch (error) {
          const message = String((error as { stderr?: string }).stderr ?? error);
          if (!/already exists|already depends/i.test(message)) throw error;
        }
      }
    }
  }

  const currentIds = new Set(deliverables.map((d) => d.taskId));
  const orphanedBeads: ImportResult['orphanedBeads'] = [];
  for (const [taskId, issues] of existingByTaskId.entries()) {
    if (!currentIds.has(taskId)) {
      for (const issue of issues) {
        orphanedBeads.push({ taskId, beadId: issue.id });
      }
    }
  }

  return {
    change,
    dryRun,
    epicId,
    epicCreated,
    createdTasks,
    reusedTasks,
    wiredDependencies,
    orphanedBeads,
  };
}

export function reconcileOpenSpecChange(change: string, opts: BridgeOptions = {}): ReconcileResult {
  const cwd = opts.cwd ?? process.cwd();
  const dryRun = opts.dryRun ?? false;
  const tasksPath = path.join(cwd, 'openspec', 'changes', change, 'tasks.md');
  if (!fs.existsSync(tasksPath)) {
    throw new Error(`OpenSpec tasks file not found: ${tasksPath}`);
  }

  const original = fs.readFileSync(tasksPath, 'utf8');
  const lines = original.split(/\r?\n/);
  const deliverables = parseTasksMarkdown(original);
  const existing = listAllBeads(opts);
  const { tasks: linkedByTaskId } = resolveChange(change, existing);
  const items: ReconcileItem[] = [];
  const missingLinks: string[] = [];
  let changed = false;

  for (const d of deliverables) {
    const linked = linkedByTaskId.get(d.taskId) ?? [];
    if (linked.length === 0) {
      missingLinks.push(d.taskId);
      items.push({
        taskId: d.taskId,
        previousChecked: d.checked,
        nextChecked: d.checked,
        reason: 'no linked Beads issues',
        beadIds: [],
      });
      continue;
    }

    const allClosed = linked.every((b) => b.status === 'closed');
    const allIntegrated = linked.every((b) => isTruthyFlag(getMetadataField(b, 'integration_verified')));
    const allAccepted = linked.every((b) => isTruthyFlag(getMetadataField(b, 'acceptance_verified')));
    const anyIntegrationFailed = linked.some(
      (b) =>
        getMetadataField(b, 'integration_verified') === false ||
        getMetadataField(b, 'integration_verified') === 'false',
    );

    let nextChecked = false;
    let reason = 'ready for acceptance';
    if (!allClosed) {
      nextChecked = false;
      reason = 'linked Beads tasks not all closed';
    } else if (anyIntegrationFailed) {
      nextChecked = false;
      reason = 'integration failed';
    } else if (!allIntegrated || !allAccepted) {
      nextChecked = false;
      reason = 'missing integration_verified / acceptance_verified evidence';
    } else {
      nextChecked = true;
      reason = 'all linked Beads closed, integrated, and accepted';
    }

    if (opts.preserveChecked && d.checked && !nextChecked) {
      nextChecked = true;
      reason = `preserved existing [x] in tasks.md (${reason})`;
    }

    if (nextChecked !== d.checked) {
      changed = true;
      const mark = nextChecked ? 'x' : ' ';
      const targetLine = lines[d.lineIndex];
      if (targetLine !== undefined) {
        lines[d.lineIndex] = targetLine.replace(TASK_LINE_RE, `$1${mark}$3$4 $5`);
      }
    }

    items.push({
      taskId: d.taskId,
      previousChecked: d.checked,
      nextChecked,
      reason,
      beadIds: linked.map((b) => b.id),
    });
  }

  if (changed && !dryRun) {
    fs.writeFileSync(tasksPath, lines.join('\n'), 'utf8');
  }

  return {
    change,
    dryRun,
    changed,
    items,
    missingLinks,
  };
}

function main(): void {
  const args = process.argv.slice(2);
  const cmd = args[0];
  const change = args[1];
  const dryRun = args.includes('--dry-run');
  const preserveChecked = args.includes('--preserve-checked');
  if (!cmd || !change || (cmd !== 'import' && cmd !== 'reconcile')) {
    console.error(
      'Usage: node scripts/spec-beads-bridge.ts <import|reconcile> <change> [--dry-run] [--preserve-checked]',
    );
    process.exit(1);
  }
  const result =
    cmd === 'import'
      ? importOpenSpecChange(change, { dryRun })
      : reconcileOpenSpecChange(change, { dryRun, preserveChecked });
  console.log(JSON.stringify(result, null, 2));
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main();
}
