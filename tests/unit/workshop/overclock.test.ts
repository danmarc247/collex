import { describe, expect, test } from 'vitest';
import { overclockFor, previewWorkshop } from '../../../src/sim/economy';
import {
  combatDownsides,
  describeItem,
  drawbacksOf,
  ITEM_SLOTS,
  type ItemSlot,
  OVERCLOCKS,
  type OverclockDef,
  sheet,
} from '../../../src/sim/items';
import { parseSave, toSave } from '../../../src/sim/save';
import { inv, makeSim, must } from '../sim/helpers';
import { atTerminal, confirm, gear, richBag, send } from './helpers';

const defs = Object.values(OVERCLOCKS) as OverclockDef[];

describe('overclock', () => {
  // Scenario: Overclock risk in play
  test('one key buys one benefit and its penalty, and both survive a reload', () => {
    const sim = atTerminal();
    const item = gear(inv(sim), 'chest', 3);
    const order = { op: 'overclock', itemId: item.id } as const;
    const count = item.affixes.length;
    const shown = must(previewWorkshop(inv(sim), order).after?.overclock);
    const keys = inv(sim).currencies.redactions;
    expect(send(sim, order)).toEqual(['reroll']);
    expect(item.overclock).toBe(shown);
    expect(send(sim, order)).toEqual(['denied']);
    expect(inv(sim).currencies.redactions).toBe(keys - 1);

    const again = makeSim({ save: must(parseSave(JSON.parse(JSON.stringify(toSave(sim))))) });
    const loaded = must(inv(again).items.find((i) => i.id === item.id));
    expect(loaded.overclock).toBe(shown);
    expect(loaded.affixes).toHaveLength(count - 1);
    expect(loaded.affixes).toEqual(item.affixes);
    expect(drawbacksOf(loaded)).toContain(OVERCLOCKS[shown].down.text);
    expect(describeItem(loaded).lines.join('\n')).toContain(OVERCLOCKS[shown].text);
  });

  test('every slot has at least two modifiers, each with a price', () => {
    for (const slot of ITEM_SLOTS)
      expect(defs.filter((d) => d.kinds.includes(slot)).length, slot).toBeGreaterThanOrEqual(2);
    for (const d of defs) expect(d.down.value).not.toBe(0);
  });

  test('worn, each modifier changes its stat and charges its price', () => {
    for (const [id, def] of Object.entries(OVERCLOCKS) as [keyof typeof OVERCLOCKS, OverclockDef][]) {
      const slot = def.kinds[0] as ItemSlot;
      const bag = richBag();
      const item = gear(bag, slot, 3);
      const worn = { ...bag.equipped, [slot]: item };
      const read = (stat: string): number =>
        (({ ...sheet(worn), ...combatDownsides(worn) }) as Record<string, number>)[stat] ?? 0;
      const plain = [read(def.stat), read(def.down.stat)] as const;
      item.overclock = id;
      expect(read(def.stat) - plain[0], `${id} benefit`).toBeCloseTo(def.value);
      expect(read(def.down.stat) - plain[1], `${id} price`).toBeCloseTo(def.down.value);
    }
  });

  test('the modifier belongs to the item: looking again, other orders or another purse do not change it', () => {
    const bag = richBag();
    const item = gear(bag, 'gloves', 3);
    const id = overclockFor(item);
    confirm(bag, { op: 'protect', itemId: item.id, affix: 0 });
    confirm(bag, { op: 'reroll', itemId: item.id, affix: 1 });
    bag.currencies.scrip = 1;
    expect(overclockFor(item)).toBe(id);
  });
});
