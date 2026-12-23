import { expect, test } from 'vitest';
import { campaignBatch } from './batch';
import type { CampaignResult } from './campaign';
import { newRecord } from './record';
import type { Try } from './visit';

function run(seed: number, tries: Try[]): CampaignResult & { commit: string } {
  return {
    seed,
    weapon: 'rifle',
    commit: '12345678',
    stopped: 'fixture end',
    rows: [
      {
        zone: 'amber_dew',
        levelIn: 11,
        levelOut: 13,
        tries,
        arena: { skills: 10, weaponOnly: 20 },
      },
    ],
  };
}

test('retries add to time and damage but do not inflate clears or zone boss counts', () => {
  const dead: Try = { ...newRecord(), steps: 3600, end: 'dead', lost: { burn: 1 } };
  const clear: Try = {
    ...newRecord(),
    steps: 7200,
    end: 'clear',
    lost: { burn: 0.5, drone: 0.5 },
    bosses: [
      { steps: 60, dead: true, zoneBoss: false },
      { steps: 7200, dead: true, zoneBoss: true },
    ] as Try['bosses'],
  };
  const text = campaignBatch([run(7, [dead, clear]), run(11, [dead])]);
  expect(text).toContain('| amber_dew | 11 | 1/2 | 2 | 0 | 2.0 | 120 | burn (83%) |');
  expect(text).not.toContain('NaN');
});

test('rejects duplicate attempts, unfinished output and mixed code versions', () => {
  const a = run(7, [{ ...newRecord(), steps: 3600, end: 'dead' }]);
  expect(() => campaignBatch([a, a])).toThrow(/duplicate/i);
  expect(() => campaignBatch([{ ...a, stopped: 'still running' }])).toThrow(/running/i);
  expect(() => campaignBatch([a, { ...a, seed: 11, commit: 'other' }])).toThrow(/revision/i);
  expect(() => campaignBatch([{ ...a, stopped: null }])).toThrow(/finale/i);
  expect(() => campaignBatch([{ ...a, rows: [...a.rows, ...a.rows] }])).toThrow(/duplicate zone/i);
  expect(() => campaignBatch([])).toThrow(/empty/i);
});

test('pairs each repeat with the same character’s first clear and excludes failed attempts', () => {
  function visit(seconds: number, end: Try['end'] = 'clear'): Try {
    return {
      ...newRecord(),
      end,
      bosses: [
        { zoneBoss: false, dead: true, steps: 60 },
        { zoneBoss: true, dead: true, steps: seconds * 60, meeting: { playerLevel: 14, bossHealth: 500 } },
      ] as Try['bosses'],
    };
  }
  const a = run(7, [visit(90)]);
  const b = run(11, [visit(25)]);
  const original = a.rows[0];
  if (!original) throw new Error('Missing fixture');
  const repeat = (tries: Try[]) => ({ ...original, zone: 'amber_dew again', tries });
  a.rows.push(repeat([visit(2, 'lost'), visit(60)]), repeat([visit(30)]));
  b.rows.push(repeat([visit(40)]), repeat([visit(4, 'dead')]));
  const text = campaignBatch([a, b]);
  expect(text).toContain('| amber_dew | 1 | 2 | 57.5 | 50.0 | 1/2 | 1/2 | 14 → 14 | 0/2 |');
  expect(text).toContain('| amber_dew | 2 | 1 | 90.0 | 30.0 | 1/1 | 1/1 | 14 → 14 | 0/1 |');
  expect(() => campaignBatch([{ ...a, rows: [repeat([visit(30)])] }])).toThrow(/first clear/i);
});
