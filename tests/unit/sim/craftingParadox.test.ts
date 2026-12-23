import { describe, expect, test } from 'vitest';
import {
  CraftingConsumablesSchema,
  CUE_EFFECT_IDS,
  CUE_MODIFIER_PROFILES,
  calculateSocketExtractCost,
  calculateSocketInsertCost,
  computeOvercritCascade,
  computeRigCalibrationDefense,
  createParadoxAffix,
  evaluateEffectiveCooldownPct,
  evaluateEffectiveCritChancePct,
  evaluateParadoxCombatStats,
  extractSocketGem,
  generateParadoxAffixes,
  generateTier6ParadoxItem,
  hasSocketSupport,
  insertSocketGem,
  isParadoxFrictionEligible,
  LENS_EFFECT_IDS,
  LENS_MODIFIER_PROFILES,
  NORMAL_COOLDOWN_CAP_PCT,
  NORMAL_CRIT_CHANCE_CAP_PCT,
  PARADOX_AFFIX_CATALOG,
  PARADOX_COOLDOWN_CAP_PCT,
  PARADOX_CRIT_CHANCE_CAP_PCT,
  ParadoxAffixSpecSchema,
  paradoxFrictionScale,
  rerollAffixWithDubbing,
  resolveEquippedPairSynergies,
  resolveEquippedParadoxProfile,
  resolveEquippedSocketProfile,
  resolveFramePairSynergy,
  resolveFrameSocketProfile,
  resolvePairSynergy,
  SOCKET_PAIR_SYNERGIES,
  SocketCostSchema,
} from '../../../src/sim/items/craftingParadox';
import { generateItem, makeGem } from '../../../src/sim/items/generate';
import { sheet } from '../../../src/sim/items/stats';
import { INVENTORY_CAPACITY, type InventoryState, ITEM_SLOTS, type Item } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';

function makeInventory(
  seed = 42,
  currencies = { scrip: 2000, tape: 200, redactions: 10 },
): {
  inv: InventoryState;
  rng: ReturnType<typeof createRng>;
} {
  const rng = createRng(seed);
  const inv: InventoryState = {
    items: [],
    equipped: Object.fromEntries(ITEM_SLOTS.map((slot) => [slot, null])) as InventoryState['equipped'],
    stims: 2,
    currencies: { ...currencies },
    nextId: 1,
  };
  return { inv, rng };
}

describe('Lens Gem & Cue Core socket modifier profiles', () => {
  test('Sodium Overdrive provides +15.0% attack speed and 25.0% thermal conversion without float drift', () => {
    const { inv, rng } = makeInventory(7);
    const frame = generateItem(rng, inv, { kind: 'weapon', tier: 5, level: 10 });
    const lens = makeGem(rng, inv, 'lens', 10, 3, 'lens_sodium_overdrive');
    inv.items.push(lens);
    inv.equipped.weapon = frame;

    const res = insertSocketGem(inv, frame.id, lens.id);
    expect(res.ok).toBe(true);

    const profile = resolveEquippedSocketProfile(inv.equipped);
    expect(profile.lensEffects).toEqual(['sodium_overdrive']);
    expect(profile.attackSpeedPct).toBe(15);
    expect(profile.thermalConversionPct).toBe(25);
    expect(LENS_MODIFIER_PROFILES.sodium_overdrive.attackSpeedPct).toBe(15);
    expect(LENS_MODIFIER_PROFILES.sodium_overdrive.thermalConversionPct).toBe(25);
  });

  test('Cut to Black Cue Core grants +120.0% crit multiplier and -30.0% energy regeneration', () => {
    const { inv, rng } = makeInventory(11);
    const frame = generateItem(rng, inv, { kind: 'head', tier: 5, level: 12 });
    const cue = makeGem(rng, inv, 'cue', 12, 3, 'cue_cut_to_black');
    inv.items.push(cue);
    inv.equipped.head = frame;

    const res = insertSocketGem(inv, frame.id, cue.id);
    expect(res.ok).toBe(true);

    const profile = resolveEquippedSocketProfile(inv.equipped);
    expect(profile.cueEffects).toEqual(['cut_to_black']);
    expect(profile.critDamagePct).toBe(120);
    expect(profile.energyRegenPct).toBe(-30);
    expect(CUE_MODIFIER_PROFILES.cut_to_black.critDamagePct).toBe(120);
    expect(CUE_MODIFIER_PROFILES.cut_to_black.energyRegenPct).toBe(-30);

    const combat = evaluateParadoxCombatStats(sheet(inv.equipped), inv.equipped, 0);
    expect(combat.energyRegenMult).toBe(0.7);
  });
});

describe('Socket insertion, extraction, cost calculation, and locked-item protection', () => {
  test('calculates deterministic insert & extract costs scaling with tier, level, and replacement', () => {
    const { inv, rng } = makeInventory(15);
    const t5 = generateItem(rng, inv, { kind: 'chest', tier: 5, level: 10 });
    const t6 = generateItem(rng, inv, { kind: 'chest', tier: 6, level: 10, friction: 50 });
    const lens = makeGem(rng, inv, 'lens', 10, 3, 'lens_industrial_cyan');

    const cost5 = calculateSocketInsertCost(t5, lens);
    const cost6 = calculateSocketInsertCost(t6, lens);
    expect(SocketCostSchema.safeParse(cost5).success).toBe(true);
    expect(cost6.scrip).toBeGreaterThan(cost5.scrip);
    expect(cost6.tape).toBeGreaterThan(cost5.tape);

    // Occupied socket incurs replacement surcharge.
    t5.sockets = { lens, cue: null };
    const replaceCost = calculateSocketInsertCost(t5, lens);
    expect(replaceCost.scrip).toBeGreaterThan(cost5.scrip);

    const extractCost = calculateSocketExtractCost(t5, lens);
    expect(extractCost.scrip).toBeGreaterThan(cost5.scrip);
    expect(extractCost.tape).toBeGreaterThan(0);
  });

  test('inserts and extracts Lens and Cue gems atomically while updating currencies and item value', () => {
    const { inv, rng } = makeInventory(19);
    const frame = generateItem(rng, inv, { kind: 'weapon', tier: 5, level: 8 });
    const lens = makeGem(rng, inv, 'lens', 8, 3, 'lens_sodium_overdrive');
    const cue = makeGem(rng, inv, 'cue', 8, 3, 'cue_cut_to_black');
    inv.items.push(frame, lens, cue);

    const startScrip = inv.currencies.scrip;
    const startTape = inv.currencies.tape;

    const insertLens = insertSocketGem(inv, frame.id, lens.id);
    expect(insertLens.ok).toBe(true);
    if (insertLens.ok) {
      expect(insertLens.displacedGem).toBeNull();
      expect(insertLens.synergy).toBeNull();
      expect(inv.currencies.scrip).toBe(startScrip - insertLens.cost.scrip);
      expect(inv.currencies.tape).toBe(startTape - insertLens.cost.tape);
    }

    const insertCue = insertSocketGem(inv, frame.id, cue.id);
    expect(insertCue.ok).toBe(true);
    if (insertCue.ok) {
      expect(insertCue.synergy?.id).toBe('eclipse_burn');
    }
    expect(frame.sockets?.lens?.id).toBe(lens.id);
    expect(frame.sockets?.cue?.id).toBe(cue.id);
    expect(inv.items.map((x) => x.id)).toEqual([frame.id]);

    const scripBeforeExtract = inv.currencies.scrip;
    const tapeBeforeExtract = inv.currencies.tape;
    const extractRes = extractSocketGem(inv, frame.id, 'lens');
    expect(extractRes.ok).toBe(true);
    if (extractRes.ok) {
      expect(extractRes.extractedGem.id).toBe(lens.id);
      expect(extractRes.synergy).toBeNull();
      expect(inv.currencies.scrip).toBe(scripBeforeExtract - extractRes.cost.scrip);
      expect(inv.currencies.tape).toBe(tapeBeforeExtract - extractRes.cost.tape);
    }
    expect(frame.sockets?.lens).toBeNull();
    expect(frame.sockets?.cue?.id).toBe(cue.id);
    expect(inv.items.some((x) => x.id === lens.id)).toBe(true);
  });

  test('displaces an existing gem into the bag even at capacity, and rejects extraction when bag is full', () => {
    const { inv, rng } = makeInventory(23);
    const frame = generateItem(rng, inv, { kind: 'gloves', tier: 5, level: 6 });
    const gemA = makeGem(rng, inv, 'lens', 6, 3, 'lens_industrial_cyan');
    const gemB = makeGem(rng, inv, 'lens', 6, 3, 'lens_monochrome_bleach');
    inv.equipped.gloves = frame;
    inv.items.push(gemA);
    gemA.junk = true;
    expect(insertSocketGem(inv, frame.id, gemA.id).ok).toBe(true);

    // Fill bag to exact capacity with gemB inside.
    inv.items.push(gemB);
    while (inv.items.length < INVENTORY_CAPACITY) {
      inv.items.push(generateItem(rng, inv, { kind: 'boots', tier: 1, level: 1 }));
    }
    expect(inv.items).toHaveLength(INVENTORY_CAPACITY);

    // A legacy overfull bag must never lose a displaced gem or spend the fee.
    const extra = generateItem(rng, inv, { kind: 'boots', tier: 1, level: 1 });
    inv.items.push(extra);
    const before = structuredClone(inv);
    expect(insertSocketGem(inv, frame.id, gemB.id)).toMatchObject({ ok: false, reason: 'inventory_full' });
    expect(inv).toEqual(before);
    inv.items.pop();

    const swapRes = insertSocketGem(inv, frame.id, gemB.id);
    expect(swapRes.ok).toBe(true);
    if (swapRes.ok) {
      expect(swapRes.displacedGem?.id).toBe(gemA.id);
    }
    expect(frame.sockets?.lens?.id).toBe(gemB.id);
    expect(inv.items).toHaveLength(INVENTORY_CAPACITY);
    expect(inv.items.some((x) => x.id === gemA.id)).toBe(true);
    expect(gemA.junk).toBe(false);

    // Bag is still at capacity, so extracting gemB fails atomically without spending currency.
    const scripBefore = inv.currencies.scrip;
    const extractFull = extractSocketGem(inv, frame.id, 'lens');
    expect(extractFull).toEqual({ ok: false, reason: 'inventory_full', cost: null });
    expect(inv.currencies.scrip).toBe(scripBefore);
    expect(frame.sockets?.lens?.id).toBe(gemB.id);
  });

  test('enforces locked-item protection on frame, incoming gem, and socketed gem', () => {
    const { inv, rng } = makeInventory(31);
    const frame = generateItem(rng, inv, { kind: 'lanyard', tier: 5, level: 7 });
    const lens1 = makeGem(rng, inv, 'lens', 7, 3, 'lens_chromatic_shearing');
    const lens2 = makeGem(rng, inv, 'lens', 7, 3, 'lens_sodium_overdrive');
    inv.equipped.lanyard = frame;
    inv.items.push(lens1, lens2);

    // Locked frame blocks insertion.
    frame.locked = true;
    const scrip0 = inv.currencies.scrip;
    expect(insertSocketGem(inv, frame.id, lens1.id)).toEqual({
      ok: false,
      reason: 'frame_locked',
      cost: null,
    });
    expect(inv.currencies.scrip).toBe(scrip0);

    // Locked incoming gem blocks insertion.
    frame.locked = false;
    lens1.locked = true;
    expect(insertSocketGem(inv, frame.id, lens1.id)).toEqual({
      ok: false,
      reason: 'gem_locked',
      cost: null,
    });
    expect(inv.currencies.scrip).toBe(scrip0);

    // Unlock and insert lens1, then lock lens1 inside socket.
    lens1.locked = false;
    expect(insertSocketGem(inv, frame.id, lens1.id).ok).toBe(true);
    lens1.locked = true;

    const scrip1 = inv.currencies.scrip;
    expect(insertSocketGem(inv, frame.id, lens2.id)).toEqual({
      ok: false,
      reason: 'existing_gem_locked',
      cost: null,
    });
    expect(extractSocketGem(inv, frame.id, 'lens')).toEqual({
      ok: false,
      reason: 'gem_locked',
      cost: null,
    });
    expect(inv.currencies.scrip).toBe(scrip1);

    // Unlock gem, lock frame -> extract blocked.
    lens1.locked = false;
    frame.locked = true;
    expect(extractSocketGem(inv, frame.id, 'lens')).toEqual({
      ok: false,
      reason: 'frame_locked',
      cost: null,
    });
    expect(inv.currencies.scrip).toBe(scrip1);
  });

  test('rejects frames without sockets, non-gem items, allowReplace=false, and insufficient currency', () => {
    const { inv, rng } = makeInventory(37, { scrip: 5, tape: 0, redactions: 0 });
    const t3 = generateItem(rng, inv, { kind: 'boots', tier: 3, level: 4 });
    const t5 = generateItem(rng, inv, { kind: 'boots', tier: 5, level: 4 });
    const notAGem = generateItem(rng, inv, { kind: 'head', tier: 2, level: 4 });
    const cue1 = makeGem(rng, inv, 'cue', 4, 3, 'cue_budget_cut');
    const cue2 = makeGem(rng, inv, 'cue', 4, 3, 'cue_second_take');
    inv.items.push(t3, t5, notAGem, cue1, cue2);

    expect(hasSocketSupport(t3)).toBe(false);
    expect(hasSocketSupport(t5)).toBe(true);
    expect(insertSocketGem(inv, t3.id, cue1.id)).toEqual({ ok: false, reason: 'no_sockets', cost: null });
    expect(insertSocketGem(inv, t5.id, notAGem.id)).toEqual({
      ok: false,
      reason: 'invalid_gem',
      cost: null,
    });

    const brokeRes = insertSocketGem(inv, t5.id, cue1.id);
    expect(brokeRes.ok).toBe(false);
    if (!brokeRes.ok) {
      expect(brokeRes.reason).toBe('insufficient_currencies');
      expect(brokeRes.cost).not.toBeNull();
    }

    inv.currencies.scrip = 500;
    inv.currencies.tape = 20;
    expect(insertSocketGem(inv, t5.id, cue1.id).ok).toBe(true);
    expect(insertSocketGem(inv, t5.id, cue2.id, { allowReplace: false })).toEqual({
      ok: false,
      reason: 'socket_occupied',
      cost: null,
    });
    expect(extractSocketGem(inv, t5.id, 'lens')).toEqual({
      ok: false,
      reason: 'socket_empty',
      cost: null,
    });
  });
});

describe('Lens + Cue pair synergy resolution', () => {
  test('defines unique deterministic synergies for all 16 Lens x Cue pairs', () => {
    expect(SOCKET_PAIR_SYNERGIES).toHaveLength(16);
    const ids = new Set(SOCKET_PAIR_SYNERGIES.map((s) => s.id));
    expect(ids.size).toBe(16);

    for (const lens of LENS_EFFECT_IDS) {
      for (const cue of CUE_EFFECT_IDS) {
        const syn = resolvePairSynergy(lens, cue);
        expect(syn).not.toBeNull();
        expect(syn?.lens).toBe(lens);
        expect(syn?.cue).toBe(cue);
      }
    }
    expect(resolvePairSynergy('sodium_overdrive', null)).toBeNull();
  });

  test('resolves signature pair bonuses on equipped frames and deduplicates identical pairs', () => {
    const { inv, rng } = makeInventory(41);
    const weapon = generateItem(rng, inv, { kind: 'weapon', tier: 5, level: 10 });
    const head = generateItem(rng, inv, { kind: 'head', tier: 5, level: 10 });
    const chest = generateItem(rng, inv, { kind: 'chest', tier: 5, level: 10 });

    const lensA = makeGem(rng, inv, 'lens', 10, 3, 'lens_chromatic_shearing');
    const cueA = makeGem(rng, inv, 'cue', 10, 3, 'cue_second_take');
    const lensB = makeGem(rng, inv, 'lens', 10, 3, 'lens_chromatic_shearing');
    const cueB = makeGem(rng, inv, 'cue', 10, 3, 'cue_second_take');
    const lensC = makeGem(rng, inv, 'lens', 10, 3, 'lens_industrial_cyan');
    const cueC = makeGem(rng, inv, 'cue', 10, 3, 'cue_missed_mark');

    weapon.sockets = { lens: lensA, cue: cueA };
    head.sockets = { lens: lensB, cue: cueB }; // Duplicate pair across head should deduplicate.
    chest.sockets = { lens: lensC, cue: cueC };

    inv.equipped.weapon = weapon;
    inv.equipped.head = head;
    inv.equipped.chest = chest;

    expect(resolveFramePairSynergy(weapon)?.id).toBe('double_exposure');
    expect(resolveFramePairSynergy(weapon)?.grade).toBe('signature');
    expect(resolveFramePairSynergy(chest)?.id).toBe('cyan_ghost');

    const equippedSynergies = resolveEquippedPairSynergies(inv.equipped);
    expect(equippedSynergies.synergies.map((s) => s.id)).toEqual(['double_exposure', 'cyan_ghost']);
    expect(equippedSynergies.stats.attackSpeedPct).toBe(12);
    expect(equippedSynergies.stats.moveSpeedPct).toBe(10);
    expect(equippedSynergies.extra.overcritDamagePct).toBe(20);
    expect(equippedSynergies.extra.energyRegenPct).toBe(10);

    const frameProfile = resolveFrameSocketProfile(weapon);
    expect(frameProfile.synergies.map((s) => s.id)).toEqual(['double_exposure']);
    expect(frameProfile.multiHitCount).toBe(3);
  });
});

describe('Rig Calibration 0-15 defense scaling and Dubbing affix rerolls', () => {
  test('scales base armor by +150 and max shield by +300 from level 0 to level 15', () => {
    const lv0 = computeRigCalibrationDefense(0, 20, 50);
    expect(lv0).toEqual({
      calibration: 0,
      bonusArmor: 0,
      bonusMaxShield: 0,
      totalArmor: 20,
      totalMaxShield: 50,
    });

    const lv15 = computeRigCalibrationDefense(15, 20, 50);
    expect(lv15).toEqual({
      calibration: 15,
      bonusArmor: 150,
      bonusMaxShield: 300,
      totalArmor: 170,
      totalMaxShield: 350,
    });
  });

  test('rerolls affixes deterministically with seed 42, consumes 1 dubbing, and respects lock protection', () => {
    const makePair = () => {
      const { inv, rng } = makeInventory(42);
      const item = generateItem(rng, inv, { kind: 'weapon', tier: 3, level: 8, weaponClass: 'halberd' });
      const consumables = CraftingConsumablesSchema.parse({ dubbing: 3 });
      return { rng, item, consumables };
    };

    const run1 = makePair();
    const run2 = makePair();
    const prevId1 = run1.item.affixes[0]?.id;

    const r1 = rerollAffixWithDubbing(run1.rng, run1.item, 0, run1.consumables);
    const r2 = rerollAffixWithDubbing(run2.rng, run2.item, 0, run2.consumables);

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    if (r1.ok && r2.ok) {
      expect(r1.newAffix).toEqual(r2.newAffix);
      expect(r1.newAffix.id).not.toBe(prevId1);
      expect(r1.remainingDubbing).toBe(2);
    }

    // Locked item refuses dubbing reroll without consuming dubbing.
    run1.item.locked = true;
    const lockedRes = rerollAffixWithDubbing(run1.rng, run1.item, 0, run1.consumables);
    expect(lockedRes).toEqual({ ok: false, reason: 'item_locked', remainingDubbing: 2 });

    // Zero dubbing refuses reroll.
    run1.item.locked = false;
    run1.consumables.dubbing = 0;
    const emptyRes = rerollAffixWithDubbing(run1.rng, run1.item, 0, run1.consumables);
    expect(emptyRes).toEqual({ ok: false, reason: 'insufficient_dubbing', remainingDubbing: 0 });
  });
});

describe('Tier 6 Paradox affix generation, friction gating & double-edged modifiers', () => {
  test('validates Paradox catalog specs and blocks Tier 6 Paradox generation at friction 0', () => {
    for (const spec of PARADOX_AFFIX_CATALOG) {
      expect(ParadoxAffixSpecSchema.safeParse(spec).success).toBe(true);
    }
    expect(isParadoxFrictionEligible(0)).toBe(false);
    expect(isParadoxFrictionEligible(1)).toBe(true);
    expect(paradoxFrictionScale(0)).toBe(0);
    expect(paradoxFrictionScale(100)).toBe(1.5);

    const { inv, rng } = makeInventory(77);
    expect(
      generateParadoxAffixes(rng, { kind: 'weapon', weaponClass: 'rifle', level: 25, friction: 0 }),
    ).toEqual([]);
    expect(generateTier6ParadoxItem(rng, inv, { kind: 'weapon', level: 25, friction: 0 })).toEqual({
      ok: false,
      reason: 'friction_required',
    });
  });

  test('generates deterministic Tier 6 Paradox items with dual sockets when friction > 0', () => {
    const build = (seed: number) => {
      const { inv, rng } = makeInventory(seed);
      return generateTier6ParadoxItem(rng, inv, {
        kind: 'weapon',
        weaponClass: 'rifle',
        level: 25,
        friction: 60,
        guaranteedParadoxId: 'overcapped_singularity',
      });
    };

    const a = build(101);
    const b = build(101);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    if (a.ok && b.ok) {
      expect(a.item).toEqual(b.item);
      expect(a.item.tier).toBe(6);
      expect(a.item.sockets).toEqual({ lens: null, cue: null });
      expect(a.paradoxAffixes.some((af) => af.id === 'overcapped_singularity' && af.paradox)).toBe(true);
      expect(a.doubleEdgedModifiers.every((m) => m.active)).toBe(true);
    }
  });

  test('gates double-edged Paradox modifiers strictly on Friction thresholds and scales downsides', () => {
    const { inv, rng } = makeInventory(55);
    const helm: Item = {
      ...generateItem(rng, inv, { kind: 'head', tier: 6, level: 25, friction: 80 }),
      affixes: [
        createParadoxAffix('overcapped_singularity', 133), // minFriction: 1, +damageTakenPct
        createParadoxAffix('temporal_breach', 30), // minFriction: 15, -energyRegenPct
      ],
    };
    const boots: Item = {
      ...generateItem(rng, inv, { kind: 'boots', tier: 6, level: 25, friction: 80 }),
      affixes: [
        createParadoxAffix('redacted_plating', 14), // minFriction: 40, -moveSpeedPct, breaks resist cap
      ],
    };
    inv.equipped.head = helm;
    inv.equipped.boots = boots;

    // Friction 0: all paradox double-edged modifiers dormant.
    const f0 = resolveEquippedParadoxProfile(inv.equipped, 0);
    expect(f0.active).toBe(false);
    expect(f0.breaksCritCap).toBe(false);
    expect(f0.breaksCooldownCap).toBe(false);
    expect(f0.breaksResistCap).toBe(false);
    expect(f0.downsides).toEqual({
      armor: 0,
      retention: 0,
      moveSpeedPct: 0,
      energyRegenPct: 0,
      damageTakenPct: 0,
      selfDamagePctOnCrit: 0,
    });

    // Friction 10: only overcapped_singularity (minFriction 1) activates.
    const f10 = resolveEquippedParadoxProfile(inv.equipped, 10);
    expect(f10.active).toBe(true);
    expect(f10.breaksCritCap).toBe(true);
    expect(f10.breaksCooldownCap).toBe(false);
    expect(f10.breaksResistCap).toBe(false);
    expect(f10.downsides.damageTakenPct).toBeGreaterThan(0);
    expect(f10.downsides.energyRegenPct).toBe(0);

    // Friction 60: all three activate and penalties scale higher than at friction 10.
    const f60 = resolveEquippedParadoxProfile(inv.equipped, 60);
    expect(f60.breaksCritCap).toBe(true);
    expect(f60.breaksCooldownCap).toBe(true);
    expect(f60.breaksResistCap).toBe(true);
    expect(f60.downsides.damageTakenPct).toBeGreaterThan(f10.downsides.damageTakenPct);
    expect(f60.downsides.energyRegenPct).toBeLessThan(0);
    expect(f60.downsides.moveSpeedPct).toBeLessThan(0);
  });

  test('Overcapped Singularity breaks 100% crit cap (145%) and triggers deterministic overcrit cascade', () => {
    const { inv, rng } = makeInventory(64);
    const weapon = generateItem(rng, inv, {
      kind: 'weapon',
      weaponClass: 'rifle',
      tier: 6,
      level: 25,
      friction: 50,
    });
    weapon.affixes = [createParadoxAffix('overcapped_singularity', 133)]; // 12 base + 133 = 145% crit chance!
    inv.equipped.weapon = weapon;

    // Without crit cap break, crit chance clamps at 100%.
    expect(evaluateEffectiveCritChancePct({ critPct: 133 }, false)).toBe(NORMAL_CRIT_CHANCE_CAP_PCT);
    expect(evaluateEffectiveCooldownPct({ cooldownPct: 80 }, false)).toBe(NORMAL_COOLDOWN_CAP_PCT);
    expect(evaluateEffectiveCooldownPct({ cooldownPct: 80 }, true)).toBe(80);
    expect(evaluateEffectiveCooldownPct({ cooldownPct: 95 }, true)).toBe(PARADOX_COOLDOWN_CAP_PCT);

    // With friction > 0, Overcapped Singularity breaks the 100% cap -> 145% effective crit chance.
    const evalActive = evaluateParadoxCombatStats(sheet(inv.equipped), inv.equipped, 50);
    expect(evalActive.effectiveCritChancePct).toBe(145);
    expect(evalActive.effectiveCritChancePct).toBeGreaterThan(NORMAL_CRIT_CHANCE_CAP_PCT);
    expect(evalActive.effectiveCritChancePct).toBeLessThanOrEqual(PARADOX_CRIT_CHANCE_CAP_PCT);
    expect(evalActive.critChanceCapped).toBe(false);

    // Deterministic overcrit cascade calculation at 145% crit, 2.0x crit multiplier, 100 base damage.
    const det = computeOvercritCascade(100, evalActive.effectiveCritChancePct, 2.0);
    expect(det.guaranteedCritTiers).toBe(1);
    expect(det.excessCritChancePct).toBe(45);
    expect(det.isOvercrit).toBe(true);
    expect(det.cascadeMultiplier).toBe(2.0);
    expect(det.finalDamage).toBe(200);
    expect(det.expectedDamage).toBe(245); // 0.55 * 200 + 0.45 * 300 = 245

    // Seeded roll cascade triggers tier-2 overcrit (300 damage) deterministically when roll < 45%.
    let sawTier2 = false;
    let sawTier1 = false;
    const rollRng = createRng(42);
    for (let i = 0; i < 30; i++) {
      const hit = computeOvercritCascade(100, 145, 2.0, rollRng);
      if (hit.triggeredTiers === 2) {
        sawTier2 = true;
        expect(hit.cascadeMultiplier).toBe(3.0);
        expect(hit.finalDamage).toBe(300);
      } else if (hit.triggeredTiers === 1) {
        sawTier1 = true;
        expect(hit.finalDamage).toBe(200);
      }
    }
    expect(sawTier2).toBe(true);
    expect(sawTier1).toBe(true);

    // At friction 0, crit cap override is dormant and clamps back to 100%.
    const evalDormant = evaluateParadoxCombatStats(sheet(inv.equipped), inv.equipped, 0);
    expect(evalDormant.effectiveCritChancePct).toBe(NORMAL_CRIT_CHANCE_CAP_PCT);
    expect(evalDormant.critChanceCapped).toBe(true);
  });
});
