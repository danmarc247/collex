import { describe, expect, test } from 'vitest';
import { previewWorkshop } from '../../../src/sim/economy';
import { parseSave, toSave } from '../../../src/sim/save';
import oldSave from '../fixtures/saves/before-tier-roles.json';
import { inv, makeSim, must } from '../sim/helpers';
import { atTerminal, gear, send } from './helpers';

type Json = Record<string, unknown>;
const written = (sim: ReturnType<typeof makeSim>) => JSON.parse(JSON.stringify(toSave(sim)));
const load = (raw: unknown) => inv(makeSim({ seed: 99, save: must(parseSave(raw)) }));

/** A bench in use: an affix in store, a protected one, an open roll, an overclock. */
function used() {
  const sim = atTerminal();
  const bag = inv(sim);
  const donor = gear(bag, 'boots', 2);
  const item = gear(bag, 'gloves', 3, { seed: 2 });
  send(sim, { op: 'extract', itemId: donor.id, affix: 0, replace: false });
  send(sim, { op: 'protect', itemId: item.id, affix: 0 });
  send(sim, { op: 'reroll', itemId: item.id, affix: 1 });
  send(sim, { op: 'overclock', itemId: item.id });
  return { sim, bag, item };
}

describe('workshop saves', () => {
  test('store, protection, progress and overclock come back as they were', () => {
    const { sim, bag, item } = used();
    const loaded = load(written(sim));
    expect(loaded.workshop).toEqual(bag.workshop);
    expect(loaded.items.find((i) => i.id === item.id)).toMatchObject({
      workshop: item.workshop,
      overclock: item.overclock,
      affixes: item.affixes,
    });
    expect(loaded.currencies).toEqual(bag.currencies);
  });

  test('a save before and one after the order are each complete: paid and done, or neither', () => {
    const sim = atTerminal();
    const donor = gear(inv(sim), 'boots', 2);
    const order = { op: 'extract', itemId: donor.id, affix: 0, replace: false } as const;
    const { token, cost } = previewWorkshop(inv(sim), order);
    const before = written(sim);
    send(sim, order, token);
    const [then, now] = [load(before), load(written(sim))];
    expect(then.items.some((i) => i.id === donor.id)).toBe(true);
    expect(then.workshop).toBeUndefined();
    expect(now.items.some((i) => i.id === donor.id)).toBe(false);
    expect(now.workshop?.stored?.id).toBe(donor.affixes[0]?.id);
    expect(then.currencies.tape - now.currencies.tape).toBe(cost.tape);
    // The token of the unfinished visit still fits exactly that state, and only once.
    expect(previewWorkshop(then, order).token).toBe(token);
    expect(previewWorkshop(now, order).refusal).toBe('item_not_found');
  });

  test('a save from before the workshop loads without any of its fields', () => {
    const loaded = load(oldSave);
    expect(loaded.items.length).toBeGreaterThan(0);
    expect(loaded.workshop).toBeUndefined();
    for (const item of loaded.items) expect([item.workshop, item.overclock]).toEqual([undefined, undefined]);
  });

  test('a damaged field falls back alone and never costs the item', () => {
    const { sim, item } = used();
    const raw = written(sim);
    const saved = raw.inventory.items.find((i: Json) => i.id === item.id);
    saved.overclock = 'free_lunch';
    saved.workshop = { imprints: 1, shielded: 7, rolls: -3, rerolls: [{ affix: 'x' }] };
    raw.inventory.workshop = { orders: 'many', stored: { id: 'no_such_affix', value: 1e9 } };
    const loaded = load(raw);
    const back = must(loaded.items.find((i) => i.id === item.id));
    expect(back.overclock).toBeUndefined();
    expect(JSON.parse(JSON.stringify(back.workshop))).toEqual({ imprints: 1 });
    expect(loaded.workshop?.orders).toBe(0);
    expect(loaded.workshop?.stored).toBeUndefined();
  });
});
