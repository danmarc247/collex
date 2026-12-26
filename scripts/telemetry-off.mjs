#!/usr/bin/env node
/**
 * Keeps usage reporting off in every tool this project runs (owner rule, 26 Dec 2026).
 * `node scripts/telemetry-off.mjs` stores each tool's own opt-out for this user; `--check` only reads.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const local = (name) => path.join(root, 'node_modules/.bin', name);

/** Covers tools that only read the environment, such as the `skills` package inside OpenSpec. */
export const NO_TELEMETRY = {
  DO_NOT_TRACK: '1',
  DISABLE_TELEMETRY: '1',
  OPENSPEC_TELEMETRY: '0',
  OPENSPEC_NO_UPDATE_CHECK: '1',
  GH_TELEMETRY: 'false',
  HOMEBREW_NO_ANALYTICS: '1',
  DOLT_DISABLE_EVENT_FLUSH: '1',
  NX_NO_CLOUD: 'true',
};

/** `off` stores the opt-out, `read` prints the stored state, `ok` recognises "off" in it. */
const TOOLS = [
  {
    name: 'OpenSpec',
    bin: local('openspec'),
    off: ['config', 'set', 'telemetry.enabled', 'false'],
    read: ['config', 'get', 'telemetry.enabled'],
    ok: /^false$/m,
  },
  { name: 'Beads', bin: local('bd'), off: ['metrics', 'off'], read: ['metrics'], ok: /usage metrics: OFF/ },
  {
    name: 'Dolt',
    bin: 'dolt',
    off: ['config', '--global', '--add', 'metrics.disabled', 'true'],
    read: ['config', '--global', '--get', 'metrics.disabled'],
    ok: /^true$/m,
  },
  {
    name: 'GitHub CLI',
    bin: 'gh',
    off: ['config', 'set', 'telemetry', 'disabled'],
    read: ['config', 'get', 'telemetry'],
    ok: /^disabled$/m,
  },
  {
    name: 'Homebrew',
    bin: 'brew',
    off: ['analytics', 'off'],
    read: ['analytics'],
    ok: /analytics are disabled/,
  },
];

/** The stored state decides, so the variables above are left out while reading it. */
function run(bin, args) {
  const env = { ...process.env };
  for (const key of Object.keys(NO_TELEMETRY)) delete env[key];
  return spawnSync(bin, args, { cwd: root, env, encoding: 'utf8', timeout: 30_000 });
}

/** Names of the installed tools that would still report usage. */
export function reportingTools() {
  return TOOLS.filter((t) => {
    const r = run(t.bin, t.read);
    return r.error?.code !== 'ENOENT' && !t.ok.test(`${r.stdout}`);
  }).map((t) => t.name);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--check')) for (const t of TOOLS) run(t.bin, t.off);
  const left = reportingTools();
  console.log(left.length ? `Telemetry is still on: ${left.join(', ')}` : 'Telemetry is off in every tool');
  if (left.length) process.exitCode = 1;
}
