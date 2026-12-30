import { describe, expect, test } from 'vitest';
import { commitWorkshop, previewWorkshop } from '../../../src/sim/economy';
import { AFFIX_BY_ID, affixCap, craftSlotsLeft, salvageYield, scrapValue } from '../../../src/sim/items';
import { peakCap } from '../../../src/sim/items/rollTierRole';
import { inv, must } from '../sim/helpers';
import { atTerminal, confirm, gear, richBag, send } from './helpers';

describe('transfer', () => {
  // Scenario: Deterministic transfer in play
  test('extract, imprint, protect, then reroll another affix: only the donor is gone, a second confirmation is free', () => {
    const sim = atTerminal();
    const bag = inv(sim);
    const donor = gear(bag, 'boots', 2, { affixes: ['flat_move_speed'] });
    const target = gear(bag, 'boots', 3, { affixes: ['flat_armor', 'retention', 'dodge_distance'], seed: 2 });
    const bystander = gear(bag, 'head', 3, { seed: 3 });
    const untouched = structuredClone(bystander);

    const extract = { op: 'extract', itemId: donor.id, affix: 0, replace: false } as const;
    const token = previewWorkshop(bag, extract).token;
    const tape = bag.currencies.tape;
    expect(send(sim, extract, token)).toEqual(['reroll']);
    expect(bag.items.map((i) => i.id)).toEqual([target.id, bystander.id]);
    expect(bag.currencies.tape).toBe(tape - salvageYield(12, 1));
    expect(send(sim, extract, token)).toEqual(['denied']);

    const imprint = { op: 'imprint', itemId: target.id, affix: 0 } as const;
    const imprintToken = previewWorkshop(bag, imprint).token;
    expect(send(sim, imprint, imprintToken)).toEqual(['reroll']);
    expect(target.affixes[0]?.id).toBe('flat_move_speed');
    expect(bag.workshop?.stored).toBeUndefined();
    const wallet = { ...bag.currencies };
    expect(send(sim, imprint, imprintToken)).toEqual(['denied']);
    expect(bag.currencies).toEqual(wallet);

    send(sim, { op: 'protect', itemId: target.id, affix: 0 });
    expect(send(sim, { op: 'reroll', itemId: target.id, affix: 0 })).toEqual(['denied']);
    send(sim, { op: 'reroll', itemId: target.id, affix: 1 });
    send(sim, { op: 'take', itemId: target.id, affix: 1, choice: 0 });
    expect(target.affixes[0]?.id).toBe('flat_move_speed');
    expect(target.affixes[1]?.id).not.toBe('retention');
    expect(bystander).toEqual(untouched);
  });

  test('a new extraction asks before it replaces the affix in store', () => {
    const bag = richBag();
    const first = gear(bag, 'boots', 2, { affixes: ['flat_armor'] });
    const second = gear(bag, 'boots', 2, { affixes: ['flat_move_speed'], seed: 2 });
    confirm(bag, { op: 'extract', itemId: first.id, affix: 0, replace: false });
    expect(confirm(bag, { op: 'extract', itemId: second.id, affix: 0, replace: false }).refusal).toBe(
      'store_full',
    );
    expect(bag.items).toContain(second);
    confirm(bag, { op: 'extract', itemId: second.id, affix: 0, replace: true });
    expect(bag.workshop?.stored?.id).toBe('flat_move_speed');
  });

  test('a donor that is worn, locked or holds a gem is refused, and so is a Paradox affix', () => {
    const bag = richBag();
    const extract = (itemId: number, affix = 0) =>
      previewWorkshop(bag, { op: 'extract', itemId, affix, replace: false }).refusal;
    const worn = gear(bag, 'boots', 3);
    bag.items.pop();
    bag.equipped.boots = worn;
    expect(extract(worn.id)).toBe('item_worn');
    const locked = gear(bag, 'head', 3);
    locked.locked = true;
    expect(extract(locked.id)).toBe('item_locked');
    const frame = gear(bag, 'chest', 5);
    frame.sockets = { lens: gear(bag, 'chest', 1), cue: null };
    expect(extract(frame.id)).toBe('gem_inside');
    const artifact = gear(bag, 'gloves', 6);
    must(artifact.affixes[0]).paradox = true;
    expect(extract(artifact.id)).toBe('affix_fixed');
    expect(extract(artifact.id, 99)).toBe('invalid_affix');
  });

  test('a Common turns green on its first imprint and is worth no more afterwards; other gear takes one', () => {
    const bag = richBag();
    const base = gear(bag, 'boots', 1);
    const returns = [base.value, scrapValue(base)];
    for (const [i, id] of ['flat_armor', 'flat_move_speed', 'retention'].entries()) {
      const donor = gear(bag, 'boots', 2, { affixes: [id], seed: i + 2 });
      confirm(bag, { op: 'extract', itemId: donor.id, affix: 0, replace: true });
      confirm(bag, { op: 'imprint', itemId: base.id, affix: -1 });
    }
    expect(base.affixes.map((a) => a.id)).toEqual(['flat_armor']);
    expect(base.tier).toBe(2);
    expect(craftSlotsLeft(base)).toBe(0);
    expect(bag.workshop?.stored?.id).toBe('retention');
    expect([base.value, scrapValue(base)]).toEqual(returns);

    const rare = gear(bag, 'boots', 3, {
      affixes: ['flat_armor', 'dodge_distance', 'flat_move_speed'],
      seed: 9,
    });
    confirm(bag, { op: 'imprint', itemId: rare.id, affix: 0 });
    expect(rare.affixes[0]?.id).toBe('retention');
    const donor = gear(bag, 'boots', 2, { affixes: ['flat_armor'], seed: 10 });
    confirm(bag, { op: 'extract', itemId: donor.id, affix: 0, replace: true });
    expect(previewWorkshop(bag, { op: 'imprint', itemId: rare.id, affix: 1 }).refusal).toBe('no_craft_slot');
  });

  test('a peak roll stays a peak, and a value never exceeds what the level of the target allows', () => {
    const def = must(AFFIX_BY_ID.get('flat_armor'));
    const values = (['peak', 'plain'] as const).map((sort) => {
      const bag = richBag();
      const donor = gear(bag, 'boots', 2, { level: 25, affixes: ['flat_armor'] });
      must(donor.affixes[0]).value = sort === 'peak' ? peakCap(def, 25) : affixCap(def, 25);
      const base = gear(bag, 'boots', 1, { level: 5 });
      confirm(bag, { op: 'extract', itemId: donor.id, affix: 0, replace: false });
      confirm(bag, { op: 'imprint', itemId: base.id, affix: -1 });
      return base.affixes[0]?.value;
    });
    expect(values).toEqual([peakCap(def, 5), affixCap(def, 5)]);
  });

  test('an imprint needs the same slot, a legal affix, a free place and a better value', () => {
    const bag = richBag();
    const imprint = (itemId: number, affix: number) =>
      previewWorkshop(bag, { op: 'imprint', itemId, affix }).refusal;
    const boots = gear(bag, 'boots', 3, { affixes: ['flat_armor', 'retention', 'dodge_distance'] });
    expect(imprint(boots.id, 0)).toBe('store_empty');
    const stored = { id: 'flat_armor', value: 1, kind: 'boots', level: 12 } as const;
    bag.workshop = { orders: 0, stored };
    expect(imprint(boots.id, 0)).toBe('not_better');
    expect(imprint(boots.id, 1)).toBe('duplicate_affix');
    expect(imprint(boots.id, 9)).toBe('invalid_affix');
    expect(imprint(gear(bag, 'head', 3).id, 0)).toBe('wrong_kind');
    bag.workshop = { orders: 0, stored: { ...stored, id: 'pct_damage' } };
    expect(imprint(boots.id, 0)).toBe('affix_not_legal');
    const epic = gear(bag, 'boots', 4, {
      affixes: ['flat_armor', 'retention', 'dodge_distance', 'flat_move_speed'],
    });
    bag.workshop = { orders: 0, stored };
    expect(imprint(epic.id, 0)).toBe('affix_fixed');
  });

  test('protection holds one affix; moving it is paid again', () => {
    const bag = richBag();
    const boots = gear(bag, 'boots', 3, { affixes: ['flat_armor', 'retention', 'dodge_distance'] });
    const tape = bag.currencies.tape;
    confirm(bag, { op: 'protect', itemId: boots.id, affix: 0 });
    expect(confirm(bag, { op: 'protect', itemId: boots.id, affix: 0 }).refusal).toBe('affix_protected');
    confirm(bag, { op: 'protect', itemId: boots.id, affix: 1 });
    expect(boots.workshop?.shielded).toBe('retention');
    expect(bag.currencies.tape).toBe(tape - 2 * salvageYield(12, 2));
  });

  test('a token of another item, another order or an older state is refused', () => {
    const bag = richBag();
    const boots = gear(bag, 'boots', 3, { affixes: ['flat_armor', 'retention', 'dodge_distance'] });
    const order = { op: 'protect', itemId: boots.id, affix: 0 } as const;
    const { token } = previewWorkshop(bag, order);
    expect(commitWorkshop(bag, { ...order, affix: 1 }, token)).toBeNull();
    boots.calibration += 1;
    expect(commitWorkshop(bag, order, token)).toBeNull();
    expect(boots.workshop).toBeUndefined();
  });
});
