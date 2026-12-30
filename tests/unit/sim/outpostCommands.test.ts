/** Spec outpost-trade-and-bench-access: the services of Outposts II to V, used only through step(). */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  calibrateCost,
  type CatalogHubId as EconomyCatalogHubId,
  isCatalogHub,
  OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP,
  OUTPOST_RECIPE_CATALOG,
  OUTPOST_SERVICE_CATALOG,
  OUTPOST_SERVICE_HUB_IDS,
  type OutpostServiceHubId,
  scrapValue,
} from '../../../src/sim/economy';
import { makeGem } from '../../../src/sim/items';
import {
  calculateSocketExtractCost,
  calculateSocketInsertCost,
} from '../../../src/sim/items/craftingParadox';
import { step } from '../../../src/sim/step';
import { restockLevel } from '../../../src/sim/systems/flowState';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  type CatalogHubId,
  creditOutpostCalibration,
  outpostServices,
} from '../../../src/sim/systems/outpostCommands';
import type { Command } from '../../../src/sim/world/actions';
import { Run, VendorStock } from '../../../src/sim/world/traits';
import { actions, inv, must, placePlayer, runState } from './helpers';
import { atOutpost, give, HUB_DEPTH, holdings, raiseStanding, use } from './outpostPlay';

type Hub = OutpostServiceHubId;
const HUBS = Object.keys(HUB_DEPTH) as Hub[];
const craft = (hubId: Hub, request: object) => ({ type: 'outpost_craft', hubId, request }) as Command;

function giveGem(sim: SimInternal) {
  const gem = makeGem(sim.rng.loot, inv(sim), 'lens', 20, 3);
  inv(sim).items.push(gem);
  return gem;
}

/** Runs the command, expects the refusal and that nothing was spent, changed or credited. */
function refused(sim: SimInternal, command: Command, reason: string) {
  const before = holdings(sim);
  expect(use(sim, command), JSON.stringify(command)).toMatchObject({ action: 'denied', reason });
  expect(holdings(sim)).toEqual(before);
}

test('Gallery optics: tune, insert and extract give the lens back once, and only successes cost', () => {
  const hub = 'hub_gallery';
  const sim = atOutpost(HUB_DEPTH[hub]);
  raiseStanding(sim, hub, 3);
  const frame = give(sim, 5);
  const gem = giveGem(sim);
  const purse = () => ({ ...inv(sim).currencies });
  const less = (a: ReturnType<typeof purse>, c: ReturnType<typeof purse>) => ({
    scrip: a.scrip - c.scrip,
    tape: a.tape - c.tape,
    redactions: a.redactions - c.redactions,
  });
  const copies = () => [...inv(sim).items, frame.sockets?.lens].filter((i) => i?.id === gem.id).length;
  const insert = craft(hub, { recipeId: 'gallery_socket_assemble', frameId: frame.id, gemId: gem.id });
  const extract = craft(hub, { recipeId: 'gallery_socket_extract', frameId: frame.id, slotKind: 'lens' });

  refused(sim, extract, 'socket_failed');

  let before = purse();
  expect(use(sim, craft(hub, { recipeId: 'gallery_optics_tune', gemId: gem.id }))).toMatchObject({
    action: 'craft',
  });
  expect(gem.tier).toBe(4);
  expect(purse()).toEqual(less(before, OUTPOST_RECIPE_CATALOG.gallery_optics_tune.baseCost));

  before = purse();
  const insertCost = calculateSocketInsertCost(frame, gem);
  expect(use(sim, insert)).toMatchObject({ action: 'craft' });
  expect(frame.sockets?.lens?.id).toBe(gem.id);
  expect(inv(sim).items).not.toContain(gem);
  expect(copies()).toBe(1);
  expect(purse()).toEqual(less(before, insertCost));
  refused(sim, insert, 'item_not_found');

  before = purse();
  const extractCost = calculateSocketExtractCost(frame, gem);
  expect(use(sim, extract)).toMatchObject({ action: 'craft' });
  expect(frame.sockets?.lens).toBeNull();
  expect(copies()).toBe(1);
  expect(purse()).toEqual(less(before, extractCost));
  refused(sim, extract, 'socket_failed');
  expect(copies()).toBe(1);
});

describe('Shared command coverage', () => {
  /** One request per recipe that works with these items and enough money, standing and Friction. */
  function requests(sim: SimInternal, hub: Hub): object[] {
    const id = (tier: 1 | 3 | 4 | 5 | 6) => give(sim, tier).id;
    switch (hub) {
      case 'hub_foundry':
        return [
          { recipeId: 'foundry_scrip_to_tape' },
          { recipeId: 'foundry_smelt_gear', itemId: id(1) },
          { recipeId: 'foundry_smelt_reforge', itemId: id(1) },
        ];
      case 'hub_gallery': {
        const frame = give(sim, 5);
        const seated = giveGem(sim);
        inv(sim).items.pop();
        if (frame.sockets) frame.sockets.cue = { ...seated, kind: 'cue' };
        return [
          { recipeId: 'gallery_synthesize_lens' },
          { recipeId: 'gallery_synthesize_cue' },
          { recipeId: 'gallery_optics_tune', gemId: giveGem(sim).id },
          { recipeId: 'gallery_socket_assemble', frameId: frame.id, gemId: giveGem(sim).id },
          { recipeId: 'gallery_socket_extract', frameId: frame.id, slotKind: 'cue' },
        ];
      }
      case 'hub_bleach':
        return [
          { recipeId: 'bleach_mint_redaction' },
          { recipeId: 'bleach_declassify_redaction' },
          { recipeId: 'bleach_affix_scrub', itemId: id(3), affixIndex: 0 },
          { recipeId: 'bleach_frame_ascend', itemId: id(4) },
        ];
      case 'hub_collapse':
        return [
          { recipeId: 'collapse_paradox_imbue', itemId: id(5) },
          { recipeId: 'collapse_paradox_forge' },
          { recipeId: 'collapse_paradox_reforge', itemId: id(6) },
        ];
    }
  }

  function ready(hub: Hub) {
    const sim = atOutpost(HUB_DEPTH[hub]);
    raiseStanding(sim, hub, 3);
    sim.world.set(Run, { ...runState(sim), friction: 40 });
    return { sim, orders: requests(sim, hub).map((r) => craft(hub, r)) };
  }

  test.each(HUBS)('%s: every recipe and the restock work and answer with their outpost', (hub) => {
    const { sim, orders } = ready(hub);
    expect(orders).toHaveLength(Object.values(OUTPOST_RECIPE_CATALOG).filter((r) => r.hubId === hub).length);
    for (const order of orders)
      expect(use(sim, order), JSON.stringify(order)).toMatchObject({ action: 'craft', hubId: hub });
    expect(use(sim, { type: 'outpost_restock', hubId: hub })).toMatchObject({
      action: 'restock',
      hubId: hub,
    });
  });

  test.each(HUBS)('%s: without money everything that has a price is refused unchanged', (hub) => {
    const { sim, orders } = ready(hub);
    Object.assign(inv(sim).currencies, { scrip: 0, tape: 0, redactions: 0 });
    for (const order of orders)
      if (order.type === 'outpost_craft' && order.request.recipeId !== 'foundry_smelt_gear')
        refused(sim, order, 'insufficient_currencies');
    refused(sim, { type: 'outpost_restock', hubId: hub }, 'insufficient_currencies');
    if (hub !== 'hub_foundry')
      refused(sim, { type: 'outpost_buy', hubId: hub, offerIndex: 0 }, 'insufficient_currency');
  });

  test.each(HUBS)('%s: requests that make no sense are refused unchanged', (hub) => {
    const { sim } = ready(hub);
    const elsewhere = HUBS.find((h) => h !== hub) as Hub;
    const other = Object.values(OUTPOST_RECIPE_CATALOG).find((r) => r.hubId === elsewhere);
    refused(sim, craft(hub, { recipeId: 'no_such_recipe' }), 'invalid_request');
    refused(sim, craft(hub, { recipeId: 'toString' }), 'invalid_request');
    refused(sim, craft(hub, { recipeId: other?.id }), 'wrong_outpost');
    refused(sim, { type: 'outpost_restock', hubId: elsewhere }, 'not_here');
    refused(sim, craft(elsewhere, { recipeId: other?.id }), 'not_here');
    for (const offerIndex of [-1, 99, 0.5, Number.NaN]) {
      const reason = hub === 'hub_foundry' ? 'invalid_request' : 'invalid_offer';
      refused(sim, { type: 'outpost_buy', hubId: hub, offerIndex } as Command, reason);
    }
    for (const { recipeId } of requests(sim, hub) as { recipeId: string }[]) {
      if (!/gear|reforge|tune|assemble|extract|scrub|ascend|imbue/.test(recipeId)) continue;
      const nothing = {
        recipeId,
        itemId: 987_654,
        gemId: 987_654,
        frameId: 987_654,
        slotKind: 'lens',
        affixIndex: 0,
      };
      refused(sim, craft(hub, nothing), 'item_not_found');
    }
  });

  test('a locked item is refused at every bench', () => {
    for (const hub of HUBS) {
      const { sim, orders } = ready(hub);
      for (const item of inv(sim).items) item.locked = true;
      for (const order of orders)
        if (
          order.type === 'outpost_craft' &&
          /Id"/.test(JSON.stringify(order.request).replace('recipeId', ''))
        )
          refused(sim, order, 'item_locked');
    }
  });

  test.each(['hub_gallery', 'hub_bleach', 'hub_collapse'] as const)(
    '%s: buying gives the item once, raises the standing and a restock opens the offer again',
    (hub) => {
      const sim = atOutpost(HUB_DEPTH[hub]);
      const bag = inv(sim).items.length;
      const offer = must(outpostServices(sim)).offers[0];
      const money = { ...inv(sim).currencies };
      expect(use(sim, { type: 'outpost_buy', hubId: hub, offerIndex: 0 })).toMatchObject({ action: 'buy' });
      expect(inv(sim).items).toHaveLength(bag + 1);
      const currency = must(offer).currency;
      expect(inv(sim).currencies[currency]).toBe(money[currency] - must(offer).price);
      expect(must(outpostServices(sim)).standingPoints).toBe(35);
      // Resale limit: at most half the Scrip comes back, and nothing for Cipher Keys.
      const spent = currency === 'scrip' ? must(offer).price : 0;
      expect(must(inv(sim).items.at(-1)).value).toBeLessThanOrEqual(spent / 2);
      refused(sim, { type: 'outpost_buy', hubId: hub, offerIndex: 0 }, 'already_sold');
      const { restockPrice } = must(outpostServices(sim));
      const scrip = inv(sim).currencies.scrip;
      expect(use(sim, { type: 'outpost_restock', hubId: hub })).toMatchObject({ action: 'restock' });
      expect(inv(sim).currencies.scrip).toBe(scrip - restockPrice);
      expect(must(outpostServices(sim)).offers[0]?.sold).toBe(false);
    },
  );

  test.each(['hub_gallery', 'hub_bleach', 'hub_collapse'] as const)(
    '%s: one standard Alloy calibration through +15, with standing only on success',
    (hub) => {
      const sim = atOutpost(HUB_DEPTH[hub]);
      const item = give(sim, 3);
      item.calibration = 14;
      const bench = must(sim.level.stations.find((s) => s.kind === 'proptable'));
      placePlayer(sim, bench.x, bench.z);
      const price = calibrateCost(item);
      const alloy = inv(sim).currencies.tape;
      for (let tries = 0; tries < 2; tries++) {
        step(sim, actions({ commands: [{ type: 'calibrate', itemId: item.id }] }));
        expect(item.calibration).toBe(15);
        expect(inv(sim).currencies.tape).toBe(alloy - price);
        expect(must(outpostServices(sim)).standingPoints).toBe(OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP);
      }
    },
  );

  test('nothing above the rarity of the character is made', () => {
    const cases = [
      ['hub_gallery', 11, { recipeId: 'gallery_synthesize_lens' }],
      ['hub_bleach', 17, { recipeId: 'bleach_frame_ascend' }],
      ['hub_collapse', 24, { recipeId: 'collapse_paradox_forge' }],
      ['hub_collapse', 24, { recipeId: 'collapse_paradox_imbue' }],
    ] as const;
    for (const [hub, level, order] of cases) {
      const { sim } = ready(hub);
      sim.world.set(Run, { ...runState(sim), level });
      const itemId = give(sim, hub === 'hub_bleach' ? 4 : 5).id;
      const request = craft(hub, { ...order, itemId });
      refused(sim, request, 'level_too_low');
      sim.world.set(Run, { ...runState(sim), level: level + 1 });
      expect(use(sim, request), order.recipeId).toMatchObject({ action: 'craft' });
    }
  });

  test('level, Friction and kind of the result come from the game, not from the request', () => {
    const { sim } = ready('hub_gallery');
    const smuggled = { recipeId: 'gallery_synthesize_lens', level: 99, gemBaseId: 'lens_monochrome_bleach' };
    use(sim, craft('hub_gallery', smuggled));
    expect(must(inv(sim).items.at(-1)).level).toBe(restockLevel(sim));
  });
});

describe('Paradox forge', () => {
  const hub = 'hub_collapse';
  const forge = craft(hub, { recipeId: 'collapse_paradox_forge' });

  test('refused at zero Friction with nothing spent, then forges after Friction is earned in play', () => {
    const sim = atOutpost(HUB_DEPTH[hub]);
    raiseStanding(sim, hub, 2);
    sim.world.set(Run, { ...runState(sim), outpost: 4 });
    expect(runState(sim).friction).toBe(0);
    refused(sim, forge, 'friction_required');
    refused(sim, craft(hub, { recipeId: 'collapse_paradox_forge', friction: 100 }), 'friction_required');
    const itemId = give(sim, 5).id;
    refused(sim, craft(hub, { recipeId: 'collapse_paradox_imbue', itemId }), 'friction_required');

    // Earned in play: go to a Sector from the gate and leave it without a kill.
    const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
    placePlayer(sim, gate.x, gate.z);
    step(sim, actions());
    step(sim, actions({ commands: [{ type: 'travel', to: 'foundry' }] }));
    expect(runState(sim).scene).toBe('foundry');
    step(sim, actions({ commands: [{ type: 'travel_hub', hubId: hub }] }));
    expect(runState(sim)).toMatchObject({ scene: 'hub', depth: 4, friction: 15 });

    const { scrip } = inv(sim).currencies;
    expect(use(sim, forge)).toMatchObject({ action: 'craft' });
    const made = must(inv(sim).items.at(-1));
    expect(made.tier).toBe(6);
    expect(made.affixes.some((a) => a.paradox)).toBe(true);
    const spent = scrip - inv(sim).currencies.scrip;
    expect(spent).toBe(OUTPOST_RECIPE_CATALOG.collapse_paradox_forge.baseCost.scrip);
    expect(made.value).toBeLessThanOrEqual(spent / 2);
  });

  test('reforging and imbuing never raise what an item returns', () => {
    const sim = atOutpost(HUB_DEPTH[hub]);
    sim.world.set(Run, { ...runState(sim), friction: 60 });
    for (const [tier, recipeId] of [
      [5, 'collapse_paradox_imbue'],
      [6, 'collapse_paradox_reforge'],
    ] as const)
      for (let i = 0; i < 6; i++) {
        const item = give(sim, tier);
        const before = [item.value, scrapValue(item)] as const;
        expect(use(sim, craft(hub, { recipeId, itemId: item.id }))).toMatchObject({ action: 'craft' });
        expect(item.value).toBeLessThanOrEqual(before[0]);
        expect(scrapValue(item)).toBeLessThanOrEqual(before[1]);
        inv(sim).items.pop();
        Object.assign(inv(sim).currencies, { scrip: 9000, tape: 900, redactions: 90 });
      }
  });
});

test('the same seed and commands give the same shop and standing', () => {
  const play = (hub: 'hub_gallery' | 'hub_bleach' | 'hub_collapse') => {
    const sim = atOutpost(HUB_DEPTH[hub], 30, 11);
    use(sim, { type: 'outpost_buy', hubId: hub, offerIndex: 0 });
    use(sim, { type: 'outpost_restock', hubId: hub });
    return structuredClone(outpostServices(sim));
  };
  for (const hub of ['hub_gallery', 'hub_bleach', 'hub_collapse'] as const)
    expect(play(hub)).toEqual(play(hub));
});

describe('Catalog shop capability flag (usesCatalogShop / isCatalogHub)', () => {
  test('usesCatalogShop and isCatalogHub agree across all hubs and drive catalog vs merchant behavior', () => {
    expect(OUTPOST_SERVICE_CATALOG.hub_foundry.usesCatalogShop).toBe(false);
    expect(OUTPOST_SERVICE_CATALOG.hub_gallery.usesCatalogShop).toBe(true);
    expect(OUTPOST_SERVICE_CATALOG.hub_bleach.usesCatalogShop).toBe(true);
    expect(OUTPOST_SERVICE_CATALOG.hub_collapse.usesCatalogShop).toBe(true);

    const catalogHubs: CatalogHubId[] = [];
    for (const hubId of OUTPOST_SERVICE_HUB_IDS) {
      const descriptor = OUTPOST_SERVICE_CATALOG[hubId];
      expect(isCatalogHub(hubId)).toBe(descriptor.usesCatalogShop);

      const sim = atOutpost(HUB_DEPTH[hubId]);
      const svc = outpostServices(sim);
      const merchantBefore = sim.world.get(VendorStock)?.merchant;
      const standingBefore = must(sim.outpostServices).hubs[hubId].standingPoints;

      creditOutpostCalibration(sim);
      const standingAfterCalibration = must(sim.outpostServices).hubs[hubId].standingPoints;

      expect(use(sim, { type: 'outpost_restock', hubId })).toMatchObject({ action: 'restock', hubId });
      const merchantAfter = sim.world.get(VendorStock)?.merchant;

      if (isCatalogHub(hubId)) {
        const narrowed: CatalogHubId = hubId;
        const reexported: EconomyCatalogHubId = narrowed;
        catalogHubs.push(reexported);
        expect(svc).not.toBeNull();
        expect(svc?.hubId).toBe(reexported);
        expect(standingAfterCalibration).toBe(standingBefore + OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP);
        expect(merchantAfter).toBe(merchantBefore);
      } else {
        expect(svc).toBeNull();
        expect(standingAfterCalibration).toBe(standingBefore);
        expect(merchantAfter).not.toBe(merchantBefore);
        refused(sim, { type: 'outpost_buy', hubId, offerIndex: 0 } as unknown as Command, 'invalid_request');
      }
    }

    expect(catalogHubs).toEqual(['hub_gallery', 'hub_bleach', 'hub_collapse']);
  });

  test('outpostCommands.ts contains zero hardcoded hub_foundry literals', () => {
    const source = readFileSync(
      new URL('../../../src/sim/systems/outpostCommands.ts', import.meta.url),
      'utf8',
    );
    expect(source).not.toMatch(/\bhub_foundry\b/);
  });
});
