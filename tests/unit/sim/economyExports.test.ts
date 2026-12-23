/**
 * Values of the outpost service and Paradox crafting modules that no other test names. Pinned before
 * the modules were split (change `long-term-architecture-modularity-and-dereferencing`, task 4.1).
 */
import { describe, expect, test } from 'vitest';
import * as outpost from '../../../src/sim/economy/outpostServices';
import type { Item } from '../../../src/sim/items';
import * as paradox from '../../../src/sim/items/craftingParadox';

describe('outpost services', () => {
  test('identifier lists and standing gains', () => {
    expect(outpost.OUTPOST_SERVICE_IDS).toEqual([
      'foundry_smelt_reforge',
      'gallery_optics_bench',
      'bleach_redaction_vault',
      'collapse_paradox_forge',
    ]);
    expect(outpost.CALIBRATION_TIERS).toEqual([1, 2, 3, 4]);
    expect(outpost.STANDING_TIERS).toEqual([1, 2, 3, 4]);
    expect(outpost.OUTPOST_RECIPE_IDS).toHaveLength(15);
    expect([...outpost.OUTPOST_RECIPE_IDS].sort()).toEqual(
      Object.keys(outpost.OUTPOST_RECIPE_CATALOG).sort(),
    );
    expect([
      outpost.OUTPOST_TRADE_STANDING_GAIN,
      outpost.OUTPOST_CRAFT_STANDING_GAIN,
      outpost.OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP,
      outpost.OUTPOST_SUPPLY_TASK_DEFAULT_GAIN,
    ]).toEqual([35, 25, 15, 100]);
  });

  test('services are found by id as well as by hub', () => {
    const byHub = Object.values(outpost.OUTPOST_SERVICE_CATALOG);
    expect(Object.values(outpost.OUTPOST_SERVICES_BY_ID)).toEqual(byHub);
    expect(Object.keys(outpost.OUTPOST_SERVICES_BY_ID)).toEqual([...outpost.OUTPOST_SERVICE_IDS]);
  });

  test('schemas accept known values and reject unknown ones', () => {
    const accepts = (schema: { safeParse(v: unknown): { success: boolean } }, ...values: unknown[]) =>
      values.map((v) => schema.safeParse(v).success);
    expect(accepts(outpost.OutpostServiceHubIdSchema, 'hub_gallery', 'hub_outpost04')).toEqual([true, false]);
    expect(accepts(outpost.OutpostServiceIdSchema, 'gallery_optics_bench', 'hub_gallery')).toEqual([
      true,
      false,
    ]);
    expect(accepts(outpost.CalibrationTierSchema, 1, 4, 0, 5)).toEqual([true, true, false, false]);
    expect(accepts(outpost.StandingTierSchema, 1, 4, 0, 5)).toEqual([true, true, false, false]);
    expect(accepts(outpost.OutpostRecipeIdSchema, 'bleach_affix_scrub', 'bleach')).toEqual([true, false]);
    expect(
      accepts(
        outpost.CurrencyCostSchema,
        { scrip: 1, tape: 0, redactions: 0 },
        { scrip: -1, tape: 0, redactions: 0 },
        { scrip: 1 },
      ),
    ).toEqual([true, false, false]);
    const { hubs } = outpost.createOutpostServicesState(7, 3);
    expect(accepts(outpost.OutpostHubProgressSchema, hubs.hub_foundry, { hubId: 'hub_foundry' })).toEqual([
      true,
      false,
    ]);
  });

  test('a cost is affordable only when every currency covers it', () => {
    const cost = { scrip: 10, tape: 2, redactions: 1 };
    expect(outpost.canAffordServiceCost({ scrip: 10, tape: 2, redactions: 1 }, cost)).toBe(true);
    expect(outpost.canAffordServiceCost({ scrip: 99, tape: 1, redactions: 9 }, cost)).toBe(false);
    expect(outpost.canAffordServiceCost({ scrip: Number.NaN, tape: 2, redactions: 1 }, cost)).toBe(false);
  });
});

describe('Paradox crafting', () => {
  test('calibration gains and slot kinds', () => {
    expect([paradox.RIG_CALIBRATION_ARMOR_PER_LEVEL, paradox.RIG_CALIBRATION_SHIELD_PER_LEVEL]).toEqual([
      10, 20,
    ]);
    expect(paradox.SOCKET_SLOT_KINDS).toEqual(['lens', 'cue']);
  });

  test('rounding drops float drift, minus zero and values that are not finite', () => {
    const rounded = [1.005, 2.344, -0.001, Number.NaN].map((v) => paradox.roundFixed(v));
    expect(rounded).toEqual([1.01, 2.34, 0, 0]);
    expect(paradox.roundFixed(1.23456, 4)).toBe(1.2346);
  });

  test('schemas accept known values and reject unknown ones', () => {
    for (const id of paradox.LENS_EFFECT_IDS)
      expect(paradox.LensEffectSchema.safeParse(id).success).toBe(true);
    for (const id of paradox.CUE_EFFECT_IDS) expect(paradox.CueEffectSchema.safeParse(id).success).toBe(true);
    expect(paradox.LensEffectSchema.safeParse('missed_mark').success).toBe(false);
    expect(paradox.CueEffectSchema.safeParse('sodium_overdrive').success).toBe(false);
    expect(paradox.SocketSlotKindSchema.safeParse('gem').success).toBe(false);
    expect(paradox.ParadoxDownsideStatSchema.safeParse('selfDamagePctOnCrit').success).toBe(true);
    expect(paradox.ParadoxDownsideStatSchema.safeParse('damage').success).toBe(false);
    for (const spec of paradox.PARADOX_AFFIX_CATALOG) {
      expect(paradox.DoubleEdgedTradeoffSchema.safeParse(spec.doubleEdged).success).toBe(true);
    }
  });

  test('gem effects come from the item, and only from the matching kind', () => {
    const lens = { kind: 'lens', base: 'none', effects: ['industrial_cyan'] } as unknown as Item;
    const cue = { kind: 'cue', base: 'none', effects: ['second_take'] } as unknown as Item;
    expect([paradox.resolveGemLensEffect(lens), paradox.resolveGemCueEffect(lens)]).toEqual([
      'industrial_cyan',
      null,
    ]);
    expect([paradox.resolveGemLensEffect(cue), paradox.resolveGemCueEffect(cue)]).toEqual([
      null,
      'second_take',
    ]);
    expect([paradox.isLensEffectId('second_take'), paradox.isCueEffectId('second_take')]).toEqual([
      false,
      true,
    ]);
  });

  test('lookup maps hold every catalog entry in catalog order', () => {
    expect([...paradox.PARADOX_AFFIX_BY_ID.values()]).toEqual([...paradox.PARADOX_AFFIX_CATALOG]);
    expect([...paradox.SOCKET_PAIR_SYNERGY_BY_KEY.values()]).toEqual([...paradox.SOCKET_PAIR_SYNERGIES]);
    const first = paradox.SOCKET_PAIR_SYNERGIES[0];
    expect([...paradox.SOCKET_PAIR_SYNERGY_BY_KEY.keys()][0]).toBe(`${first?.lens}+${first?.cue}`);
  });

  test('locked items and missing currency stop crafting', () => {
    expect([{ locked: true }, { locked: false }, null].map(paradox.isItemLockedForCrafting)).toEqual([
      true,
      false,
      false,
    ]);
    const cost = { scrip: 5, tape: 1, redactions: 0 };
    expect(paradox.canAffordSocketCost({ scrip: 5, tape: 1, redactions: 0 }, cost)).toBe(true);
    expect(paradox.canAffordSocketCost({ scrip: 5, tape: 0, redactions: 0 }, cost)).toBe(false);
  });
});
