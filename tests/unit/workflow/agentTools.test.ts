import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'vitest';
import { conflicts, inventory, recall, route } from '../../../scripts/agent-tools';

it('routes bilingual compound requests without executing them', () => {
  assert.deepEqual(
    route('Inspect the code, then compare and report').map((r) => r.verb),
    ['Inspect', 'Compare', 'Report'],
  );
  assert.deepEqual(
    route('Vergleiche und prüfe dann die Spezifikation').map((r) => r.verb),
    ['Compare', 'Verify'],
  );
  assert.equal(route('Trace a requirement')[0]?.tool, 'verify-change');
  assert.equal(route('Trace the function')[0]?.tool, 'analyze-impact');
  assert.equal(
    route('Review but do not deploy').some((r) => r.verb === 'Deploy'),
    false,
  );
  assert.equal(inventory().verbs, 71);
});
it('reports overlapping ownership, expired claims and shared resources', () => {
  const claims = [{ id: 'a', paths: ['src/sim', 'port:4173'], expired: true }];
  assert.deepEqual(conflicts(claims, 'b', ['src/sim/player.ts', 'port:4173']), claims);
  assert.deepEqual(conflicts(claims, 'b', ['src/simple']), []);
  assert.throws(() => conflicts(claims, 'b', ['../escape']));
});
it('retrieves an ADR by ID from its authoritative file', () => {
  assert.equal(recall('adr-0001').length, 1);
  assert.ok(recall('ADR-0001')[0]?.file.endsWith('.md'));
});

it('reserves and hands off a resource in an independent Beads database', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'collex-claims-'));
  const env = { PATH: process.env.PATH, HOME: cwd, BEADS_ACTOR: 'fixture-alpha' };
  const run = (cmd: string, ...args: string[]) =>
    execFileSync(cmd, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const agent = (...args: string[]) => run(process.execPath, 'scripts/agent-tools.ts', ...args);
  const bd = (...args: string[]) => run(path.resolve('node_modules/.bin/bd'), ...args);
  try {
    fs.mkdirSync(path.join(cwd, 'scripts'));
    fs.mkdirSync(path.join(cwd, 'node_modules'));
    fs.copyFileSync('scripts/agent-tools.ts', path.join(cwd, 'scripts/agent-tools.ts'));
    fs.symlinkSync(path.resolve('node_modules/.bin'), path.join(cwd, 'node_modules/.bin'), 'junction');
    run('git', 'init', '-b', 'main');
    run('git', 'config', 'user.name', 'Fixture');
    run('git', 'config', 'user.email', 'fixture@example.test');
    run('git', 'commit', '--allow-empty', '-m', 'Initial');
    bd('init', '--prefix', 'tst', '--quiet');
    assert.ok(fs.existsSync(path.join(cwd, '.beads/embeddeddolt')));
    const id = bd('create', 'fixture', '--silent');
    bd('update', id, '--claim');
    const own = JSON.parse(agent('reserve', id, 'src/sim', 'port:4173'));
    assert.equal(own.actor, 'fixture-alpha');
    assert.equal(JSON.parse(agent('check', 'other', 'src/sim/foo.ts')).clashes.length, 1);
    env.BEADS_ACTOR = 'fixture-beta';
    assert.throws(() => agent('handoff', id, 'unauthorized'));
    env.BEADS_ACTOR = 'fixture-alpha';
    agent('handoff', id, 'Verified ownership in the fixture.');
    assert.equal(JSON.parse(agent('check', 'other', 'src/sim/foo.ts')).clashes.length, 0);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}, 90000);
