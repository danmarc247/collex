import { describe, expect, test } from 'vitest';
import { previewWorkshop, rerollCost, rerollOffers } from '../../../src/sim/economy';
import { type InventoryState, type Item, legalAffixes, rerollProgress } from '../../../src/sim/items';
import { parseSave, toSave } from '../../../src/sim/save';
import { inv, makeSim, must } from '../sim/helpers';
import { atTerminal, confirm, gear, richBag, send } from './helpers';

const roll = (bag: InventoryState, item: Item, affix = 0) =>
  confirm(bag, { op: 'reroll', itemId: item.id, affix });
const keep = (bag: InventoryState, item: Item, affix = 0) =>
  confirm(bag, { op: 'keep', itemId: item.id, affix });
function rejectFive(bag: InventoryState, item: Item, affix = 0) {
  for (let i = 0; i < 5; i++) {
    roll(bag, item, affix);
    keep(bag, item, affix);
  }
}

describe('assisted reroll', () => {
  // Scenario: Reroll guarantee in play
  test('after the fifth rejection a reload shows the same three choices, free, and no sixth roll', () => {
    const sim = atTerminal();
    const item = gear(inv(sim), 'gloves', 3);
    const scrip = inv(sim).currencies.scrip;
    for (let i = 0; i < 5; i++) {
      expect(send(sim, { op: 'reroll', itemId: item.id, affix: 0 })).toEqual(['reroll']);
      expect(send(sim, { op: 'keep', itemId: item.id, affix: 0 })).toEqual(['reroll']);
    }
    const paid = 5 * rerollCost(item);
    expect(inv(sim).currencies.scrip).toBe(scrip - paid);
    const offers = rerollOffers(item, 0);
    expect(new Set(offers.map((a) => a.id)).size).toBe(3);
    for (const offer of offers) expect(item.affixes.map((a) => a.id)).not.toContain(offer.id);

    // Another page seed on purpose: it is the player's to choose.
    const save = must(parseSave(JSON.parse(JSON.stringify(toSave(sim)))));
    const again = makeSim({ seed: 4242, save });
    const loaded = must(inv(again).items.find((i) => i.id === item.id));
    expect(rerollOffers(loaded, 0)).toEqual(offers);
    expect(previewWorkshop(inv(again), { op: 'reroll', itemId: item.id, affix: 0 }).refusal).toBe(
      'answer_first',
    );
    const take = { op: 'take', itemId: item.id, affix: 0, choice: 2 } as const;
    expect(confirm(inv(again), take).cost).toEqual({ scrip: 0, tape: 0, redactions: 0 });
    expect(loaded.affixes[0]).toEqual(offers[2]);
    expect(inv(again).currencies.scrip).toBe(scrip - paid);
  });

  test('a paid roll stays open over a reload and cannot be paid away', () => {
    const bag = richBag();
    const item = gear(bag, 'gloves', 3);
    const before = structuredClone(item.affixes);
    roll(bag, item);
    const open = rerollOffers(item, 0);
    expect(open).toHaveLength(1);
    expect(item.affixes).toEqual(before);
    expect(rerollOffers(JSON.parse(JSON.stringify(item)), 0)).toEqual(open);
    expect(roll(bag, item).refusal).toBe('answer_first');
    confirm(bag, { op: 'take', itemId: item.id, affix: 0, choice: 0 });
    expect(item.affixes[0]).toEqual(open[0]);
    expect(item.workshop?.rerolls).toBeUndefined();
  });

  test('taking a roll starts the count again, and later rolls are new ones', () => {
    const bag = richBag();
    const item = gear(bag, 'gloves', 3);
    for (let i = 0; i < 3; i++) {
      roll(bag, item);
      keep(bag, item);
    }
    expect(rerollProgress(item, 0)?.rejected).toBe(3);
    roll(bag, item);
    confirm(bag, { op: 'take', itemId: item.id, affix: 0, choice: 0 });
    expect(rerollProgress(item, 0)).toBeUndefined();
    roll(bag, item);
    expect(rerollProgress(item, 0)).toEqual({ affix: item.affixes[0]?.id, rejected: 0, roll: 5, open: true });
  });

  test('each affix counts for itself, and a change elsewhere only removes a choice', () => {
    const bag = richBag();
    const item = gear(bag, 'gloves', 3);
    rejectFive(bag, item, 0);
    const offers = rerollOffers(item, 0);
    expect(rerollProgress(item, 1)).toBeUndefined();
    const second = must(offers[1]);
    item.affixes[1] = structuredClone(second);
    const left = rerollOffers(item, 0);
    expect(left).toContainEqual(offers[0]);
    expect(left).toContainEqual(offers[2]);
    expect(left).not.toContainEqual(second);
  });

  test('a pool smaller than three is offered whole, and an empty one is refused before paying', () => {
    const bag = richBag();
    const item = gear(bag, 'weapon', 2);
    const pool = legalAffixes(item).map((d) => d.id);
    const fill = (left: number) => {
      const template = must(item.affixes[0]);
      item.affixes = pool.slice(0, pool.length - left).map((id) => ({ ...template, id }));
    };
    fill(2);
    rejectFive(bag, item);
    expect(
      rerollOffers(item, 0)
        .map((a) => a.id)
        .sort(),
    ).toEqual(pool.slice(-2).sort());
    fill(0);
    const scrip = bag.currencies.scrip;
    expect(roll(bag, item, 1).refusal).toBe('no_alternative');
    expect(bag.currencies.scrip).toBe(scrip);
  });

  test('looking at the price of a roll never counts as one', () => {
    const bag = richBag();
    const item = gear(bag, 'gloves', 3);
    for (let i = 0; i < 9; i++) previewWorkshop(bag, { op: 'reroll', itemId: item.id, affix: 0 });
    expect(item.workshop).toBeUndefined();
    expect(keep(bag, item).refusal).toBe('nothing_open');
  });
});
