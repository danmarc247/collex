import { describe, expect, it } from 'vitest';
import { createRng } from '../../../src/sim/core';
import {
  AFFIXES,
  affixCap,
  affixPool,
  describeItem,
  generateItem,
  type Item,
  sheet,
} from '../../../src/sim/items';
import { ItemSchema } from '../../../src/sim/items/itemSchema';
import { RESIST_AFFIX_CHANCE, RESIST_AFFIXES } from '../../../src/sim/items/resistAffixes.data';
import { withResistance } from '../../../src/sim/items/resistRoll';
import { ITEM_SLOTS, type ItemSlot, type Tier } from '../../../src/sim/items/types';
import { AILMENT_DEFS, applyAilmentBuildup, summarizeAilments } from '../../../src/sim/systems/ailments';
import { refreshStats } from '../../../src/sim/systems/flow/playerStats';
import { inv, refSim } from './helpers';

const isResist = (id: string) => id.startsWith('resist_');

function drops(seed: number, count: number, tier?: Tier): Item[] {
  const rng = createRng(seed);
  const ids = { nextId: 1 };
  return Array.from({ length: count }, (_, i) =>
    generateItem(rng, ids, { level: 1 + (i % 30), ...(tier ? { tier } : {}) }),
  );
}

function resistItem(affixId: string): Item {
  const found = drops(7, 3000, 2).find((it) => it.affixes.some((a) => a.id === affixId));
  if (!found) throw new Error(`no ${affixId} rolled`);
  return found;
}

describe('ailment resistances on gear', () => {
  it('about one in five pieces of tier 2 to 5 armour carries exactly one resistance', () => {
    for (const tier of [2, 3, 4, 5] as const) {
      const armour = drops(20 + tier, 3000, tier).filter((it) => it.kind !== 'weapon');
      const counts = armour.map((it) => it.affixes.filter((a) => isResist(a.id)).length);
      expect(Math.max(...counts)).toBe(1);
      // Rarer above tier 2: some pieces hold no flat or plain affix that could give way.
      const share = counts.filter((n) => n === 1).length / armour.length;
      expect(share).toBeGreaterThan(0.05);
      expect(share).toBeLessThan(RESIST_AFFIX_CHANCE + 0.04);
    }
  });

  it('weapons and tier 1 gear never carry one', () => {
    const none = [
      ...drops(3, 1500, 6),
      ...drops(3, 1500, 1),
      ...drops(4, 3000).filter((it) => it.kind === 'weapon'),
    ];
    expect(none.some((it) => it.affixes.some((a) => isResist(a.id)))).toBe(false);
  });

  it('each roll fits its slot and stays inside its range', () => {
    for (const it of drops(5, 4000, 4)) {
      for (const a of it.affixes.filter((x) => isResist(x.id))) {
        const def = RESIST_AFFIXES.find((d) => d.id === a.id);
        expect(def?.kinds).toContain(it.kind);
        expect(def?.stat).toBe(a.stat);
        expect(a.value).toBeGreaterThanOrEqual(def?.min ?? Infinity);
        expect(a.value).toBeLessThanOrEqual(def ? affixCap(def, it.level) : 0);
      }
    }
  });

  it('is the same for the same item and leaves its other affixes alone', () => {
    const affixes = [
      { id: 'cooldown_refund', stat: 'cooldownPct' as const, value: 7, paradox: false },
      { id: 'retention', stat: 'retention' as const, value: 12, paradox: false },
      { id: 'armor_in_paint', stat: 'armor' as const, value: 5, paradox: false },
    ];
    const roll = (id: number) =>
      withResistance({ id, base: 'x', kind: 'chest', tier: 4, level: 10, affixes }, (_rng, d) => ({
        id: d.id,
        stat: d.stat,
        value: 9,
        paradox: false,
      }));
    const ids = Array.from({ length: 60 }, (_, i) => i + 1);
    const hits = ids.map(roll).filter((r) => r.some((a) => isResist(a.id)));
    expect(hits.length).toBeGreaterThan(0);
    for (const r of hits) {
      expect([r[0], r[2]]).toEqual([affixes[0], affixes[2]]);
      expect(isResist(r[1]?.id ?? '')).toBe(true);
    }
    expect(ids.map(roll)).toEqual(ids.map(roll));
  });

  it('the pool for ordinary rolls, rerolls and crafting does not hold them', () => {
    expect(AFFIXES.filter((d) => isResist(d.id))).toHaveLength(3);
    for (const kind of ITEM_SLOTS as readonly ItemSlot[]) {
      expect(affixPool(kind, null, 6).some((d) => isResist(d.id))).toBe(false);
    }
  });

  it.each([
    ['resist_burn', 'burn', 'Burn Resistance'],
    ['resist_poison', 'poison', 'Poison Resistance'],
    ['resist_shock', 'shock', 'Shock Resistance'],
  ] as const)('%s on worn gear slows that build-up and is named in the item text', (id, ailment, label) => {
    const item = resistItem(id);
    const affix = item.affixes.find((a) => a.id === id);
    const value = affix?.value ?? 0;
    expect(describeItem(item).lines).toContain(`+${value}% ${label}`);

    const sim = refSim(7);
    const { equipped } = inv(sim);
    for (const slot of ITEM_SLOTS) equipped[slot] = null;
    equipped[item.kind as ItemSlot] = item;
    refreshStats(sim);
    expect(sheet(equipped)[affix?.stat ?? 'armor']).toBe(value);
    applyAilmentBuildup(sim, ailment, 50);
    expect(summarizeAilments(sim)[ailment].buildup).toBeCloseTo(50 * (1 - value / 100), 3);
    expect(AILMENT_DEFS[ailment].threshold).toBe(100);
  });

  it('a saved item loads unchanged, with a resistance or from before they existed', () => {
    const fresh = resistItem('resist_burn');
    const old = drops(1, 1, 1)[0];
    for (const it of [fresh, old]) {
      expect(ItemSchema.parse(JSON.parse(JSON.stringify(it)))).toEqual(it);
    }
  });
});
