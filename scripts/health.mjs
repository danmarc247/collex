#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventory, recall } from './agent-tools.ts';
import { OPA_VERSION } from './install-opa.mjs';
import { NO_TELEMETRY, reportingTools } from './telemetry-off.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const env = {
  ...process.env,
  CI: 'true',
  ...NO_TELEMETRY,
  NX_DAEMON: 'false',
};
const checks = [];
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
function check(name, fn, required = true) {
  try {
    const result = fn();
    if (!result) throw Error('missing or inconsistent');
    checks.push({ name, required, status: 'pass', detail: result });
  } catch (e) {
    checks.push({
      name,
      required,
      status: required ? 'fail' : 'warning',
      detail: String(e.message).slice(0, 200),
    });
  }
}
function run(bin, args, cwd = root, timeout = 60000) {
  const r = spawnSync(bin, args, { cwd, env, encoding: 'utf8', timeout, maxBuffer: 32 << 20 });
  if (r.status !== 0) throw Error(`${bin} ${args[0]} failed (${r.error?.code ?? r.status})`);
  return r.stdout.trim() || 'ok';
}
const local = (name) => path.resolve('node_modules/.bin', name);
function dependencies(dir) {
  const manifest = json(path.join(dir, 'package.json'));
  const lock = json(path.join(dir, 'package-lock.json')).packages;
  const entries = Object.entries({ ...manifest.dependencies, ...manifest.devDependencies });
  for (const [name, version] of entries) {
    const installed = json(path.join(dir, 'node_modules', name, 'package.json')).version;
    if (installed !== lock[`node_modules/${name}`]?.version || version !== installed)
      throw Error(`${name} expected ${version}, found ${installed}`);
  }
  run('npm', ['ls', '--offline', '--all', '--json', '--logs-max=0'], path.resolve(dir));
  return `${entries.length} pinned direct dependencies`;
}
check('Node', () => process.versions.node);
check('Application dependency tree', () => dependencies('.'));
check('Nx dependency tree', () => {
  const source = 'engineering/toolchain/nx/';
  for (const file of ['package.json', 'package-lock.json'])
    if (!fs.readFileSync(source + file).equals(fs.readFileSync(`.tools/nx/${file}`)))
      throw Error('Nx manifest or lock drift');
  if (fs.existsSync('node_modules/nx')) throw Error('Duplicate root Nx. Run npm run bootstrap.');
  return dependencies('.tools/nx');
});
for (const name of ['tsc', 'vite', 'vitest', 'biome', 'depcruise', 'playwright', 'openspec', 'bd'])
  check(name, () => run(local(name), [name === 'bd' ? 'version' : '--version']).split('\n')[0]);
check('Telemetry off', () => {
  const left = reportingTools();
  if (left.length) throw Error(`${left.join(', ')} still reporting, run node scripts/telemetry-off.mjs`);
  return 'every tool';
});
check('Nx affected tasks', () => {
  const info = JSON.parse(
    run(process.execPath, [
      'scripts/nx.mjs',
      'affected',
      '-t',
      'build',
      '--files=src/sim/tuning/index.ts',
      '--explain=stdout',
    ]),
  );
  return (
    info.affected?.['game:build'] &&
    json('.tools/nx/node_modules/nx/package.json').version +
      ' with TypeScript ' +
      json('.tools/nx/node_modules/typescript/package.json').version
  );
});
check('Open Policy Agent', () => {
  const opa = (args) => run('.tools/bin/opa', args, root, 15_000);
  const version = opa(['version']).split('\n')[0];
  if (version !== `Version: ${OPA_VERSION.slice(1)}`) throw Error('OPA version mismatch');
  opa(['check', '--strict', 'engineering/policies']);
  return `${version} ${opa(['test', '--fail-on-empty', 'engineering/policies'])}`;
});
check('Planner and schemas', () => {
  const result = JSON.parse(
    run(process.execPath, ['scripts/impact-plan.ts', '--files', 'INTENTION.md', '--json']),
  );
  return (
    result.plan.permitted &&
    result.plan.impact_classification === 'verified_no_impact' &&
    !result.plan.required_checks.length &&
    'prose case passed'
  );
});
check('Playwright browser', () => {
  const system = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ].find((f) => fs.existsSync(f));
  if (system) return system;
  return run(process.execPath, [
    '-e',
    "const {chromium}=require('@playwright/test');require('fs').accessSync(chromium.executablePath());console.log('bundled Chromium')",
  ]);
});
const state = inventory();
check(
  'Agent instructions',
  () => state.instructions < 12000 && state.claudeImport && state.sharedSkills && 'shared',
);
check(
  'Superpowers and skills',
  () =>
    !state.invalid.length &&
    fs.existsSync('.agents/skills/superpowers/upstream/SOURCE.md') &&
    `${state.skills} skills`,
);
check('Routing', () => state.verbs === 71 && '71 verbs');
check('ADR lookup', () => recall('ADR-0001').length === 1 && `${state.decisions} decisions`);
check('Beads gates', () => run(local('bd'), ['gate', '--help']).includes('gate'));
check(
  'Traceability',
  () => {
    const result = JSON.parse(run(process.execPath, ['scripts/spec-trace-check.ts', '--all']));
    if (result.gapCount) throw Error(`${result.gapCount} scenario and evidence gaps`);
    return `${result.checkedChanges} changes`;
  },
  false,
);
check(
  'Live Beads and embedded Dolt',
  () =>
    fs.existsSync('.beads/embeddeddolt') &&
    Array.isArray(
      JSON.parse(run(local('bd'), ['ready', '--readonly', '--sandbox', '--limit', '1', '--json'])),
    ) &&
    'readable',
  false,
);
for (const [name, present] of Object.entries(state.cli)) check(name, () => present && 'CLI on PATH', false);
check(
  'Basic Memory link index',
  () => recall('').every((d) => fs.existsSync(`.tools/memory/index/${d.id}.md`)) && 'ADR links present',
  false,
);
check(
  'BeadSpec',
  () => {
    const app = '/Applications/BeadSpec.app';
    if (process.platform !== 'darwin' || !fs.existsSync(app)) throw Error('No macOS bundle detected');
    const version = run('plutil', [
      '-extract',
      'CFBundleShortVersionString',
      'raw',
      `${app}/Contents/Info.plist`,
    ]);
    try {
      run('spctl', ['--assess', '--type', 'execute', app]);
    } catch {
      throw Error(`${version} installed, Gatekeeper assessment failed`);
    }
    return version;
  },
  false,
);
for (const [name, detail] of [
  ['Beads Viewer', 'retired; use bd ready'],
  ['GitNexus', 'excluded by project licensing policy'],
  ['Linear', 'external product integration outside bootstrap'],
])
  checks.push({ name, status: 'excluded', required: false, detail });
const failed = checks.filter((c) => c.status === 'fail').length;
const warnings = checks.filter((c) => c.status === 'warning').length;
if (process.argv.includes('--json')) console.log(JSON.stringify({ failed, warnings, checks }, null, 2));
else {
  for (const c of checks) console.log(c.status.padEnd(9), c.name, c.detail);
  console.log(`${failed} required failures, ${warnings} optional warnings`);
}
if (failed) process.exitCode = 1;
