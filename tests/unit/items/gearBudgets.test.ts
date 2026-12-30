import { expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { carryOut } from '../../../src/sim/economy/workshop/orders';
import { describeItem, generateItem, rerollAffix } from '../../../src/sim/items';
import { BASES } from '../../../src/sim/items/bases';
import { ItemSchema } from '../../../src/sim/items/itemSchema';

test('Base and ordinary equipment', () => {
  const rng = createRng(733);
  const inv = { nextId: 1 };
  let three = 0;
  for (const base of BASES)
    for (const level of [1, 19, 20, 29, 30])
      for (const tier of [1, 2, 3, 4] as const) {
        const item = generateItem(rng, inv, { base: base.id, kind: base.kind, level, tier });
        if (base.kind !== 'weapon')
          expect(Object.keys(item.stats)).toEqual([item.stats.armor ? 'armor' : 'retention']);
        if (tier === 1 && base.kind !== 'weapon') {
          expect(describeItem(item).lines).toEqual([expect.stringMatching(/^\d+ Base (Armor|Retention)$/)]);
          expect(item.grantedSkills).toEqual([]);
        }
        expect(new Set(item.affixes.map((a) => a.id)).size).toBe(item.affixes.length);
        if (tier === 3 && level >= 20 && item.affixes.length === 3) three++;
        else expect(item.affixes.length).toBe([0, 0, 1, 2, 4][tier]);
      }
  expect(three).toBeGreaterThan(0);
  expect(three).toBeLessThan(BASES.length);
});
test('Legendary equipment', () => {
  for (const base of BASES)
    for (const level of [1, 29, 30]) {
      const item = generateItem(
        createRng(7),
        { nextId: 1 },
        { base: base.id, kind: base.kind, level, tier: 5 },
      );
      expect(item.affixes).toHaveLength(level === 30 ? 2 : 1);
      expect(item.skillChange).toBeDefined();
      expect(item.effects).toEqual([]);
    }
});
test('Artifact identity', () => {
  for (const base of BASES) {
    const make = (seed: number) =>
      generateItem(
        createRng(seed),
        { nextId: seed },
        { base: base.id, kind: base.kind, level: 30, tier: 6, friction: seed },
      );
    const item = make(1);
    expect(item.affixes).toEqual(make(99).affixes);
    expect(item.affixes).toHaveLength(2);
    expect(item.affixes.every((a) => a.paradox)).toBe(true);
    expect(item.sockets).toBeNull();
    expect(rerollAffix(createRng(2), item, 0)).toBe(false);
  }
});
test('Workshop limits', () => {
  const item = generateItem(createRng(7), { nextId: 1 }, { kind: 'head', level: 2, tier: 1 });
  carryOut(
    item,
    { op: 'imprint', itemId: item.id, affix: 0 },
    { id: 'flat_armor', kind: 'head', level: 2, value: 2 },
    false,
  );
  expect(item.tier).toBe(2);
  expect(item.affixes).toHaveLength(1);
});

test('one in five high-level Rares gets the third slot across a seeded batch', () => {
  const rng = createRng(721);
  const inv = { nextId: 1 };
  let third = 0;
  for (let i = 0; i < 5000; i++) {
    const item = generateItem(rng, inv, { tier: 3, level: 20 + (i % 11) });
    if (item.affixes.length === 3) third++;
  }
  expect(third).toBeGreaterThan(900);
  expect(third).toBeLessThan(1100);
});

test('two legacy Paradox rolls still migrate to the authored pair exactly once', () => {
  const item = generateItem(createRng(7), { nextId: 1 }, { kind: 'chest', level: 29, tier: 6 });
  const old = structuredClone(item);
  for (const affix of old.affixes) affix.value++;
  const saved = ItemSchema.parse(old);
  expect(saved.affixes).toEqual(item.affixes);
  expect(ItemSchema.parse(saved)).toEqual(saved);
});
