/** Spec item-flavor: how a drop gets its name and its sentence. */
import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { generateItem } from '../../../src/sim/items';
import { BASE_BY_ID } from '../../../src/sim/items/bases';
import { BRICK_TELLS, GEM_TELLS, T2_PREFIXES } from '../../../src/sim/items/flavor';
import { fill, type GenOptions } from '../../../src/sim/items/generate';
import { ItemSchema } from '../../../src/sim/items/itemSchema';

const drops = (opts: Partial<GenOptions>, count = 60, seed = 7) => {
  const rng = createRng(seed);
  const ids = { nextId: 1 };
  return Array.from({ length: count }, () =>
    generateItem(rng, ids, { level: 10, kind: 'weapon', ...opts } as GenOptions),
  );
};
const baseName = (id: string) => BASE_BY_ID.get(id)?.name;

describe('item flavour', () => {
  test('Same seed: names and sentences repeat', () => {
    const texts = () => drops({ tier: 5 }).map((i) => [i.name, i.flavor]);
    expect(texts()).toEqual(texts());
  });

  test('Saved item: name and sentence come back unchanged', () => {
    for (const tier of [1, 2, 3, 4, 5, 6] as const) {
      for (const item of drops({ tier })) {
        const loaded = ItemSchema.parse(JSON.parse(JSON.stringify(item)));
        expect([loaded.name, loaded.flavor]).toEqual([item.name, item.flavor]);
      }
    }
  });

  test('Relic of a slot: a tier 4 baton is Static Debt Collector or Apology Prod', () => {
    const names = new Set(drops({ tier: 4, weaponClass: 'baton' }).map((i) => i.name));
    expect([...names].sort()).toEqual(['Apology Prod', 'Static Debt Collector']);
  });

  test('Relic effect: Static Debt Collector carries static_debt on a shock baton', () => {
    const relic = drops({ tier: 4, weaponClass: 'baton' }).find((i) => i.name === 'Static Debt Collector');
    expect(relic?.base).toBe('shock_baton');
    expect(relic?.effects).toContain('static_debt');
  });

  test('Tier 2 name: a prefix and the base name', () => {
    for (const i of drops({ tier: 2 }))
      expect(T2_PREFIXES.map((p) => `${p} ${baseName(i.base)}`)).toContain(i.name);
  });

  test('Tier 5 name: the base name, a suffix word and a number from 2 to 40', () => {
    for (const i of drops({ tier: 5 })) {
      const [base, suffix] = i.name.split(', ');
      expect(base).toBe(baseName(i.base));
      const [, number] = suffix?.match(/^(?:Batch|Lot|Series|Unit) (\d+)$/) ?? [];
      expect(Number(number)).toBeGreaterThanOrEqual(2);
      expect(Number(number)).toBeLessThanOrEqual(40);
    }
  });

  test('Placeholders: a serial has four digits, an unknown key stays', () => {
    const rng = createRng(3);
    for (let i = 0; i < 50; i++) expect(fill(rng, '{n}')).toMatch(/^[1-9]\d{3}$/);
    expect(fill(rng, 'a {zz} b')).toBe('a {zz} b');
  });

  test('Lens and brick draw from their own pools', () => {
    const fixed = GEM_TELLS.lens?.map((t) => t.split('{')[0] as string) ?? [];
    for (const i of drops({ kind: 'lens' })) expect(fixed.some((t) => i.flavor.startsWith(t))).toBe(true);
    for (const i of drops({ kind: 'prop' })) {
      expect(i.name).toBe('Foam Brick');
      expect(BRICK_TELLS).toContain(i.flavor);
    }
  });
});
