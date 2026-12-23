import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { externalTitle } from '../../../scripts/player-terminology.ts';

const root = resolve(import.meta.dirname, '../../..');

test('game source, dialogue, documentation and specs use project terminology', () => {
  const violations: string[] = [];
  for (const dir of ['src', 'story', 'docs', 'openspec', '.']) {
    const base = join(root, dir);
    for (const name of readdirSync(base, { recursive: dir !== '.', encoding: 'utf8' })) {
      if (!/\.(ts|css|ink|md)$/.test(name)) continue;
      const text = readFileSync(join(base, name), 'utf8');
      if (externalTitle.test(text) || /\b(?:acts? (?:I{1,3}|IV|V|[1-5])|auteur)\b/i.test(text)) {
        violations.push(join(dir, name));
      }
    }
  }
  expect(violations).toEqual([]);
});
