import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { checkWiki } from '../../../scripts/wiki-check.ts';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'collex-wiki-'));
  cpSync('docs/wiki', dir, { recursive: true });
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('the published player guide is complete', async () => {
  expect(await checkWiki(dir)).toEqual([]);
});
test('empty directories and missing lemmas cannot pass', async () => {
  rmSync(join(dir, 'combat.md'));
  expect(await checkWiki(dir)).toContainEqual(expect.stringContaining('combat.md'));
  rmSync(dir, { recursive: true });
  expect((await checkWiki(dir)).length).toBeGreaterThan(0);
});
test.each([
  ['[absent](missing.md)', 'missing.md'],
  ['[typo](combat.md#no-such-section)', 'no-such-section'],
  ['![lost](media/missing.webp)', 'missing.webp'],
  ['[up](../GAME.md)', '../GAME.md'],
  ['[remote](https://example.org)', 'https://example.org'],
  ['[indirect][missing]', 'link'],
  ['<img src="bad">', 'HTML'],
  ['Choose your CLASSES', 'terminology'],
  ['Choose a class', 'terminology'],
  ['Tape & Bolts', 'terminology'],
  ['Compare to PoE', 'terminology'],
])('rejects invalid text %s', async (text, reason) => {
  appendFileSync(join(dir, 'index.md'), `\n${text}\n`);
  expect(await checkWiki(dir)).toContainEqual(expect.stringContaining(reason));
});
test.each(['title: ""', 'id: another', 'summary: []', 'category: 12', 'order: -2', 'order: 0'])(
  'rejects bad or duplicate metadata %s',
  async (replacement) => {
    const path = join(dir, 'combat.md');
    const key = replacement.split(':')[0];
    writeFileSync(path, readFileSync(path, 'utf8').replace(new RegExp(`^${key}:.*`, 'm'), replacement));
    expect(await checkWiki(dir)).toContainEqual(expect.stringContaining('combat.md'));
  },
);
test('rejects missing frontmatter and duplicate fields', async () => {
  const file = join(dir, 'combat.md');
  const original = readFileSync(file, 'utf8');
  for (const bad of ['# Combat', original.replace('---', '---\nid: combat')]) {
    writeFileSync(file, bad);
    expect(await checkWiki(dir)).toContainEqual(expect.stringContaining('combat.md'));
  }
});
test('rejects oversized or corrupt WebP files', async () => {
  const path = join(dir, 'media', 'combat--hud.webp');
  writeFileSync(path, Buffer.alloc(80001));
  expect(await checkWiki(dir)).toContainEqual(expect.stringContaining('80000'));
  writeFileSync(path, 'invalid');
  expect(await checkWiki(dir)).toContainEqual(expect.stringContaining('invalid WebP'));
});
