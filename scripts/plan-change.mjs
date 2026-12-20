#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
// Compatibility CLI. All identity, dependency and acceptance decisions live in one bridge.
import {
  importOpenSpecChange,
  listAllBeads,
  parseTasksMarkdown,
  reconcileOpenSpecChange,
  resolveChange,
} from './spec-beads-bridge.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS = join(ROOT, '.tools', 'bin');
const BEADS_PLAN = join(TOOLS, 'beads-plan');
// Pinned: the commit whose source was read before first use (it only runs `bd`).
const PIN = 'f06c02076cb3d26b945bb2060771899e3d65279a';
const CHANGES = join(ROOT, 'openspec', 'changes');
function changeNames() {
  return readdirSync(CHANGES, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'archive' && existsSync(join(CHANGES, d.name, 'tasks.md')))
    .map((d) => d.name)
    .sort();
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

const args = process.argv.slice(2);
const [cmd, arg] = args.filter((v) => v !== '--dry-run' && v !== '--allow-untick');
const opts = {
  cwd: ROOT,
  dryRun: args.includes('--dry-run'),
  preserveChecked: !args.includes('--allow-untick'),
  bdBin: join(ROOT, 'node_modules', '.bin', 'bd'),
};
if (cmd === 'install' && !opts.dryRun) install();
else if (cmd === 'compile' && arg && changeNames().includes(arg))
  console.log(JSON.stringify(importOpenSpecChange(arg, opts), null, 2));
else if (cmd === 'sync' || cmd === 'status') {
  const issues = listAllBeads(opts);
  if (arg && !changeNames().includes(arg)) throw Error('Unknown change');
  for (const name of arg ? [arg] : changeNames()) {
    const { epic, tasks } = resolveChange(name, issues);
    if (cmd === 'sync') {
      if (epic) console.log(JSON.stringify(reconcileOpenSpecChange(name, opts)));
    } else {
      const items = parseTasksMarkdown(readFileSync(join(CHANGES, name, 'tasks.md'), 'utf8'));
      console.log(
        name,
        epic?.id ?? 'not compiled',
        items.filter((t) => tasks.has(t.taskId)).length,
        'linked of',
        items.length,
      );
    }
  }
} else throw Error('Usage: plan compile <change> | sync [change] | status [change] [--dry-run]');
