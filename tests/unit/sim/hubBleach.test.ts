/** Spec hub-bleach-and-bleached-space: the services of Outpost IV, used only through step(). */
import { describe, expect, test } from 'vitest';
import { maxEligibleTierForLevel } from '../../../src/sim/items';
import { outpostServices } from '../../../src/sim/systems/outpostCommands';
import type { Command } from '../../../src/sim/world/actions';
import { inv, must } from './helpers';
import { atOutpost, give, use } from './outpostPlay';

const hubId = 'hub_bleach';
const mint: Command = { type: 'outpost_craft', hubId, request: { recipeId: 'bleach_mint_redaction' } };

describe('standing at Outpost IV', () => {
  test('crafting raises the standing, and the second standing opens the frame ascension', () => {
    const sim = atOutpost(3);
    const item = give(sim, 4);
    const ascend = {
      type: 'outpost_craft',
      hubId,
      request: { recipeId: 'bleach_frame_ascend', itemId: item.id },
    } as const;
    expect(use(sim, ascend)).toMatchObject({ action: 'denied', reason: 'standing_too_low' });
    expect(item.tier).toBe(4);

    for (let i = 0; i < 4; i++) expect(use(sim, mint)).toMatchObject({ action: 'craft' });
    expect(outpostServices(sim)).toMatchObject({ standingTier: 2, nextStandingAt: 250 });
    expect(use(sim, ascend)).toMatchObject({ action: 'craft', recipeId: 'bleach_frame_ascend' });
    expect(item.tier).toBe(5);
  });
});

test('nothing above the rarity of the character is sold or made', () => {
  const low = 5;
  const sim = atOutpost(3, low);
  const ceiling = maxEligibleTierForLevel(low);
  const offers = must(outpostServices(sim)).offers;
  const tooRare = offers.findIndex((o) => o.item.tier > ceiling);
  expect(tooRare).toBeGreaterThanOrEqual(0);
  expect(offers[tooRare]?.unlocked).toBe(false);
  const scrip = inv(sim).currencies.scrip;
  expect(use(sim, { type: 'outpost_buy', hubId, offerIndex: tooRare })).toMatchObject({ action: 'denied' });
  expect(inv(sim).currencies.scrip).toBe(scrip);
});

test.each([0, 1, 2, 4])('refused in the outpost at depth %i, with nothing spent', (depth) => {
  const sim = atOutpost(depth);
  const before = { ...inv(sim).currencies };
  expect(outpostServices(sim)?.hubId).not.toBe(hubId);
  for (const command of [
    mint,
    { type: 'outpost_restock', hubId },
    { type: 'outpost_buy', hubId, offerIndex: 0 },
  ] as const)
    expect(use(sim, command)).toMatchObject({ hubId: 'hub_bleach', action: 'denied' });
  expect(inv(sim).currencies).toEqual(before);
});
