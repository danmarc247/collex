import { expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { type DropRoll, generateItem, ITEM_SLOTS, starterInventory } from '../../../src/sim/items';
import { focusBossReward } from '../../../src/sim/systems/bossItems';

test('Boss gear fills gaps without displacing relics', () => {
  const rng = createRng(7);
  const inv = starterInventory(rng);
  for (const kind of ITEM_SLOTS) {
    if (kind !== 'boots' && kind !== 'weapon')
      inv.items.push(generateItem(rng, inv, { kind, level: 10, tier: 2 }));
  }
  const roll = (tier: 2 | 4): DropRoll => ({
    what: 'item',
    amount: 1,
    tier,
    item: generateItem(rng, inv, { kind: 'head', tier, level: 10 }),
  });
  const drops = [roll(4), roll(2), roll(2)];
  const before = structuredClone(drops);
  const owned = structuredClone(inv);
  focusBossReward(inv, drops, 7, 0);
  expect(drops[1]?.item).toMatchObject({ kind: 'boots', level: 10, tier: 2, id: before[1]?.item?.id });
  expect(drops[0]).toEqual(before[0]);
  expect(drops[2]).toEqual(before[2]);
  expect(inv).toEqual(owned);
  if (drops[1]?.item) inv.items.push(drops[1].item);
  focusBossReward(inv, drops, 7, 0);
  expect(drops[1]?.item).toMatchObject({ kind: 'weapon', weaponClass: 'halberd' });
  if (drops[1]?.item) inv.items.push(drops[1].item);
  focusBossReward(inv, before, 7, 0);
  expect(before[1]?.item?.kind).toBe('head');
});
