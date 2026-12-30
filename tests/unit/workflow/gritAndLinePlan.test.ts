/** The plan of the change `grit-and-line` holds together before anything of it is built. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

const DIR = resolve('openspec/changes/grit-and-line');
const read = (file: string) => readFileSync(resolve(DIR, file), 'utf8');

// The change moves to the archive when it is done; its scenarios then have gameplay tests of their own.
test.skipIf(!existsSync(DIR))('every scenario can be measured and has a row in verification.md', () => {
  const rows = read('verification.md');
  for (const capability of readdirSync(resolve(DIR, 'specs'))) {
    const scenarios = read(`specs/${capability}/spec.md`).split('#### Scenario: ').slice(1);
    expect(scenarios.length, capability).toBeGreaterThan(2);
    for (const text of scenarios) {
      const name = text.slice(0, text.indexOf('\n'));
      expect(text, name).toMatch(/\*\*WHEN\*\*[\s\S]*\*\*THEN\*\*/);
      expect(rows, name).toContain(`| ${name} |`);
    }
  }
});

test.skipIf(!existsSync(DIR))('the plan keeps the tilesets apart and changes no rule of the game', () => {
  expect(read('design.md')).toContain('Every value of this change is a row per tileset');
  expect(read('proposal.md')).toContain('No change to simulation, collision, drops, balance or saves');
});
