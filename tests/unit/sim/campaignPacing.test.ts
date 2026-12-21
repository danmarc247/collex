import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { CAMPAIGN_ZONES, isCampaignCleared } from '../../../src/sim/systems/campaignXp';
import { authorizeSector3Outpost3 } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { xpForLevel } from '../../../src/sim/systems/rating';
import { Run } from '../../../src/sim/traits';
import { clearZone, levelOf } from '../fixtures/campaignRun';

/* Real floors for Sectors I to III; Sectors IV and V have no deploy path yet and use STAND_IN_ZONES. */

let sim: SimInternal | null = null;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = null;
});

function start(level = 1): SimInternal {
  const s = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  sim = s;
  const r = s.world.get(Run);
  if (r) s.world.set(Run, { ...r, level, xp: 0, xpNext: xpForLevel(level) });
  authorizeSector3Outpost3(s);
  return s;
}

describe('campaign pacing', () => {
  test('Zone 1 full clear', () => {
    const s = start();
    clearZone(s, 'corroded_noir');
    expect(levelOf(s)).toBe(3);
  });

  test('Campaign in order', { timeout: 120_000 }, () => {
    const s = start();
    const reached: string[] = [];
    for (const zone of CAMPAIGN_ZONES) {
      expect(isCampaignCleared(s)).toBe(false);
      clearZone(s, zone.id);
      const r = s.world.get(Run);
      reached.push(`${zone.id} ${(levelOf(s) + (r?.xp ?? 0) / (r?.xpNext ?? 1)).toFixed(1)}`);
      expect(Math.abs(levelOf(s) - zone.exitLevel), reached.join(', ')).toBeLessThanOrEqual(1);
    }
    expect(levelOf(s), reached.join(', ')).toBe(27);
  });

  test('Push to the cap', { timeout: 120_000 }, () => {
    const s = start(27);
    Object.assign(s, { finaleBossDefeated: true });
    let clears = 0;
    while (levelOf(s) < 30 && clears < 9) {
      clearZone(s, CAMPAIGN_ZONES[clears % 9]?.id ?? '');
      clears++;
    }
    expect(clears).toBeGreaterThanOrEqual(5);
    expect(clears).toBeLessThanOrEqual(7);
  });
});
