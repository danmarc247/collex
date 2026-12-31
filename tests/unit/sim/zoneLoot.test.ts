import { afterEach, describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { type DropContext, NO_LOOT_MULT, rollDrops, starterInventory } from '../../../src/sim/items';
import { campaignLootMult } from '../../../src/sim/systems/campaignXp';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { authorizeSector3Outpost3 } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { Drop, Enemy } from '../../../src/sim/world/traits';
import { deployZone, enemiesOf, killAll } from '../fixtures/campaignRun';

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
      characterLevel: 9,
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
  ])('Same material with fewer enemies: %s', (zone, normals) => {
    const s = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
    sim = s;
    authorizeSector3Outpost3(s);
    deployZone(s, zone);
    let normal = 0;
    let elite = 0;
    for (const e of enemiesOf(s)) {
      const isElite = e.get(Enemy)?.elite === true;
      const { items, material } = campaignLootMult(s, e, isElite);
      expect(items).toBe(isElite ? 1 : zone === 'sodium_lightbox' ? 0.021 : 0.045);
      if (isElite) elite += material;
      else normal += material;
    }
    expect(normal).toBeCloseTo(normals, 6);
    expect(elite).toBeCloseTo(14, 6);
  });

  test.each([false, true])('Items and material follow their own factor, stims none (elite: %s)', (elite) => {
    const one = average({ elite });
    const more = average({ elite, lootMult: { items: 1, material: 2.8 } });
    for (const what of ['scrip', 'tape', 'redaction'] as const) {
      expect(more[what] / one[what], what).toBeGreaterThan(2.55);
      expect(more[what] / one[what], what).toBeLessThan(3.1);
    }
    expect(more.item / one.item).toBeGreaterThan(0.93);
    expect(more.item / one.item).toBeLessThan(1.07);
    expect(more.stim).toBeCloseTo(one.stim, 1);
    const items = average({ elite, lootMult: { items: 2, material: 1 } });
    expect(items.item / one.item).toBeGreaterThan(1.88);
    expect(items.item / one.item).toBeLessThan(2.12);
  });

  test('Foundry floor bosses pay one campaign item', () => {
    const s = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
    sim = s;
    authorizeSector3Outpost3(s);
    deployZone(s, 'sodium_lightbox');
    const boss = enemiesOf(s).find((e) => e.get(Enemy)?.kind === 'understudy');
    if (!boss) throw Error('missing floor boss');
    expect(campaignLootMult(s, boss, true).campaign).toBe(true);
    killAll(s, [boss]);
    expect([...s.world.query(Drop)].filter((e) => e.get(Drop)?.item)).toHaveLength(1);
  });

  test('Bosses, summons and other scenes keep their loot', () => {
    const s = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    sim = s;
    for (const e of enemiesOf(s).slice(0, 5)) expect(campaignLootMult(s, e, false)).toEqual(NO_LOOT_MULT);
    deployZone(s, 'corroded_noir');
    const { x, z } = s.level.start;
    for (const kind of ['standin', 'understudy'] as const) {
      const late = spawnEnemy(s, kind, x, z, { pack: 9999, elite: false, level: 1, awake: true });
      expect(campaignLootMult(s, late, false)).toEqual(NO_LOOT_MULT);
    }
  });
});
