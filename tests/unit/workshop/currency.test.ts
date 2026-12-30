import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import {
  applyEconomyCommand,
  createOutpostServicesState,
  type EconomyCtx,
  executeOutpostRecipe,
  OUTPOST_RECIPE_CATALOG,
  type OutpostCraftRequest,
  previewWorkshop,
  rerollOffers,
  type WorkshopOrder,
} from '../../../src/sim/economy';
import { SCRIP_PER_ALLOY } from '../../../src/sim/economy/workshop/prices';
import { ITEM_SLOTS, type Item, type Tier } from '../../../src/sim/items';
import type { StationKind } from '../../../src/sim/level/schema';
import { gear, richBag } from './helpers';
import { holdings, wealth } from './wealth';

const OPS = ['extract', 'imprint', 'protect', 'overclock', 'reroll', 'take', 'keep'] as const;
const RECIPES = [
  'foundry_smelt_gear',
  'foundry_scrip_to_tape',
  'foundry_smelt_reforge',
  'bleach_mint_redaction',
  'bleach_declassify_redaction',
  'bleach_affix_scrub',
  'bleach_frame_ascend',
  'collapse_paradox_imbue',
  'collapse_paradox_reforge',
] as const;

type Move =
  | { do: 'workshop'; op: (typeof OPS)[number]; pick: number; affix: number; choice: number }
  | { do: 'sell' | 'scrap' | 'calibrate' | 'buyback'; pick: number }
  | { do: 'craft'; recipe: (typeof RECIPES)[number]; pick: number; affix: number };

const nat = fc.nat(60);
const affix = fc.integer({ min: -1, max: 5 });
const choice = fc.nat(2);
const move: fc.Arbitrary<Move> = fc.oneof(
  {
    weight: 6,
    arbitrary: fc.record({
      do: fc.constant('workshop' as const),
      op: fc.constantFrom(...OPS),
      pick: nat,
      affix,
      choice,
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      do: fc.constantFrom('sell' as const, 'scrap' as const, 'calibrate' as const, 'buyback' as const),
      pick: nat,
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      do: fc.constant('craft' as const),
      recipe: fc.constantFrom(...RECIPES),
      pick: nat,
      affix,
    }),
  },
);

function shop(seed: number, purse: number) {
  const bag = richBag({ scrip: purse, tape: Math.floor(purse / 10), redactions: purse % 12 });
  // Few slots, so that donors and targets fit each other.
  for (let i = 0; i < 12; i++) {
    const tier = (1 + ((seed + i * 5) % 6)) as Tier;
    gear(bag, ITEM_SLOTS[(seed + (i % 3)) % 6] ?? 'boots', tier, {
      level: 1 + ((seed + i * 7) % 30),
      seed: seed + i,
    });
  }
  const ctx: EconomyCtx = {
    inv: bag,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    rng: createRng(seed),
    near: '',
    events: [],
    level: 20,
    characterLevel: 30,
    friction: 80,
  };
  const outposts = createOutpostServicesState(seed, 5);
  for (const hub of Object.values(outposts.hubs)) hub.standingTier = 4;
  const at = (near: StationKind) => {
    ctx.near = near;
    return ctx;
  };
  return { bag, ctx, outposts, at };
}

/** Every affix that has something to take. */
const waiting = (items: readonly Item[]) =>
  items.flatMap((item) =>
    item.affixes.flatMap((_, affix) =>
      rerollOffers(item, affix).length > 0 ? [{ itemId: item.id, affix }] : [],
    ),
  );

function play(s: ReturnType<typeof shop>, m: Move): boolean {
  const list: readonly Item[] = [...s.bag.items, ...Object.values(s.bag.equipped).filter((i) => i !== null)];
  const itemId = list[m.pick % Math.max(1, list.length)]?.id ?? 0;
  switch (m.do) {
    case 'workshop': {
      const answer =
        m.op === 'take' || m.op === 'keep'
          ? waiting(list)[m.pick % Math.max(1, waiting(list).length)]
          : undefined;
      const target = answer ?? { itemId, affix: m.affix };
      const order = { op: m.op, ...target, choice: m.choice, replace: true } as WorkshopOrder;
      const { token } = previewWorkshop(s.bag, order);
      return applyEconomyCommand({ type: 'workshop', order, token }, s.at('dubbing'));
    }
    case 'buyback': {
      const back = s.ctx.stock.buyback ?? [];
      const id = back[m.pick % Math.max(1, back.length)]?.item.id ?? 0;
      return applyEconomyCommand({ type: 'buyback', itemId: id }, s.at('merchant'));
    }
    case 'sell':
      return applyEconomyCommand({ type: 'sell', itemId }, s.at('merchant'));
    case 'scrap':
    case 'calibrate':
      return applyEconomyCommand({ type: m.do, itemId }, s.at('proptable'));
    case 'craft': {
      const req = { recipeId: m.recipe, itemId, affixIndex: m.affix, friction: 80 } as OutpostCraftRequest;
      return executeOutpostRecipe(s.outposts, s.bag, OUTPOST_RECIPE_CATALOG[m.recipe].hubId, req, 20).ok;
    }
  }
}

describe('no order creates currency', () => {
  // Scenario: Chains of orders and exchanges
  test('no chain of benches, shops and exchanges raises what a character could cash in', () => {
    const done = new Map<string, number>();
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5000 }),
        fc.integer({ min: 0, max: 20_000 }),
        fc.array(move, { minLength: 20, maxLength: 120 }),
        (seed, purse, moves) => {
          const s = shop(seed, purse);
          for (const m of moves) {
            const before = wealth(s.bag, s.ctx.stock.buyback);
            const held = holdings(s.bag);
            const name = m.do === 'workshop' ? m.op : m.do === 'craft' ? m.recipe : m.do;
            if (!play(s, m)) {
              expect(holdings(s.bag), `${name} refused`).toEqual(held);
              continue;
            }
            done.set(name, (done.get(name) ?? 0) + 1);
            expect(wealth(s.bag, s.ctx.stock.buyback), name).toBeLessThanOrEqual(before);
            if (m.do !== 'workshop') continue;
            const now = holdings(s.bag);
            for (const c of [0, 1, 2] as const) expect(now[c], `${name} ${c}`).toBeLessThanOrEqual(held[c]);
          }
        },
      ),
      { numRuns: 300 },
    );
    // Every order and every recipe really ran. The moves are random: the rarest order runs 6 to 21 times.
    for (const name of [...OPS, ...RECIPES, 'sell', 'scrap', 'calibrate', 'buyback'])
      expect(done.get(name) ?? 0, name).toBeGreaterThan(0);
  });

  test('an imprint is priced at the rate of the Foundry press', () => {
    const press = OUTPOST_RECIPE_CATALOG.foundry_scrip_to_tape;
    const bag = richBag({ scrip: 60, tape: 0, redactions: 0 });
    const outposts = createOutpostServicesState(1, 5);
    executeOutpostRecipe(outposts, bag, press.hubId, { recipeId: press.id } as OutpostCraftRequest, 20);
    expect(press.baseCost.scrip / bag.currencies.tape).toBe(SCRIP_PER_ALLOY);
  });
});
