import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { CAMPAIGN_ZONES, isCampaignCleared } from '../../../src/sim/systems/campaignXp';
import { authorizeSector3Outpost3 } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { xpForLevel } from '../../../src/sim/systems/rating';
import { Drop, Inventory, Run } from '../../../src/sim/world/traits';
import { clearZone, levelOf } from '../fixtures/campaignRun';
import { isBetter, isGear } from '../playthrough/campaign/gear';

/* Real floors for every Sector. */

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

  // Scenario: Campaign budget in play
  test('Campaign in order and push to the cap before the finale', { timeout: 120_000 }, () => {
    const s = start();
    const reached: string[] = [];
    // Count gear while traversing these floors once. Equip improvements immediately.
    const inv = s.world.get(Inventory);
    if (!inv) throw Error('missing starter inventory');
    const early = { drops: 0, upgrades: 0 };
    const middle = { drops: 0, upgrades: 0 };
    const late = { drops: 0, upgrades: 0 };
    for (const zone of CAMPAIGN_ZONES) {
      expect(isCampaignCleared(s)).toBe(false);
      const band = reached.length < 5 ? early : reached.length < 10 ? middle : late;
      clearZone(s, zone.id, () => {
        for (const e of [...s.world.query(Drop)]) {
          const item = e.get(Drop)?.item;
          if (!item) continue;
          band.drops++;
          if (isGear(item) && isBetter(s, item, 'halberd')) {
            band.upgrades++;
            inv.equipped[item.kind] = item;
          }
          e.destroy();
        }
      });
      const r = s.world.get(Run);
      reached.push(`${zone.id} ${(levelOf(s) + (r?.xp ?? 0) / (r?.xpNext ?? 1)).toFixed(1)}`);
      expect(Math.abs(levelOf(s) - zone.exitLevel), reached.join(', ')).toBeLessThanOrEqual(1);
    }
    expect(levelOf(s), reached.join(', ')).toBe(27);
    expect(isCampaignCleared(s)).toBe(true);
    // Campaign gear pacing
    const drops = early.drops + middle.drops + late.drops;
    const upgrades = early.upgrades + middle.upgrades + late.upgrades;
    expect(drops).toBeLessThan(750);
    expect(upgrades / drops).toBeGreaterThan(0.08);
    expect(upgrades / drops).toBeLessThan(0.12);
    expect(late.drops / 5).toBeGreaterThanOrEqual(20);
    expect(late.drops / 5).toBeLessThanOrEqual(40);
    expect(early.upgrades / early.drops).toBeGreaterThan(late.upgrades / late.drops);
    // Replay the earliest maps on the same character without completing the finale.
    let clears = 0;
    while (levelOf(s) < 30 && clears < 9) {
      clearZone(s, CAMPAIGN_ZONES[clears % 9]?.id ?? '');
      clears++;
    }
    expect(clears).toBeGreaterThanOrEqual(3);
    expect(clears).toBeLessThanOrEqual(4);
  });
});
