/** Planning checks only. An implemented feature must replace its roadmap evidence with gameplay tests. */
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const plans = [
  ['relay-partners', 'at the same enemy health and payout'],
  ['outpost-restoration', 'without offline accrual, decay or missed rewards'],
  ['stacks-blackout-routes', 'without requiring the unchosen branch'],
  ['proving-bay-trials', 'without losing gear, currency or earlier checkpoints'],
  ['rogue-inspectors', 'preserve enemy count, clearance quota and reward budget'],
  ['signature-tradeoffs', 'the gained interaction and the displaced effect before committing'],
  ['scaled-route-board', 'any cleared zone to be replayed immediately'],
  ['bench-preview', 'item, random stream and wallet unchanged'],
] as const;

test.each(plans)('roadmap scope for %s keeps the campaign gates and a testable constraint', (name, limit) => {
  const archived = name === 'stacks-blackout-routes';
  const dir = archived
    ? 'openspec/changes/archive/2026-12-31-stacks-blackout-routes'
    : `openspec/changes/${name}`;
  if (archived) {
    expect(readFileSync(`${dir}/proposal.md`, 'utf8')).toContain('Withdrawn on 31 December 2026');
    expect(existsSync(`openspec/specs/${name}`)).toBe(false);
  }
  if (!existsSync(dir)) {
    // After delivery the main specification, rather than a proposal, owns the constraint.
    expect(readFileSync(`openspec/specs/${name}/spec.md`, 'utf8')).toContain(limit);
    return;
  }
  const file = (path: string) => readFileSync(`${dir}/${path}.md`, 'utf8');
  const proposal = file('proposal');
  expect(proposal).toContain('level 27 first clear, scaled replays and level 30 finale');
  expect(proposal).toContain(limit);
  const spec = file(`specs/${name}/spec`);
  expect(spec).toContain(limit);
  const steps = file('tasks');
  expect(steps).toMatch(/1\.2 .*depends: 1\.1/);
  expect(steps).toMatch(/1\.3 .*depends: 1\.2/);
  if (steps.includes('[x] 1.3')) expect(file('verification')).not.toContain('roadmapContracts.test.ts');
});
