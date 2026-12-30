import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { commitWorkshop, previewWorkshop, type WorkshopOrder } from '../../../src/sim/economy';
import { step } from '../../../src/sim/step';
import { actions, inv, must, placePlayer } from '../sim/helpers';
import { atTerminal, gear, richBag, send } from './helpers';

const orders = (itemId: number): WorkshopOrder[] => [
  { op: 'extract', itemId, affix: 0, replace: true },
  { op: 'imprint', itemId, affix: 0 },
  { op: 'protect', itemId, affix: 0 },
  { op: 'overclock', itemId },
  { op: 'reroll', itemId, affix: 0 },
  { op: 'take', itemId, affix: 0, choice: 0 },
  { op: 'keep', itemId, affix: 0 },
];

describe('preview', () => {
  // Scenario: Cancelling a preview
  test('looking at every order and leaving changes neither item, wallet nor the random stream', () => {
    const looked = atTerminal();
    const other = atTerminal();
    for (const sim of [looked, other]) {
      const item = gear(inv(sim), 'boots', 3);
      inv(sim).workshop = { orders: 2, stored: { id: 'retention', value: 9, kind: 'boots', level: 12 } };
      item.locked = false;
    }
    const before = structuredClone(inv(looked));
    for (const order of orders(before.items[0]?.id ?? 0)) {
      const a = previewWorkshop(inv(looked), order);
      expect(previewWorkshop(inv(looked), order)).toEqual(a);
    }
    expect(inv(looked)).toEqual(before);
    // The same step afterwards: the loot stream gives both the same number.
    for (const sim of [looked, other]) step(sim, actions());
    expect(looked.rng.loot.next()).toBe(other.rng.loot.next());
  });

  test('a preview shows exactly what the confirmation does', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 9999 }),
        fc.integer({ min: 0, max: 6 }),
        fc.nat(5),
        (seed, op, affix) => {
          const bag = richBag();
          const item = gear(bag, 'gloves', ((seed % 6) + 1) as 1, { seed, level: (seed % 30) + 1 });
          bag.workshop = { orders: 0, stored: { id: 'flat_armor', value: 30, kind: 'gloves', level: 30 } };
          const order = { ...orders(item.id)[op], affix } as WorkshopOrder;
          const p = previewWorkshop(bag, order);
          const wallet = { ...bag.currencies };
          const before = structuredClone(bag);
          const done = commitWorkshop(bag, order, p.token);
          if (p.refusal) {
            expect(done).toBeNull();
            expect(bag).toEqual(before);
            return;
          }
          for (const c of ['scrip', 'tape', 'redactions'] as const)
            expect(bag.currencies[c]).toBe(wallet[c] - p.cost[c]);
          expect(bag.items[0] ?? null).toEqual(p.after);
          expect(bag.workshop?.stored).toEqual(p.stored);
        },
      ),
      { numRuns: 400 },
    );
  });

  test('locked, missing, bagless and unaffordable orders are refused and cost nothing', () => {
    const bag = richBag({ scrip: 0, tape: 0, redactions: 0 });
    const item = gear(bag, 'boots', 3);
    for (const order of orders(4711)) expect(previewWorkshop(bag, order).refusal).toBe('item_not_found');
    for (const op of ['protect', 'overclock', 'reroll', 'extract'] as const) {
      const order = orders(item.id).find((o) => o.op === op) as WorkshopOrder;
      const p = previewWorkshop(bag, order);
      expect(p.refusal).toBe('insufficient_currencies');
      expect(commitWorkshop(bag, order, p.token)).toBeNull();
    }
    item.locked = true;
    for (const order of orders(item.id)) expect(previewWorkshop(bag, order).refusal).toBe('item_locked');
    item.locked = false;
    item.kind = 'lens';
    for (const order of orders(item.id)) expect(previewWorkshop(bag, order).refusal).toBe('not_gear');
    expect(bag.workshop).toBeUndefined();
  });

  test('two confirmations in one step pay once, and away from the terminal nothing happens', () => {
    const sim = atTerminal();
    const item = gear(inv(sim), 'boots', 3);
    const order = { op: 'overclock', itemId: item.id } as const;
    const { token } = previewWorkshop(inv(sim), order);
    const twice = { type: 'workshop', order, token } as const;
    const keys = inv(sim).currencies.redactions;
    step(sim, actions({ commands: [twice, twice] }));
    expect(sim.events.flatMap((e) => (e.type === 'vendor' ? [e.action] : []))).toEqual(['reroll', 'denied']);
    expect(inv(sim).currencies.redactions).toBe(keys - 1);

    const away = atTerminal();
    const start = away.level.stations.find((s) => s.kind === 'merchant');
    const far = gear(inv(away), 'boots', 3);
    placePlayer(away, must(start).x + 1, must(start).z);
    expect(send(away, { op: 'overclock', itemId: far.id })).toEqual(['denied']);
  });
});
