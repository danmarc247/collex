import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { type DropContext, rollDrops, starterInventory } from '../../../src/sim/items';
import { createRng } from '../../../src/sim/rng';
import { campaignLootMult } from '../../../src/sim/systems/campaignXp';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { authorizeSector3Outpost3 } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { Enemy } from '../../../src/sim/traits';
import { deployZone, enemiesOf } from '../fixtures/campaignRun';

let sim: SimInternal | null = null;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = null;
});

/** Average loot of one kill over many rolls. */
function average(ctx: Partial<DropContext>, rolls = 12_000) {
  const rng = createRng(5);
  const inv = starterInventory(rng);
  const sum = { item: 0, scrip: 0, stim: 0, tape: 0, redaction: 0 };
  for (let i = 0; i < rolls; i++) {
    const drops = rollDrops(rng, inv, {
      enemyKind: 'enforcer',
      elite: false,
      level: 9,
      friction: 50,
      compliance: 0,
      scripPct: 0,
      ...ctx,
    });
    for (const d of drops) sum[d.what] += d.amount / rolls;
  }
  return sum;
}

describe('zone loot', () => {
  test.each([
    ['corroded_noir', 474],
    ['sodium_lightbox', 512],
    ['bloom_gallery', 512],
  ])('Same loot with fewer enemies: %s', (zone, normals) => {
    const s = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
    sim = s;
    authorizeSector3Outpost3(s);
    deployZone(s, zone);
    let normal = 0;
    let elite = 0;
    for (const e of enemiesOf(s)) {
      const isElite = e.get(Enemy)?.elite === true;
      if (isElite) elite += campaignLootMult(s, e, true);
      else normal += campaignLootMult(s, e, false);
    }
    expect(normal).toBeCloseTo(normals, 6);
    expect(elite).toBeCloseTo(14, 6);
  });

  test.each([false, true])(
    'Items, Scrip and material follow the factor, stims do not (elite: %s)',
    (elite) => {
      const one = average({ elite });
      const more = average({ elite, lootMult: 2.8 });
      for (const what of ['item', 'scrip', 'tape', 'redaction'] as const) {
        expect(more[what] / one[what], what).toBeGreaterThan(2.55);
        expect(more[what] / one[what], what).toBeLessThan(3.1);
      }
      expect(more.stim).toBeCloseTo(one.stim, 1);
    },
  );

  test('Bosses, summons and other scenes keep their loot', () => {
    const s = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    sim = s;
    for (const e of enemiesOf(s).slice(0, 5)) expect(campaignLootMult(s, e, false)).toBe(1);
    deployZone(s, 'corroded_noir');
    const { x, z } = s.level.start;
    for (const kind of ['standin', 'understudy'] as const) {
      const late = spawnEnemy(s, kind, x, z, { pack: 9999, elite: false, level: 1, awake: true });
      expect(campaignLootMult(s, late, false)).toBe(1);
    }
  });
});
