import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { openScenarios, readPriorities, specCoverage } from '../../../scripts/spec-coverage';

/** Scenarios without a test, per priority. Lower a number when tests are added; never raise one. */
const OPEN_LIMIT = { P0: 38, P1: 97, P2: 87, P3: 24 };

test('every capability has exactly one priority, and no priority names a capability that is gone', () => {
  const capabilities = readdirSync('openspec/specs', { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  expect([...readPriorities(process.cwd()).keys()].sort()).toEqual(capabilities.sort());
});

test('no priority gains a scenario without a test', () => {
  const open = { P0: [] as string[], P1: [] as string[], P2: [] as string[], P3: [] as string[] };
  for (const c of specCoverage())
    if (c.priority) open[c.priority].push(...openScenarios(c).map((s) => `${c.capability}: ${s.scenario}`));
  for (const priority of ['P0', 'P1', 'P2', 'P3'] as const)
    expect(open[priority].length, `${priority}:\n${open[priority].join('\n')}`).toBeLessThanOrEqual(
      OPEN_LIMIT[priority],
    );
});
