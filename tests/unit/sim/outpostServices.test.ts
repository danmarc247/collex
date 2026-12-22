import { describe, expect, test } from 'vitest';
import {
  awardOutpostStanding,
  buildOutpostTelemetrySnapshot,
  buyOutpostVendorOffer,
  CALIBRATION_TIER_SPECS,
  calculateOutpostServiceCalibrationCost,
  calibrateAtOutpostService,
  completeHubSupplyTask,
  createOutpostServicesState,
  executeOutpostRecipe,
  generateOutpostVendorStock,
  getOutpostMaxCalibrationPip,
  getUnlockedCalibrationTier,
  isOutpostUnlocked,
  OUTPOST_RECIPE_CATALOG,
  OUTPOST_SERVICE_CATALOG,
  OUTPOST_SERVICE_HUB_IDS,
  OutpostServicesStateSchema,
  parseOutpostServicesState,
  STANDING_THRESHOLDS,
  standingTierForPoints,
  triggerOutpostRestock,
  unlockOutpostsForSector,
} from '../../../src/sim/economy/outpostServices';
import { generateItem, makePropBrick } from '../../../src/sim/items';
import { resolveFramePairSynergy } from '../../../src/sim/items/craftingParadox';
import { type InventoryState, ITEM_SLOTS } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';

function makeInventory(overrides?: Partial<InventoryState['currencies']>): InventoryState {
  return {
    items: [],
    equipped: Object.fromEntries(ITEM_SLOTS.map((slot) => [slot, null])) as InventoryState['equipped'],
    stims: 2,
    currencies: {
      scrip: overrides?.scrip ?? 2_000,
      tape: overrides?.tape ?? 120,
      redactions: overrides?.redactions ?? 40,
    },
    nextId: 1,
  };
}

describe('Outpost II–V service catalog, unlocks, and Zod persistence', () => {
  test('catalog covers Outposts II–V with unique services and calibration caps', () => {
    expect(OUTPOST_SERVICE_HUB_IDS).toEqual(['hub_foundry', 'hub_gallery', 'hub_bleach', 'hub_collapse']);
    expect(OUTPOST_SERVICE_CATALOG.hub_foundry.serviceName).toBe('Foundry Smelt-Reforge');
    expect(OUTPOST_SERVICE_CATALOG.hub_gallery.serviceName).toBe('Gallery Optics Bench');
    expect(OUTPOST_SERVICE_CATALOG.hub_bleach.serviceName).toBe('Bleach-Space Redaction Vault');
    expect(OUTPOST_SERVICE_CATALOG.hub_collapse.serviceName).toBe('Collapse-Zone Paradox Foundry');

    expect(CALIBRATION_TIER_SPECS[1].maxPip).toBe(5);
    expect(CALIBRATION_TIER_SPECS[2].maxPip).toBe(9);
    expect(CALIBRATION_TIER_SPECS[3].maxPip).toBe(15);
    expect(CALIBRATION_TIER_SPECS[4].maxPip).toBe(15);

    for (const recipe of Object.values(OUTPOST_RECIPE_CATALOG)) {
      expect(OUTPOST_SERVICE_CATALOG[recipe.hubId].recipeIds).toContain(recipe.id);
    }
  });

  test('unlocks outposts monotonically by sector and validates Zod state roundtrip', () => {
    const state = createOutpostServicesState(42, 1);
    expect(OUTPOST_SERVICE_HUB_IDS.map((id) => isOutpostUnlocked(state, id))).toEqual([
      false,
      false,
      false,
      false,
    ]);

    expect(unlockOutpostsForSector(state, 2)).toEqual(['hub_foundry']);
    expect(unlockOutpostsForSector(state, 4)).toEqual(['hub_gallery', 'hub_bleach']);
    expect(isOutpostUnlocked(state, 'hub_collapse')).toBe(false);
    expect(unlockOutpostsForSector(state, 5)).toEqual(['hub_collapse']);
    expect(unlockOutpostsForSector(state, 3)).toEqual([]);
    expect(state.maxSector).toBe(5);

    const parsed = OutpostServicesStateSchema.parse(JSON.parse(JSON.stringify(state)));
    expect(parsed).toEqual(state);

    const fallback = parseOutpostServicesState({ malformed: true }, 77);
    expect(fallback.seed).toBe(77);
    expect(isOutpostUnlocked(fallback, 'hub_foundry')).toBe(true);
    expect(isOutpostUnlocked(fallback, 'hub_gallery')).toBe(false);
  });
});

describe('Outpost II–V Calibration Tiers & scrip/tape/redaction costs', () => {
  test('enforces per-outpost calibration tier ceilings (5 / 9 / 15 / 15) and deducts multi-currency costs', () => {
    const state = createOutpostServicesState(101, 5);
    const inv = makeInventory({ scrip: 50_000, tape: 500, redactions: 100 });
    const rng = createRng(101);
    const weapon = generateItem(rng, inv, { kind: 'weapon', level: 5, tier: 4 });
    inv.items.push(weapon);

    expect(getUnlockedCalibrationTier(state, 'hub_foundry')).toBe(1);
    expect(getOutpostMaxCalibrationPip(state, 'hub_foundry')).toBe(5);
    expect(getOutpostMaxCalibrationPip(state, 'hub_gallery')).toBe(9);
    expect(getOutpostMaxCalibrationPip(state, 'hub_bleach')).toBe(15);
    expect(getOutpostMaxCalibrationPip(state, 'hub_collapse')).toBe(15);

    // Foundry calibrates 0 -> 5 (scrip + tape, 0 redactions), refuses pip 6
    const cost0to5 = calculateOutpostServiceCalibrationCost('hub_foundry', 0, 5, weapon.level, weapon.tier);
    expect(cost0to5.scrip).toBeGreaterThan(0);
    expect(cost0to5.tape).toBe(5);
    expect(cost0to5.redactions).toBe(0);

    const res1 = calibrateAtOutpostService(state, inv, 'hub_foundry', weapon.id, 5);
    expect(res1.ok).toBe(true);
    expect(weapon.calibration).toBe(5);

    const blockedFoundry = calibrateAtOutpostService(state, inv, 'hub_foundry', weapon.id, 1);
    expect(blockedFoundry.ok).toBe(false);
    expect(blockedFoundry.reason).toBe('exceeds_hub_calibration_tier');

    // Gallery calibrates 5 -> 9
    const res2 = calibrateAtOutpostService(state, inv, 'hub_gallery', weapon.id, 4);
    expect(res2.ok).toBe(true);
    expect(res2.calibrationTier).toBe(2);
    expect(weapon.calibration).toBe(9);

    // Bleach calibrates 9 -> 12 at the standard Alloy price
    const redBefore = inv.currencies.redactions;
    const cost9to12 = calculateOutpostServiceCalibrationCost('hub_bleach', 9, 3, weapon.level, weapon.tier);
    expect(cost9to12).toMatchObject({ redactions: 0, scrip: 0, tape: expect.any(Number) });
    expect(cost9to12.tape).toBeGreaterThan(0);
    const res3 = calibrateAtOutpostService(state, inv, 'hub_bleach', weapon.id, 3);
    expect(res3.ok).toBe(true);
    expect(inv.currencies.redactions).toBe(redBefore);
    expect(weapon.calibration).toBe(12);

    // Collapse calibrates 12 -> 15 (2 redactions per pip at tier 4)
    const cost12to15 = calculateOutpostServiceCalibrationCost(
      'hub_collapse',
      12,
      3,
      weapon.level,
      weapon.tier,
    );
    expect(cost12to15.redactions).toBe(6);
    const res4 = calibrateAtOutpostService(state, inv, 'hub_collapse', weapon.id, 3);
    expect(res4.ok).toBe(true);
    expect(weapon.calibration).toBe(15);
    expect(res4.multiplier).toBe(1.9);

    const atCap = calibrateAtOutpostService(state, inv, 'hub_collapse', weapon.id, 1);
    expect(atCap.ok).toBe(false);
    expect(atCap.reason).toBe('max_calibration');
  });

  test('guards locked items, locked outposts, non-calibratable props, and insufficient currencies', () => {
    const state = createOutpostServicesState(19, 2);
    const inv = makeInventory({ scrip: 10, tape: 0, redactions: 0 });
    const rng = createRng(19);
    const helm = generateItem(rng, inv, { kind: 'head', level: 2, tier: 2 });
    const brick = makePropBrick(rng, inv, 2);
    inv.items.push(helm, brick);

    expect(calibrateAtOutpostService(state, inv, 'hub_gallery', helm.id, 1).reason).toBe('outpost_locked');
    expect(calibrateAtOutpostService(state, inv, 'hub_foundry', brick.id, 1).reason).toBe('not_calibratable');

    helm.locked = true;
    expect(calibrateAtOutpostService(state, inv, 'hub_foundry', helm.id, 1).reason).toBe('item_locked');

    helm.locked = false;
    expect(calibrateAtOutpostService(state, inv, 'hub_foundry', helm.id, 1).reason).toBe(
      'insufficient_currencies',
    );
  });
});

describe('Specialized vendor stock tiers and unique hub restock cycles', () => {
  test('escalating standing unlocks tier 2+ specialized stock deterministically', () => {
    const stateA = createOutpostServicesState(2026, 5);
    const stateB = createOutpostServicesState(2026, 5);

    const stockT1A = generateOutpostVendorStock(stateA, 'hub_gallery', { level: 6, friction: 20 });
    const stockT1B = generateOutpostVendorStock(stateB, 'hub_gallery', { level: 6, friction: 20 });
    expect(stockT1A).toEqual(stockT1B);
    expect(stockT1A.standingTier).toBe(1);
    expect(stockT1A.offers.filter((o) => o.unlocked).map((o) => o.minStandingTier)).toEqual([1, 1]);
    expect(stockT1A.offers.every((o) => o.item.id < 0)).toBe(true);

    // Raise standing via supply task (idempotent per taskId) and trading
    const taskRes = completeHubSupplyTask(stateA, 'hub_gallery', 'supply_optic_prism', 120);
    expect(taskRes.ok).toBe(true);
    expect(taskRes.newTier).toBe(2);
    expect(standingTierForPoints(STANDING_THRESHOLDS[2])).toBe(2);

    const repeatTask = completeHubSupplyTask(stateA, 'hub_gallery', 'supply_optic_prism', 120);
    expect(repeatTask.alreadyCompleted).toBe(true);
    expect(stateA.hubs.hub_gallery.standingPoints).toBe(120);

    const stockT2 = generateOutpostVendorStock(stateA, 'hub_gallery', { level: 6, friction: 20 });
    expect(stockT2.standingTier).toBe(2);
    expect(stockT2.offers.filter((o) => o.unlocked)).toHaveLength(3);

    const inv = makeInventory({ scrip: 5_000, tape: 100, redactions: 20 });
    const lockedAttempt = buyOutpostVendorOffer(stateA, inv, 'hub_gallery', 4, { level: 6 });
    expect(lockedAttempt.ok).toBe(false);
    expect(lockedAttempt.reason).toBe('standing_too_low');

    const buyRes = buyOutpostVendorOffer(stateA, inv, 'hub_gallery', 2, { level: 6 });
    expect(buyRes.ok).toBe(true);
    expect(buyRes.item).not.toBeNull();
    expect(buyRes.item?.id).toBe(1);
    expect(inv.items).toHaveLength(1);

    const doubleBuy = buyOutpostVendorOffer(stateA, inv, 'hub_gallery', 2, { level: 6 });
    expect(doubleBuy.ok).toBe(false);
    expect(doubleBuy.reason).toBe('already_sold');
  });

  test('unique hub restock cycle refreshes only the target outpost', () => {
    const state = createOutpostServicesState(88, 5);
    const foundryBefore = generateOutpostVendorStock(state, 'hub_foundry', { level: 4 });
    const bleachBefore = generateOutpostVendorStock(state, 'hub_bleach', { level: 4 });

    const newCycle = triggerOutpostRestock(state, 'hub_foundry');
    expect(newCycle).toBe(1);
    expect(state.hubs.hub_bleach.restockCycle).toBe(0);

    const foundryAfter = generateOutpostVendorStock(state, 'hub_foundry', { level: 4 });
    const bleachAfter = generateOutpostVendorStock(state, 'hub_bleach', { level: 4 });
    expect(foundryAfter.offers[0]?.offerId).not.toBe(foundryBefore.offers[0]?.offerId);
    expect(foundryAfter.offers[0]?.item.id).not.toBe(foundryBefore.offers[0]?.item.id);
    expect(bleachAfter).toEqual(bleachBefore);
  });

  test('Collapse-Zone vendor stocks Tier 6 Paradox offers when friction > 0 and standing >= 3', () => {
    const state = createOutpostServicesState(99, 5);
    awardOutpostStanding(state, 'hub_collapse', 500, 'supply');
    const noFriction = generateOutpostVendorStock(state, 'hub_collapse', { level: 12, friction: 0 });
    expect(noFriction.offers[3]?.stockTier).toBe(5);

    const withFriction = generateOutpostVendorStock(state, 'hub_collapse', { level: 12, friction: 45 });
    expect(withFriction.offers[3]?.unlocked).toBe(true);
    expect(withFriction.offers[3]?.stockTier).toBe(6);
    expect(withFriction.offers[3]?.item.affixes.some((a) => a.paradox)).toBe(true);
  });
});

describe('Outpost II–V crafting bench recipes and material conversions', () => {
  test('Foundry Smelt-Reforge converts gear/scrip to tape and upgrades Tier 1 gear deterministically', () => {
    const state = createOutpostServicesState(303, 2);
    const inv = makeInventory({ scrip: 500, tape: 10, redactions: 0 });
    const rng = createRng(303);
    const trash = generateItem(rng, inv, { kind: 'boots', level: 2, tier: 1 });
    const weapon = generateItem(rng, inv, { kind: 'weapon', level: 2, tier: 1 });
    inv.items.push(trash, weapon);

    // Locked gear cannot be smelted
    trash.locked = true;
    expect(
      executeOutpostRecipe(state, inv, 'hub_foundry', { recipeId: 'foundry_smelt_gear', itemId: trash.id })
        .reason,
    ).toBe('item_locked');

    trash.locked = false;
    const tapeBefore = inv.currencies.tape;
    const smelt = executeOutpostRecipe(state, inv, 'hub_foundry', {
      recipeId: 'foundry_smelt_gear',
      itemId: trash.id,
    });
    expect(smelt.ok).toBe(true);
    expect(inv.currencies.tape).toBeGreaterThan(tapeBefore);
    expect(inv.items.find((it) => it.id === trash.id)).toBeUndefined();

    // Press scrip -> tape (raises standing to tier 2 along with previous craft + supply)
    const press = executeOutpostRecipe(state, inv, 'hub_foundry', { recipeId: 'foundry_scrip_to_tape' });
    expect(press.ok).toBe(true);
    expect(press.currenciesGained.tape).toBe(6);

    awardOutpostStanding(state, 'hub_foundry', 60, 'supply');
    const reforge = executeOutpostRecipe(state, inv, 'hub_foundry', {
      recipeId: 'foundry_smelt_reforge',
      itemId: weapon.id,
    });
    expect(reforge.ok).toBe(true);
    expect(weapon.tier).toBe(2);
    expect(weapon.calibration).toBe(1);
    expect(weapon.affixes.length).toBeGreaterThanOrEqual(1);
  });

  test('Gallery Optics Bench synthesizes gems, sockets them into a Rig Frame, and tunes gem tiers', () => {
    const state = createOutpostServicesState(404, 3);
    awardOutpostStanding(state, 'hub_gallery', 250, 'supply');
    const inv = makeInventory({ scrip: 2_000, tape: 80, redactions: 10 });
    const rng = createRng(404);
    const frame = generateItem(rng, inv, { kind: 'chest', level: 8, tier: 5 });
    inv.items.push(frame);

    const lensRes = executeOutpostRecipe(
      state,
      inv,
      'hub_gallery',
      { recipeId: 'gallery_synthesize_lens', gemBaseId: 'lens_sodium_overdrive' },
      8,
    );
    const cueRes = executeOutpostRecipe(
      state,
      inv,
      'hub_gallery',
      { recipeId: 'gallery_synthesize_cue', gemBaseId: 'cue_budget_cut' },
      8,
    );
    expect(lensRes.ok).toBe(true);
    expect(cueRes.ok).toBe(true);
    const lens = lensRes.item;
    const cue = cueRes.item;
    expect(lens?.kind).toBe('lens');
    expect(cue?.kind).toBe('cue');
    if (!lens || !cue) throw new Error('expected synthesized gems');

    const tuneRes = executeOutpostRecipe(state, inv, 'hub_gallery', {
      recipeId: 'gallery_optics_tune',
      gemId: lens.id,
    });
    expect(tuneRes.ok).toBe(true);
    expect(lens.tier).toBe(5);

    const sock1 = executeOutpostRecipe(state, inv, 'hub_gallery', {
      recipeId: 'gallery_socket_assemble',
      frameId: frame.id,
      gemId: lens.id,
    });
    const sock2 = executeOutpostRecipe(state, inv, 'hub_gallery', {
      recipeId: 'gallery_socket_assemble',
      frameId: frame.id,
      gemId: cue.id,
    });
    expect(sock1.ok).toBe(true);
    expect(sock2.ok).toBe(true);
    expect(resolveFramePairSynergy(frame)?.id).toBe('kiln_reduction');

    const extract = executeOutpostRecipe(state, inv, 'hub_gallery', {
      recipeId: 'gallery_socket_extract',
      frameId: frame.id,
      slotKind: 'cue',
    });
    expect(extract.ok).toBe(true);
    expect(frame.sockets?.cue).toBeNull();
  });

  test('Bleach-Space Redaction Vault converts redactions, scrubs affixes, and ascends Tier 4 to Tier 5 Frame', () => {
    const state = createOutpostServicesState(505, 4);
    awardOutpostStanding(state, 'hub_bleach', 150, 'supply');
    const inv = makeInventory({ scrip: 2_000, tape: 60, redactions: 10 });
    const rng = createRng(505);
    const relic = generateItem(rng, inv, { kind: 'weapon', level: 12, tier: 4 });
    inv.items.push(relic);

    const mint = executeOutpostRecipe(state, inv, 'hub_bleach', { recipeId: 'bleach_mint_redaction' });
    expect(mint.ok).toBe(true);
    expect(mint.currenciesGained.redactions).toBe(2);

    const declassify = executeOutpostRecipe(state, inv, 'hub_bleach', {
      recipeId: 'bleach_declassify_redaction',
    });
    expect(declassify.ok).toBe(true);
    expect(declassify.currenciesGained.scrip).toBe(45);
    expect(declassify.currenciesGained.tape).toBe(3);

    const oldAffixId = relic.affixes[0]?.id;
    const scrub = executeOutpostRecipe(state, inv, 'hub_bleach', {
      recipeId: 'bleach_affix_scrub',
      itemId: relic.id,
      affixIndex: 0,
    });
    expect(scrub.ok).toBe(true);
    expect(relic.affixes[0]?.id).not.toBe(oldAffixId);

    const ascend = executeOutpostRecipe(state, inv, 'hub_bleach', {
      recipeId: 'bleach_frame_ascend',
      itemId: relic.id,
    });
    expect(ascend.ok).toBe(true);
    expect(relic.tier).toBe(5);
    expect(relic.sockets).toEqual({ lens: null, cue: null });
  });

  test('Collapse-Zone Paradox Foundry gates Tier 6 crafting on Friction > 0 and rejects wrong-hub recipes', () => {
    const state = createOutpostServicesState(606, 5);
    awardOutpostStanding(state, 'hub_collapse', 200, 'supply');
    const inv = makeInventory({ scrip: 5_000, tape: 200, redactions: 50 });
    const rng = createRng(606);
    const frame = generateItem(rng, inv, { kind: 'weapon', level: 20, tier: 5 });
    inv.items.push(frame);

    const wrongHub = executeOutpostRecipe(state, inv, 'hub_foundry', {
      recipeId: 'collapse_paradox_imbue',
      itemId: frame.id,
      friction: 40,
    });
    expect(wrongHub.ok).toBe(false);
    expect(wrongHub.reason).toBe('wrong_outpost');

    const zeroFriction = executeOutpostRecipe(state, inv, 'hub_collapse', {
      recipeId: 'collapse_paradox_imbue',
      itemId: frame.id,
      friction: 0,
    });
    expect(zeroFriction.ok).toBe(false);
    expect(zeroFriction.reason).toBe('friction_required');

    const imbue = executeOutpostRecipe(state, inv, 'hub_collapse', {
      recipeId: 'collapse_paradox_imbue',
      itemId: frame.id,
      friction: 65,
    });
    expect(imbue.ok).toBe(true);
    expect(frame.tier).toBe(6);
    expect(frame.affixes.some((a) => a.paradox)).toBe(true);

    const forged = executeOutpostRecipe(state, inv, 'hub_collapse', {
      recipeId: 'collapse_paradox_forge',
      level: 24,
      friction: 80,
      kind: 'chest',
    });
    expect(forged.ok).toBe(true);
    expect(forged.item?.tier).toBe(6);
    expect(forged.item?.affixes.some((a) => a.paradox)).toBe(true);

    const reforged = executeOutpostRecipe(state, inv, 'hub_collapse', {
      recipeId: 'collapse_paradox_reforge',
      itemId: frame.id,
      friction: 80,
    });
    expect(reforged.ok).toBe(true);
    expect(frame.affixes.some((a) => a.paradox)).toBe(true);
  });
});

describe('Telemetry Terminal sector status diagnostics and intel logs', () => {
  test('reports locked vs live sector status, hazard indicators, and intel logs across Outposts II–V', () => {
    const state = createOutpostServicesState(707, 3);
    const snapLow = buildOutpostTelemetrySnapshot(state, {
      level: 8,
      compliance: 40,
      friction: 0,
      deaths: 0,
      sectorsCleared: 2,
    });

    expect(snapLow.unlockedCount).toBe(2);
    expect(snapLow.highestCalibrationTier).toBe(2);
    expect(snapLow.recommendedHubId).toBe('hub_gallery');
    expect(snapLow.entries.hub_foundry.status).toBe('nominal');
    expect(snapLow.entries.hub_gallery.status).toBe('nominal');
    expect(snapLow.entries.hub_bleach.status).toBe('locked');
    expect(snapLow.entries.hub_collapse.status).toBe('locked');
    expect(snapLow.entries.hub_gallery.hazards.some((h) => h.active)).toBe(true);

    unlockOutpostsForSector(state, 5);
    const snapDormantParadox = buildOutpostTelemetrySnapshot(state, {
      level: 22,
      compliance: 80,
      friction: 0,
      deaths: 2,
      sectorsCleared: 4,
    });
    expect(snapDormantParadox.entries.hub_bleach.status).toBe('elevated');
    expect(snapDormantParadox.entries.hub_collapse.status).toBe('critical');
    expect(
      snapDormantParadox.entries.hub_collapse.intelLogs.some((l) => l.id === 'hub_collapse:paradox_gate'),
    ).toBe(true);

    const snapHighFriction = buildOutpostTelemetrySnapshot(state, {
      level: 25,
      compliance: 90,
      friction: 75,
      deaths: 1,
      sectorsCleared: 5,
    });
    expect(snapHighFriction.entries.hub_foundry.status).toBe('critical');
    expect(snapHighFriction.activeHazardCount).toBeGreaterThanOrEqual(6);
  });
});
