#!/usr/bin/env node
// Beads <-> OpenSpec bridge, built on beads-plan (github pstradowski/beads-plan, MIT per its README).
//
//   node scripts/plan-change.mjs install            build beads-plan at the pinned commit (needs Go)
//   node scripts/plan-change.mjs compile <change>   tasks.md -> epic, section epics, one bead per task
//   node scripts/plan-change.mjs sync [<change>]    make tasks.md ticks and bead states agree
//   node scripts/plan-change.mjs status             one line per change: epic, open and closed tasks
//
// beads-plan compiles a change once and creates every task as an open bead, also the ticked ones.
// This wrapper refuses a second compile of the same change and closes the beads of ticked tasks.
// After that either side may finish a task: `sync` ticks tasks.md for closed beads and closes
// beads for ticked tasks. A change's epic is found by its metadata (change = <name>), so nothing
// is written into the change folder.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS = join(ROOT, '.tools', 'bin');
const BEADS_PLAN = join(TOOLS, 'beads-plan');
// Pinned: the commit whose source was read before first use (it only runs `bd`).
const PIN = 'f06c02076cb3d26b945bb2060771899e3d65279a';
const CHANGES = join(ROOT, 'openspec', 'changes');
const env = {
  ...process.env,
  PATH: `${join(ROOT, 'node_modules', '.bin')}:${TOOLS}:${process.env.PATH ?? ''}`,
  BEADS_ACTOR: process.env.BEADS_ACTOR ?? 'plan-change',
};

const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 64 << 20 });
const bd = (...args) => run('bd', args);

function allBeads() {
  return JSON.parse(bd('list', '--all', '--limit', '0', '--json'));
}

function changeNames() {
  return readdirSync(CHANGES, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'archive' && existsSync(join(CHANGES, d.name, 'tasks.md')))
    .map((d) => d.name)
    .sort();
}

/** Tasks of a tasks.md: number ("2.1"), title, ticked, and the line index for rewriting. */
function parseTasks(name) {
  const file = join(CHANGES, name, 'tasks.md');
  const lines = readFileSync(file, 'utf8').split('\n');
  const tasks = [];
  lines.forEach((line, i) => {
    const m = /^(\s*)- \[( |x|X)\] (\d+\.\d+)\s+(.*)$/.exec(line);
    if (m) tasks.push({ number: m[3], title: m[4].trim(), done: m[2] !== ' ', line: i });
  });
  return { file, lines, tasks };
}

/** The epic of a change and everything under it (bead ids are hierarchical: epic.2.1). */
function molecule(name, beads) {
  const root = beads.find(
    (b) => b.issue_type === 'epic' && b.metadata?.change === name && !b.id.includes('.'),
  );
  if (!root) return null;
  return { root, parts: beads.filter((b) => b.id.startsWith(`${root.id}.`)) };
}

const numberOf = (title) => /^(\d+\.\d+)\s/.exec(title)?.[1] ?? null;
const sectionOf = (title) => /^(\d+)\.\s/.exec(title)?.[1] ?? null;
/** The bead that stands for a task: its leaf, or for a test task the small epic around it. */
const isPrimary = (b) =>
  numberOf(b.title) !== null && !/^\d+\.\d+ (execute:|run-tests-\d+|correct-\d+)/.test(b.title);

/**
 * Closes the beads and returns the ids that bd refused. bd refuses a bead whose blocker is still
 * open; the blocker may sit later in the same batch, so repeat until a pass closes nothing more.
 * What is left then waits on a task that is not ticked yet.
 */
function closeAll(ids, reason) {
  // Children before parents: longer ids first.
  let left = [...ids].sort((a, b) => b.length - a.length || a.localeCompare(b));
  for (;;) {
    for (let i = 0; i < left.length; i += 20) {
      try {
        execFileSync('bd', ['close', ...left.slice(i, i + 20), '--reason', reason], {
          cwd: ROOT,
          env,
          stdio: 'ignore',
        });
      } catch {
        // Some of the batch were blocked; the next read of the bead states says which.
      }
    }
    const open = new Set(
      allBeads()
        .filter((b) => b.status !== 'closed')
        .map((b) => b.id),
    );
    const next = left.filter((id) => open.has(id));
    if (next.length === 0 || next.length === left.length) return next;
    left = next;
  }
}

function sync(name, beads = allBeads()) {
  const mol = molecule(name, beads);
  if (!mol) return { name, epic: null };
  const { file, lines, tasks } = parseTasks(name);
  const open = (b) => b.status !== 'closed';

  // 1. Beads closed by an agent tick tasks.md.
  let ticked = 0;
  for (const t of tasks) {
    const primary = mol.parts.find((b) => isPrimary(b) && numberOf(b.title) === t.number);
    if (!t.done && primary && !open(primary)) {
      lines[t.line] = lines[t.line].replace('- [ ]', '- [x]');
      t.done = true;
      ticked++;
    }
  }
  if (ticked > 0) writeFileSync(file, lines.join('\n'));

  // 2. Ticked tasks close their beads, then finished sections, then the epic.
  const done = new Set(tasks.filter((t) => t.done).map((t) => t.number));
  const toClose = mol.parts.filter((b) => open(b) && done.has(numberOf(b.title) ?? '')).map((b) => b.id);
  const sections = new Map();
  for (const t of tasks) {
    const s = t.number.split('.')[0];
    sections.set(s, (sections.get(s) ?? true) && t.done);
  }
  for (const b of mol.parts) {
    const s = sectionOf(b.title);
    if (s && open(b) && sections.get(s) === true) toClose.push(b.id);
  }
  const allDone = tasks.length > 0 && tasks.every((t) => t.done);
  const stuck = toClose.length > 0 ? closeAll(toClose, 'Done in tasks.md') : [];
  if (allDone && stuck.length === 0 && open(mol.root)) {
    bd('close', mol.root.id, '--reason', 'All tasks of the change are done');
  }
  const closed = toClose.length - stuck.length;
  return { name, epic: mol.root.id, total: tasks.length, done: done.size, ticked, closed, stuck };
}

function compile(name) {
  if (!existsSync(join(CHANGES, name, 'tasks.md'))) throw new Error(`no openspec/changes/${name}/tasks.md`);
  if (!existsSync(BEADS_PLAN))
    throw new Error('beads-plan is not built: node scripts/plan-change.mjs install');
  if (molecule(name, allBeads())) throw new Error(`${name} is already compiled; use sync`);
  const out = run(BEADS_PLAN, ['compile', '--json', join('openspec', 'changes', name)]);
  const rootId = JSON.parse(out.slice(out.indexOf('{'))).root_id;
  const r = sync(name);
  console.log(`${name}: epic ${rootId}, ${r.total} tasks, ${r.done} already done and closed`);
}

function status() {
  const beads = allBeads();
  for (const name of changeNames()) {
    const { tasks } = parseTasks(name);
    const mol = molecule(name, beads);
    const done = tasks.filter((t) => t.done).length;
    console.log(
      `${name.padEnd(24)} ${(mol?.root.id ?? 'not compiled').padEnd(14)} ${done}/${tasks.length} done`,
    );
  }
}

function install() {
  mkdirSync(TOOLS, { recursive: true });
  execFileSync('go', ['install', `github.com/pstradowski/beads-plan/cmd/beads-plan@${PIN}`], {
    cwd: ROOT,
    env: { ...env, GOBIN: TOOLS },
    stdio: 'inherit',
  });
  console.log(`built ${BEADS_PLAN} at ${PIN.slice(0, 7)}`);
}

const [cmd, arg] = process.argv.slice(2);
try {
  if (cmd === 'install') install();
  else if (cmd === 'compile' && arg) compile(arg);
  else if (cmd === 'sync') {
    const beads = allBeads();
    for (const name of arg ? [arg] : changeNames()) {
      const r = sync(name, beads);
      if (r.epic)
        console.log(`${name}: ${r.done}/${r.total} done, ticked ${r.ticked}, closed ${r.closed} beads`);
      if (r.stuck.length > 0) console.log(`  waiting on an open task: ${r.stuck.join(' ')}`);
    }
  } else if (cmd === 'status') status();
  else {
    console.error('usage: plan-change.mjs install | compile <change> | sync [<change>] | status');
    process.exit(2);
  }
} catch (e) {
  console.error(String(e.message ?? e).trim());
  process.exit(1);
}
