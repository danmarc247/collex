import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const SIM = join(import.meta.dirname, '../../src/sim');

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
  );
}

// AGENTS.md rules 4 and 5.
const BANNED: [RegExp, string][] = [
  [/from\s+['"]three(\/|['"])/, 'imports three'],
  [/\bMath\.random\s*\(/, 'uses Math.random()'],
  [/\bDate\.now\s*\(/, 'uses Date.now()'],
  [/\bperformance\.now\s*\(/, 'uses performance.now()'],
  [/\b(document|window|navigator)\./, 'touches the DOM'],
];

test('src/sim imports neither three nor the DOM and uses no wall clock or Math.random', () => {
  const found: string[] = [];
  for (const file of files(SIM)) {
    const text = readFileSync(file, 'utf8');
    for (const [pattern, why] of BANNED) if (pattern.test(text)) found.push(`${file}: ${why}`);
  }
  expect(found).toEqual([]);
});
