import { describe, expect, test } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import {
  authorizeSector3Outpost3,
  getSector1FloorDescent,
  getSector2FloorDescent,
  getSector3FloorDescent,
} from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { Drop } from '../../../src/sim/traits';
import { deployZone, descend, killAll, summonBoss } from '../fixtures/campaignRun';

/**
 * Items above Common, in percent of all items of one full clear without the boss. The limits are
 * decided: a slow start, and never a lower share than in the zone before. Change
 * `dynamicRarityScaling.ts` only so that they still hold.
 */
const TARGET: readonly [zone: string, percent: number][] = [
  ['corroded_noir', 0],
  ['subdeck_media', 4],
  ['cyanotype_vault', 9],
  ['sodium_lightbox', 15],
  ['ferrofluid_forge', 21],
  ['amber_dew', 28],
  ['bloom_gallery', 38],
  ['triptych_monolith', 42],
  ['polarized_prism', 49],
];
const TOLERANCE = 3;

const all = new Map<string, number>();
const better = new Map<string, number>();
const add = (to: Map<string, number>, zone: string, n: number) => to.set(zone, (to.get(zone) ?? 0) + n);

/** Counts and removes the items on the floor. */
function countItems(sim: SimInternal, zone: string): void {
  for (const e of sim.world.query(Drop)) {
    const item = e.get(Drop)?.item;
    if (!item) continue;
    add(all, zone, 1);
    if (item.tier > 1) add(better, zone, 1);
    e.destroy();
  }
}

function descent(sim: SimInternal) {
  const d = getSector1FloorDescent(sim) ?? getSector2FloorDescent(sim) ?? getSector3FloorDescent(sim);
  if (!d) throw new Error('not in a zone');
  return d;
}

const share = (zone: string) => (100 * (better.get(zone) ?? 0)) / (all.get(zone) ?? 1);

describe('rarity from zone to zone', () => {
  test.each([7, 11, 23])('one character clears nine zones, seed %i', { timeout: 60_000 }, (seed) => {
    const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
    authorizeSector3Outpost3(sim);
    for (const [zone] of TARGET) {
      deployZone(sim, zone);
      for (;;) {
        killAll(sim);
        const { currentFloor, totalFloors } = descent(sim);
        if (currentFloor >= totalFloors) break;
        countItems(sim, zone);
        step(sim, noActions());
        descend(sim);
      }
      countItems(sim, zone);
      const boss = summonBoss(sim);
      countItems(sim, zone);
      killAll(sim, [boss]);
      step(sim, noActions());
    }
    destroySim(sim);
  });

  test.each(TARGET)('%s: about %i percent above Common', (zone, percent) => {
    expect(all.get(zone)).toBeGreaterThan(100);
    expect(Math.abs(share(zone) - percent)).toBeLessThanOrEqual(percent === 0 ? 0 : TOLERANCE);
  });

  test('the share never falls from one zone to the next', () => {
    const shares = TARGET.map(([zone]) => share(zone));
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
  });
});
