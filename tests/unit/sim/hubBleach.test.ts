/** Spec hub-bleach-and-bleached-space: the services of Outpost IV, used only through step(). */
import { afterEach, describe, expect, test } from 'vitest';
import { type Command, noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { calibrateCost, OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP } from '../../../src/sim/economy';
import { generateItem, maxEligibleTierForLevel } from '../../../src/sim/items';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { outpost4Services } from '../../../src/sim/systems/outpostIVServices';
import { Run } from '../../../src/sim/traits';
import { inv, must, placePlayer, runState } from './helpers';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

/** In an outpost (3 is Outpost IV) with plenty of everything. */
function atOutpost(depth = 3, level = 50, seed = 7): SimInternal {
  const sim = createSim({ seed, scene: 'hub', depth }) as SimInternal;
  sims.push(sim);
  sim.world.set(Run, { ...runState(sim), level });
  Object.assign(inv(sim).currencies, { scrip: 90_000, tape: 900, redactions: 90 });
  return sim;
}

/** Runs one command and returns what the outpost answered. */
function use(sim: SimInternal, command: Command) {
  const a = noActions();
  a.commands.push(command);
  step(sim, a);
  return must(sim.events.find((e) => e.type === 'outpost_service'));
}
const mint = { type: 'outpost4_craft', request: { recipeId: 'bleach_mint_redaction' } } as const;
const recipe = (sim: SimInternal, id: string) =>
  must(must(outpost4Services(sim)).recipes.find((r) => r.id === id));

function give(sim: SimInternal, tier: 1 | 2 | 3 | 4) {
  const item = generateItem(sim.rng.loot, inv(sim), { kind: 'chest', level: 20, tier });
  inv(sim).items.push(item);
  return item;
}

describe('standing at Outpost IV', () => {
  test('crafting raises the standing, and the second standing opens the frame ascension', () => {
    const sim = atOutpost();
    const item = give(sim, 4);
    const ascend = {
      type: 'outpost4_craft',
      request: { recipeId: 'bleach_frame_ascend', itemId: item.id },
    } as const;
    expect(recipe(sim, 'bleach_frame_ascend').unlocked).toBe(false);
    expect(use(sim, ascend)).toMatchObject({ action: 'denied' });
    expect(item.tier).toBe(4);

    for (let i = 0; i < 4; i++) expect(use(sim, mint)).toMatchObject({ action: 'craft' });
    expect(outpost4Services(sim)).toMatchObject({ standingTier: 2, nextStandingAt: 250 });
    expect(recipe(sim, 'bleach_frame_ascend').unlocked).toBe(true);
    expect(use(sim, ascend)).toMatchObject({ action: 'craft', recipeId: 'bleach_frame_ascend' });
    expect(item.tier).toBe(5);
  });

  test('buying gives the item, raises the standing and sells each offer once', () => {
    const sim = atOutpost();
    const before = inv(sim).items.length;
    expect(use(sim, { type: 'outpost4_buy', offerIndex: 0 })).toMatchObject({ action: 'buy' });
    expect(inv(sim).items).toHaveLength(before + 1);
    expect(must(outpost4Services(sim)).standingPoints).toBeGreaterThan(0);
    expect(use(sim, { type: 'outpost4_buy', offerIndex: 0 })).toMatchObject({ action: 'denied' });
    expect(inv(sim).items).toHaveLength(before + 1);
  });

  test('a restock costs scrip and fills the shop again', () => {
    const sim = atOutpost();
    use(sim, { type: 'outpost4_buy', offerIndex: 0 });
    const price = must(outpost4Services(sim)).restockPrice;
    const scrip = inv(sim).currencies.scrip;
    expect(use(sim, { type: 'outpost4_restock' })).toMatchObject({ action: 'restock' });
    expect(inv(sim).currencies.scrip).toBe(scrip - price);
    expect(must(outpost4Services(sim)).offers[0]?.sold).toBe(false);
  });
});

test('standard calibration at Outpost IV charges Alloy and raises standing only on success', () => {
  const sim = atOutpost();
  const item = give(sim, 3);
  item.calibration = 14;
  const bench = must(sim.level.stations.find((s) => s.kind === 'proptable'));
  placePlayer(sim, bench.x, bench.z);
  const before = { ...inv(sim).currencies };
  const expected = { ...before, tape: before.tape - calibrateCost(item) };
  for (const action of ['calibrate', 'denied']) {
    const a = noActions();
    a.commands.push({ type: 'calibrate', itemId: item.id });
    step(sim, a);
    expect(sim.events.find((e) => e.type === 'vendor')).toMatchObject({ action });
    expect(item.calibration).toBe(15);
    expect(inv(sim).currencies).toEqual(expected);
    expect(must(outpost4Services(sim)).standingPoints).toBe(OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP);
  }
});

test('nothing above the rarity of the character is sold or made', () => {
  const low = 5;
  const sim = atOutpost(3, low);
  const ceiling = maxEligibleTierForLevel(low);
  const offers = must(outpost4Services(sim)).offers;
  const tooRare = offers.findIndex((o) => o.item.tier > ceiling);
  expect(tooRare).toBeGreaterThanOrEqual(0);
  expect(offers[tooRare]?.unlocked).toBe(false);
  const scrip = inv(sim).currencies.scrip;
  expect(use(sim, { type: 'outpost4_buy', offerIndex: tooRare })).toMatchObject({ action: 'denied' });
  expect(inv(sim).currencies.scrip).toBe(scrip);
  for (let i = 0; i < 4; i++) use(sim, mint);
  expect(recipe(sim, 'bleach_frame_ascend').unlocked).toBe(false);
});

test.each([0, 1, 2])('refused in the outpost at depth %i, with nothing spent', (depth) => {
  const sim = atOutpost(depth);
  const before = { ...inv(sim).currencies };
  expect(outpost4Services(sim)).toBeNull();
  for (const command of [
    mint,
    { type: 'outpost4_restock' },
    { type: 'outpost4_buy', offerIndex: 0 },
  ] as const)
    expect(use(sim, command)).toMatchObject({ hubId: 'hub_bleach', action: 'denied' });
  expect(inv(sim).currencies).toEqual(before);
});

test('the same seed and commands give the same shop and standing', () => {
  const play = () => {
    const sim = atOutpost(3, 50, 11);
    use(sim, mint);
    use(sim, { type: 'outpost4_buy', offerIndex: 0 });
    use(sim, { type: 'outpost4_restock' });
    return structuredClone(outpost4Services(sim));
  };
  expect(play()).toEqual(play());
});
