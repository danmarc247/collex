import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { AFFIX_BY_ID, affixPool, isConditional } from '../../../src/sim/items/affixes';
import { generateItem } from '../../../src/sim/items/index';
import { AFFIX_COUNT } from '../../../src/sim/items/tuning';
import { ITEM_SLOTS, type Tier } from '../../../src/sim/items/types';

function rollMany(count: number, tier: Tier, level: number, seed: number) {
  const rng = createRng(seed);
  const inv = { nextId: 1 };
  return Array.from({ length: count }, () => generateItem(rng, inv, { tier, level }));
}

describe('Progressive early itemization guardrails', () => {
  test('AFFIX_COUNT enforces 0 affixes on Tier 1 and 1-2 affixes on Tier 2', () => {
    expect(AFFIX_COUNT[1]).toEqual([0, 0]);
    expect(AFFIX_COUNT[2]).toEqual([1, 2]);
  });

  test('50 rolled Tier 1 (Common) items have 0 affixes', () => {
    const items = rollMany(50, 1, 1, 101);
    expect(items).toHaveLength(50);
    for (const item of items) {
      expect(item.tier).toBe(1);
      expect(item.affixes).toEqual([]);
      expect(Object.keys(item.stats).length).toBeGreaterThan(0);
    }
  });

  test('50 rolled Tier 2 (Uncommon) items have 1..2 direct Tier-A affixes and 0 conditional affixes', () => {
    const items = rollMany(50, 2, 3, 202);
    expect(items).toHaveLength(50);

    const counts = new Set<number>();
    for (const item of items) {
      expect(item.tier).toBe(2);
      expect(item.affixes.length).toBeGreaterThanOrEqual(1);
      expect(item.affixes.length).toBeLessThanOrEqual(2);
      counts.add(item.affixes.length);

      for (const af of item.affixes) {
        expect(isConditional(af.id)).toBe(false);
        const group = AFFIX_BY_ID.get(af.id)?.group;
        expect(group === 'flat' || group === 'plain').toBe(true);
      }
    }

    expect(counts.has(1)).toBe(true);
    expect(counts.has(2)).toBe(true);
  });

  test('Tier 3 (Rare) items have 0 conditional affixes', () => {
    const items = rollMany(50, 3, 6, 303);
    expect(items).toHaveLength(50);
    for (const item of items) {
      expect(item.tier).toBe(3);
      for (const af of item.affixes) {
        expect(isConditional(af.id)).toBe(false);
        expect(AFFIX_BY_ID.get(af.id)?.group).not.toBe('conditional');
      }
    }
  });

  test('affixPool excludes conditional affixes below Tier 4 and includes them at Tier 4+', () => {
    for (const slot of ITEM_SLOTS) {
      const wc = slot === 'weapon' ? 'rifle' : null;
      for (const tier of [1, 2, 3] as const) {
        expect(affixPool(slot, wc, tier, ['conditional'])).toEqual([]);
        expect(affixPool(slot, wc, tier).some((d) => d.group === 'conditional')).toBe(false);
      }
      for (const tier of [4, 5, 6] as const) {
        expect(affixPool(slot, wc, tier, ['conditional']).length).toBeGreaterThan(0);
        expect(affixPool(slot, wc, tier).some((d) => d.group === 'conditional')).toBe(true);
      }
    }
  });

  test('Tier 4+ (Epic/Legendary/Artifact) items can roll conditional affixes', () => {
    for (const tier of [4, 5, 6] as const) {
      const items = rollMany(80, tier, 12 + (tier - 4) * 6, 400 + tier);
      const conditionalCount = items.reduce(
        (sum, item) => sum + item.affixes.filter((af) => isConditional(af.id)).length,
        0,
      );
      expect(conditionalCount).toBeGreaterThan(0);
    }
  });
});
