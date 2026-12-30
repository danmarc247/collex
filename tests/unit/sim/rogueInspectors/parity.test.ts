import { afterEach, describe, expect, test } from 'vitest';
import { CAMPAIGN_FLOOR_ENEMIES } from '../../../../src/sim/level/placementTuning';
import { CAMPAIGN_ZONES } from '../../../../src/sim/systems/campaignXp';
import { INSPECTOR_TECHNIQUES } from '../../../../src/sim/systems/rogueInspectors';
import { closeAll } from './kit';
import { playRun } from './parity';

afterEach(closeAll);
const [low, high] = CAMPAIGN_FLOOR_ENEMIES;

describe.each(CAMPAIGN_ZONES.map((z, i) => [z.id, i] as const))('%s', (zoneId, i) => {
  // Scenario: Rolling a rival on a replay
  test('a rival changes neither enemies nor quota, XP, drops and gate of any floor', () => {
    const technique = INSPECTOR_TECHNIQUES[i % 3] ?? 'volley';
    const plain = playRun(40 + i, zoneId, 'none');
    const floor = 1 + (i % plain.floors.length);
    const met = playRun(40 + i, zoneId, { technique, floor });
    expect(plain.floors.every((f) => f.rival === null)).toBe(true);
    expect(met.floors.filter((f) => f.rival !== null).map((f) => f.floor)).toEqual([floor]);
    expect(met.floors.map((f) => f.record)).toEqual(plain.floors.map((f) => f.record));
    for (const f of met.floors) {
      expect(f.enemies).toBeGreaterThanOrEqual(low);
      expect(f.enemies).toBeLessThanOrEqual(high);
    }
  });
});

describe('together with contracts', () => {
  test.each([
    ['hierarchy', 'cyanotype_vault'],
    ['corruption', 'sodium_lightbox'],
    ['blackout', 'white_void'],
    ['overpopulation', 'bloom_gallery'],
    ['recursion', 'splintered_web'],
  ] as const)('%s keeps its floors and pays the same with a rival', (contract, zoneId) => {
    const plain = playRun(9, zoneId, 'none', [contract]);
    const met = playRun(9, zoneId, { technique: 'leap', floor: 2 }, [contract]);
    expect(met.floors[1]?.rival).not.toBeNull();
    expect(met.floors.map((f) => f.record)).toEqual(plain.floors.map((f) => f.record));
  });
});
