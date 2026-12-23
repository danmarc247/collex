import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, test } from 'vitest';

test('local Markdown and evidence links still resolve after OpenSpec archival', () => {
  const missing: string[] = [];
  for (const file of readdirSync('openspec', { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.md')) continue;
    const source = join('openspec', file);
    const prose = readFileSync(source, 'utf8').replace(/```[\s\S]*?```|`[^`\n]*`/g, '');
    for (const [, url] of prose.matchAll(/\]\((\.\.?\/[^\s)#?]+)/g)) {
      if (!url) continue;
      const target = resolve(dirname(source), decodeURIComponent(url));
      if (!existsSync(target)) missing.push(`${source} -> ${relative('.', target)}`);
    }
  }
  expect(missing).toEqual([]);
});
