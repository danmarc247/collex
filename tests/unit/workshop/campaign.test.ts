/**
 * One character plays all 15 Zones and spends whatever it finds at the bench: the drops are the real ones
 * of the real floors. Set BENCH_REPORT to a file name for the numbers.
 */
import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import {
  commitWorkshop,
  previewWorkshop,
  rerollOffers,
  scrapValue,
  type WorkshopOrder,
} from '../../../src/sim/economy';
import { changeableAffixes, craftSlotsLeft, type InventoryState, type Item } from '../../../src/sim/items';
import { CAMPAIGN_ZONES } from '../../../src/sim/systems/campaignXp';
import { authorizeSector3Outpost3 } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { Drop } from '../../../src/sim/world/traits';
import { clearZone, levelOf } from '../fixtures/campaignRun';
import { must } from '../sim/helpers';
import { richBag } from './helpers';
import { holdings, wealth } from './wealth';

type Found = { items: Item[]; scrip: number; tape: number; redactions: number; level: number };

function findings(): Found[] {
  const sim = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  try {
    authorizeSector3Outpost3(sim);
    return CAMPAIGN_ZONES.map(({ id }) => {
      const found: Found = { items: [], scrip: 0, tape: 0, redactions: 0, level: 0 };
      clearZone(sim, id, () => {
        for (const e of [...sim.world.query(Drop)]) {
          const d = must(e.get(Drop));
          if (d.item) found.items.push(structuredClone(d.item));
          else if (d.what === 'scrip') found.scrip += d.amount;
          else if (d.what === 'tape') found.tape += d.amount;
          else if (d.what === 'redaction') found.redactions += d.amount;
          e.destroy();
        }
      });
      found.level = levelOf(sim);
      return found;
    });
  } finally {
    destroySim(sim);
  }
}

const isGear = (item: Item) => item.kind !== 'lens' && item.kind !== 'cue' && item.kind !== 'prop';

/** Uses every order as long as the purse allows. Returns how often each one was carried out. */
function useBench(bag: InventoryState, count: Record<string, number>, spent: number[]): void {
  const run = (order: WorkshopOrder): boolean => {
    const { token, cost } = previewWorkshop(bag, order);
    const [before, rich] = [holdings(bag), wealth(bag)];
    if (!commitWorkshop(bag, order, token)) return false;
    count[order.op] = (count[order.op] ?? 0) + 1;
    for (const [i, c] of [cost.scrip, cost.tape, cost.redactions].entries()) spent[i] = (spent[i] ?? 0) + c;
    const after = holdings(bag);
    for (const i of [0, 1, 2] as const) expect(after[i], order.op).toBeLessThanOrEqual(before[i]);
    expect(wealth(bag), order.op).toBeLessThanOrEqual(rich);
    return true;
  };
  const gear = bag.items.filter(isGear).sort((a, b) => b.tier - a.tier);
  for (const item of gear) run({ op: 'overclock', itemId: item.id });
  for (const donor of gear.filter((i) => i.tier === 2)) {
    if (!run({ op: 'extract', itemId: donor.id, affix: 0, replace: true })) continue;
    for (const item of bag.items.filter((i) => i.kind === donor.kind && craftSlotsLeft(i) > 0))
      if ([-1, 0, 1, 2, 3].some((affix) => run({ op: 'imprint', itemId: item.id, affix }))) break;
  }
  for (const item of gear) {
    const [shield, target] = changeableAffixes(item);
    if (shield === undefined || target === undefined) continue;
    run({ op: 'protect', itemId: item.id, affix: shield });
    for (let i = 0; i < 6 && run({ op: 'reroll', itemId: item.id, affix: target }); i++)
      run({ op: 'keep', itemId: item.id, affix: target });
    if (rerollOffers(item, target).length > 1) run({ op: 'take', itemId: item.id, affix: target, choice: 0 });
  }
}

function sellAll(bag: InventoryState): void {
  for (const item of bag.items.splice(0)) {
    if (item.id % 2 === 0) bag.currencies.scrip += item.value;
    else bag.currencies.tape += scrapValue(item);
  }
}

// Scenario: Full use over a campaign
test('full use of the bench over a campaign costs money at every step and never makes any', () => {
  const zones = findings();
  const plain = richBag({ scrip: 0, tape: 0, redactions: 0 });
  const busy = richBag({ scrip: 0, tape: 0, redactions: 0 });
  const count: Record<string, number> = {};
  const spent = [0, 0, 0];
  const rows = zones.map((found, i) => {
    for (const bag of [plain, busy]) {
      bag.items.push(...structuredClone(found.items));
      bag.currencies.scrip += found.scrip;
      bag.currencies.tape += found.tape;
      bag.currencies.redactions += found.redactions;
    }
    useBench(busy, count, spent);
    sellAll(plain);
    sellAll(busy);
    return {
      zone: i + 1,
      level: found.level,
      drops: found.items.length,
      plain: { ...plain.currencies },
      busy: { ...busy.currencies },
    };
  });
  for (const op of ['extract', 'imprint', 'protect', 'overclock', 'reroll', 'keep', 'take'])
    expect(count[op] ?? 0, op).toBeGreaterThan(0);
  for (const { plain: a, busy: b, zone } of rows)
    for (const c of ['scrip', 'tape', 'redactions'] as const)
      expect(b[c], `${c} after Zone ${zone}`).toBeLessThanOrEqual(a[c]);
  if (process.env.BENCH_REPORT)
    writeFileSync(process.env.BENCH_REPORT, JSON.stringify({ count, spent, rows }, null, 1));
}, 120_000);
