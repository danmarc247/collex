import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  calibrateItemAtOutpost,
  calibrationStatMultiplier,
  canAffordOutpostCalibration,
  OUTPOST04_MAX_CALIBRATION,
  outpostCalibrationPipScripCost,
  outpostCalibrationRangeScripCost,
  outpostCalibrationSchedule,
  outpostItemEconomy,
  previewOutpostCalibration,
  scaleStatsForCalibration,
  validateScripBalance,
} from '../../../src/sim/economy/outpost';
import { starterInventory } from '../../../src/sim/items/drops';
import {
  ARMOR_AND_LANYARD_SLOTS,
  applyCooldownReduction,
  COOLDOWN_REDUCTION_CAP_PCT,
  computeSector1GearSummary,
  createGuaranteedUpgradeDrop,
  createSector1LootPacer,
  gearPowerScore,
  makeLanyardWithOverclockCircuit,
  makeSector1GearItem,
  OVERCLOCK_CIRCUIT_AFFIX_ID,
  RESIST_CAP_PCT,
  RESIST_KINDS,
  resolveSector1EncounterDrop,
  SECTOR1_GEAR_TEMPLATES,
  SECTOR1_LOOT_PACING,
  SECTOR1_TIER_GRADES,
  SECTOR1_TIERS,
} from '../../../src/sim/items/gear';
import { makeGem, makePropBrick } from '../../../src/sim/items/generate';
import { equip } from '../../../src/sim/items/inventory';
import { type InventoryState, WEAPON_CLASSES } from '../../../src/sim/items/types';
import {
  applyBatonLightHit,
  BATON_STATIC_DEBT_MAX_STACKS,
  computeRifleStillBonus,
  createWeaponSimState,
  getComboTimings,
  isTargetInWeaponArc,
  listSector1WeaponClasses,
  RIFLE_STILL_CRIT_THRESHOLD_STEPS,
  resolveHalberdSweep,
  resolveProptoolFloodlight,
  resolveRifleShot,
  resolveShotgunSpread,
  SECTOR1_WEAPONS,
  startWeaponAttack,
  stepWeaponCombo,
  triggerBatonHeavyDischarge,
  WEAPON_FIXED_STEP_S,
} from '../../../src/sim/items/weapons';
import { createRng } from '../../../src/sim/rng';

function emptyInv(scrip = 0): InventoryState {
  return {
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: 2,
    currencies: { scrip, tape: 0, redactions: 0 },
    nextId: 1,
  };
}

describe('Sector 01 pure-sim module purity', () => {
  const ownedSimFiles = ['src/sim/items/weapons.ts', 'src/sim/items/gear.ts', 'src/sim/economy/outpost.ts'];

  it('contains zero Three.js, DOM, Math.random, or wall-clock calls', () => {
    for (const relPath of ownedSimFiles) {
      const source = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      expect(source).not.toMatch(/from\s+['"]three/);
      expect(source).not.toMatch(/\b(window|document|HTMLElement|navigator)\b/);
      expect(source).not.toMatch(/\bMath\.random\s*\(/);
      expect(source).not.toMatch(/\b(Date\.now|performance\.now)\s*\(/);
    }
  });
});

describe('Sector 01 Weapon Classes (src/sim/items/weapons.ts)', () => {
  it('defines all five Sector 01 weapon classes with 3-hit combo timings and fixed 1/60 s step', () => {
    expect(WEAPON_FIXED_STEP_S).toBe(1 / 60);
    expect(listSector1WeaponClasses()).toEqual(WEAPON_CLASSES);

    for (const wc of WEAPON_CLASSES) {
      const def = SECTOR1_WEAPONS[wc];
      expect(def.weaponClass).toBe(wc);
      expect(def.baseDamage).toBeGreaterThan(0);
      expect(def.combo).toHaveLength(3);
      for (const idx of [0, 1, 2] as const) {
        const timing = getComboTimings(wc, idx);
        expect(timing.windupSteps).toBeGreaterThan(0);
        expect(timing.activeSteps).toBeGreaterThan(0);
        expect(timing.recoverSteps).toBeGreaterThan(0);
        expect(timing.totalSteps).toBe(timing.windupSteps + timing.activeSteps + timing.recoverSteps);
        expect(timing.durationS).toBeCloseTo(timing.totalSteps / 60, 8);
      }
    }
  });

  it('advances 3-hit combo deterministically through fixed-step windup/active/recover windows', () => {
    const a = createWeaponSimState('halberd');
    const b = createWeaponSimState('halberd');

    let hitsA = 0;
    let hitsB = 0;
    const combosSeen: number[] = [];

    for (let stepIdx = 0; stepIdx < 160; stepIdx++) {
      const input = { moving: false, attackKind: 'light' as const, aimAngle: 0 };
      const ra = stepWeaponCombo(a, input);
      const rb = stepWeaponCombo(b, input);
      expect(ra).toEqual(rb);
      if (ra.activeHitTriggered) {
        hitsA += 1;
        hitsB += 1;
        combosSeen.push(ra.comboIndex);
      }
    }

    expect(hitsA).toBe(hitsB);
    expect(hitsA).toBeGreaterThanOrEqual(3);
    expect(combosSeen.slice(0, 3)).toEqual([0, 1, 2]);
  });

  it('Halberd executes wide 120-degree+ sweep with deterministic damage and stagger at seed 7', () => {
    const enemies = [
      { id: 1, x: 0, z: 2.0 }, // directly ahead (+z)
      { id: 2, x: 1.7, z: 1.2 }, // ~55 deg off-axis (within 120 deg & 150 deg arc)
      { id: 3, x: -1.7, z: 1.2 }, // ~-55 deg off-axis (within 120 deg & 150 deg arc)
      { id: 4, x: 0, z: -2.0 }, // directly behind (outside combo 0 forward arc)
      { id: 5, x: 0, z: 5.0 }, // out of range
    ];

    const resA = resolveHalberdSweep({ seed: 7, attackAngle: 0, comboIndex: 0, enemies });
    const resB = resolveHalberdSweep({ seed: 7, attackAngle: 0, comboIndex: 0, enemies });

    expect(resA).toEqual(resB);
    expect(resA.arcDeg).toBeGreaterThanOrEqual(120);
    expect(resA.hits.map((h) => h.targetId)).toEqual([1, 2, 3]);
    for (const hit of resA.hits) {
      expect(hit.damage).toBeGreaterThan(0);
      expect(hit.staggerApplied).toBeGreaterThan(0);
      expect(hit.staggerFrames).toBeGreaterThan(0);
    }

    // 60 degrees off-axis must be inside a 120-degree forward arc.
    expect(
      isTargetInWeaponArc(
        0,
        0,
        0,
        (120 * Math.PI) / 180,
        3.0,
        Math.sin(Math.PI / 3) * 2,
        Math.cos(Math.PI / 3) * 2,
      ),
    ).toBe(true);
  });

  it('Arc-Baton accumulates 3 Static Debt stacks on light hits and discharges shock on heavy attack', () => {
    const state = createWeaponSimState('baton');
    expect(state.staticDebtStacks).toBe(0);

    let totalLightShock = 0;
    for (let i = 0; i < 3; i++) {
      expect(startWeaponAttack(state, 'light')).toBe(true);
      // Fast-forward through the attack
      while (state.phase !== 'idle') {
        stepWeaponCombo(state, { moving: false });
      }
      const lightRes = applyBatonLightHit(state);
      totalLightShock += lightRes.shockBuildupAdded;
      expect(lightRes.stacks).toBe(i + 1);
    }

    expect(state.staticDebtStacks).toBe(BATON_STATIC_DEBT_MAX_STACKS);

    expect(startWeaponAttack(state, 'heavy')).toBe(true);
    const discharge = triggerBatonHeavyDischarge(state, {
      baseDamage: 12,
      targetShockBuildup: totalLightShock,
      targetShockResistPct: 0,
    });

    expect(discharge.discharged).toBe(true);
    expect(discharge.stacksConsumed).toBe(3);
    expect(discharge.bonusDamage).toBeGreaterThan(0);
    expect(discharge.shockBuildup).toBeGreaterThanOrEqual(100);
    expect(discharge.shockTriggered).toBe(true);
    expect(state.staticDebtStacks).toBe(0);
    expect(state.staticDebtCharge).toBe(0);
  });

  it('Rail-Rifle grants +50% stationary bonus to damage and crit multiplier after >= 30 still steps', () => {
    const movingBonus = computeRifleStillBonus(RIFLE_STILL_CRIT_THRESHOLD_STEPS - 1);
    expect(movingBonus.active).toBe(false);
    expect(movingBonus.damageMult).toBe(1);
    expect(movingBonus.critMultScale).toBe(1);

    const stillBonus = computeRifleStillBonus(RIFLE_STILL_CRIT_THRESHOLD_STEPS);
    expect(stillBonus.active).toBe(true);
    expect(stillBonus.damageBonusPct).toBe(50);
    expect(stillBonus.critMultBonusPct).toBe(50);

    const unstillShot = resolveRifleShot({
      baseDamage: 40,
      baseCritMult: 2.0,
      stillSteps: 10,
      isCrit: true,
    });
    const stillShot = resolveRifleShot({
      baseDamage: 40,
      baseCritMult: 2.0,
      stillSteps: 30,
      isCrit: true,
    });

    expect(unstillShot.stillBonusActive).toBe(false);
    expect(unstillShot.effectiveDamage).toBe(40);
    expect(unstillShot.effectiveCritMult).toBe(2.0);
    expect(unstillShot.finalDamage).toBe(80);

    expect(stillShot.stillBonusActive).toBe(true);
    expect(stillShot.effectiveDamage).toBe(60); // 40 * 1.5 (+50%)
    expect(stillShot.effectiveCritMult).toBe(3.0); // 2.0 * 1.5 (+50%)
    expect(stillShot.finalDamage).toBe(180);

    // Moving resets stillSteps in fixed-step weapon simulation.
    const rifleState = createWeaponSimState('rifle');
    for (let i = 0; i < 30; i++) stepWeaponCombo(rifleState, { moving: false });
    expect(rifleState.stillSteps).toBe(30);
    stepWeaponCombo(rifleState, { moving: true });
    expect(rifleState.stillSteps).toBe(0);
  });

  it('Pneumatic Cannon point-blank stagger and Rigged Floodlight blind/paint mechanics resolve cleanly', () => {
    const close = resolveShotgunSpread({ distance: 1.8, pelletsHit: 9 });
    const far = resolveShotgunSpread({ distance: 6.5, pelletsHit: 9 });
    expect(close.pointBlank).toBe(true);
    expect(far.pointBlank).toBe(false);
    expect(close.damage).toBeGreaterThan(far.damage);
    expect(close.stagger).toBeGreaterThan(far.stagger);

    const blindHit1 = resolveProptoolFloodlight({ distance: 3.0, inCone: true, comboIndex: 0 });
    const blindHit2 = resolveProptoolFloodlight({
      distance: 3.0,
      inCone: true,
      comboIndex: 2,
      existingBlindBuildup: blindHit1.blindBuildup,
    });
    expect(blindHit1.hit).toBe(true);
    expect(blindHit1.paintRadius).toBeGreaterThan(0);
    expect(blindHit2.blinded).toBe(true);
    expect(blindHit2.blindSteps).toBeGreaterThan(0);
  });
});

describe('Tier 1-3 Armor, Lanyards, Resists & Contraband Pacing (src/sim/items/gear.ts)', () => {
  it('covers Tiers 1-3 (Scrap, Outpost, Contraband) across all 5 armor/lanyard slots', () => {
    expect(SECTOR1_TIER_GRADES).toEqual({
      1: 'Scrap-Grade',
      2: 'Outpost-Grade',
      3: 'Contraband-Grade',
    });

    for (const tier of SECTOR1_TIERS) {
      for (const slot of ARMOR_AND_LANYARD_SLOTS) {
        const matches = SECTOR1_GEAR_TEMPLATES.filter((t) => t.tier === tier && t.slot === slot);
        expect(matches.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('Equipping Tier 2 Chest ("Outpost Rig") increases armor by 15 and poison resistance by 25%', () => {
    const inv = emptyInv();
    const before = computeSector1GearSummary(inv.equipped);
    expect(before.stats.armor ?? 0).toBe(0);
    expect(before.resists.poison).toBe(0);

    const outpostRig = makeSector1GearItem(inv, 'outpost_rig', 1);
    expect(outpostRig.name).toBe('Outpost Rig');
    expect(outpostRig.tier).toBe(2);
    expect(outpostRig.kind).toBe('chest');

    inv.items.push(outpostRig);
    expect(equip(inv, outpostRig.id)).toBe(true);

    const after = computeSector1GearSummary(inv.equipped);
    expect((after.stats.armor ?? 0) - (before.stats.armor ?? 0)).toBe(15);
    expect(after.resists.poison - before.resists.poison).toBe(25);
  });

  it('Tier 2 lanyard with Overclock Circuit affix reduces stim/active skill cooldown by 15%', () => {
    const inv = emptyInv();
    const lanyard = makeLanyardWithOverclockCircuit(inv, 2, 1);
    expect(lanyard.kind).toBe('lanyard');
    expect(lanyard.tier).toBe(2);
    expect(lanyard.affixes.some((a) => a.id === OVERCLOCK_CIRCUIT_AFFIX_ID && a.value === 15)).toBe(true);

    inv.items.push(lanyard);
    expect(equip(inv, lanyard.id)).toBe(true);

    const summary = computeSector1GearSummary(inv.equipped);
    expect(summary.cooldownReductionPct).toBe(15);
    expect(applyCooldownReduction(100, summary.cooldownReductionPct)).toBe(85);
    expect(applyCooldownReduction(60, summary.cooldownReductionPct)).toBe(51);
  });

  it('caps defensive resistances at 75% and cooldown reduction at 60%', () => {
    const inv = emptyInv();
    // Equip full Contraband gear (plus extra poison resist check)
    const head = makeSector1GearItem(inv, 'contraband_goggles', 1);
    const chest = makeSector1GearItem(inv, 'contraband_carapace', 1);
    const gloves = makeSector1GearItem(inv, 'contraband_gauntlets', 1);
    const boots = makeSector1GearItem(inv, 'contraband_greaves', 1);
    const lanyard = makeSector1GearItem(inv, 'contraband_lanyard', 1, [
      { id: 'cooldown_refund', stat: 'cooldownPct', value: 70, paradox: false },
    ]);

    inv.equipped.head = head;
    inv.equipped.chest = chest;
    inv.equipped.gloves = gloves;
    inv.equipped.boots = boots;
    inv.equipped.lanyard = lanyard;

    const summary = computeSector1GearSummary(inv.equipped);
    for (const kind of RESIST_KINDS) {
      expect(summary.resists[kind]).toBeLessThanOrEqual(RESIST_CAP_PCT);
      expect(summary.resists[kind]).toBeGreaterThanOrEqual(0);
    }
    // Raw poison = 30 (chest) + 25 (boots) + 15 (lanyard) = 70 (under cap);
    // Raw shock = 20 + 28 + 18 + 22 = 88 -> capped to 75.
    expect(summary.rawResists.shock).toBeGreaterThan(RESIST_CAP_PCT);
    expect(summary.resists.shock).toBe(RESIST_CAP_PCT);

    expect(summary.cooldownReductionPct).toBe(COOLDOWN_REDUCTION_CAP_PCT);
    expect(applyCooldownReduction(100, 95)).toBe(40);
  });

  it('Elite Sector 01 encounter at seed 7 drops guaranteed Tier 3 Contraband item', () => {
    const invA = starterInventory(createRng(7));
    const invB = starterInventory(createRng(7));
    const pacerA = createSector1LootPacer(7);
    const pacerB = createSector1LootPacer(7);

    const dropA = resolveSector1EncounterDrop(pacerA, invA, { elite: true, level: 2 });
    const dropB = resolveSector1EncounterDrop(pacerB, invB, { elite: true, level: 2 });

    expect(dropA).toEqual(dropB);
    expect(dropA.dropped).toBe(true);
    expect(dropA.isContraband).toBe(true);
    expect(dropA.tierGrade).toBe('Contraband-Grade');
    expect(dropA.item?.tier).toBe(3);
  });

  it('Sector 01 run pacing guarantees at least 3 gear slot upgrades across arbitrary seeds', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const inv = starterInventory(createRng(seed));
        const pacer = createSector1LootPacer(seed);

        for (let i = 0; i < SECTOR1_LOOT_PACING.standardRunEncounters; i++) {
          const res = resolveSector1EncounterDrop(pacer, inv, {
            elite: i === SECTOR1_LOOT_PACING.standardRunEncounters - 1,
            level: 1 + Math.floor(i / 2),
          });
          if (res.item) {
            const slot = res.item.kind as keyof InventoryState['equipped'];
            if (gearPowerScore(res.item) > gearPowerScore(inv.equipped[slot])) {
              inv.items.push(res.item);
              equip(inv, res.item.id);
            }
          }
        }

        expect(pacer.upgradesGranted).toBeGreaterThanOrEqual(SECTOR1_LOOT_PACING.minUpgradesPerRun);
        expect(pacer.contrabandDrops).toBeGreaterThanOrEqual(1);
      }),
      { numRuns: 50 },
    );
  });

  it('createGuaranteedUpgradeDrop always produces a strictly stronger item for its slot', () => {
    const rng = createRng(42);
    const inv = starterInventory(rng);
    const initialWeaponScore = gearPowerScore(inv.equipped.weapon);

    const weaponUpgrade = createGuaranteedUpgradeDrop(rng, inv, { slot: 'weapon', level: 2 });
    expect(weaponUpgrade.kind).toBe('weapon');
    expect(gearPowerScore(weaponUpgrade)).toBeGreaterThan(initialWeaponScore);

    const armorUpgrade = createGuaranteedUpgradeDrop(rng, inv, { tier: 2, level: 2 });
    expect(armorUpgrade.kind).not.toBe('weapon');
    expect(armorUpgrade.tier).toBe(2);
  });
});

describe('Outpost-04 Calibration Economy (src/sim/economy/outpost.ts)', () => {
  it('defines strictly increasing scrip cost curve across pips 0..14 -> 1..15', () => {
    const schedule = outpostCalibrationSchedule(1, 1);
    expect(schedule).toHaveLength(OUTPOST04_MAX_CALIBRATION);

    for (let i = 0; i < schedule.length; i++) {
      const entry = schedule[i];
      expect(entry?.fromPip).toBe(i);
      expect(entry?.toPip).toBe(i + 1);
      expect(entry?.scripCost).toBeGreaterThan(0);
      expect(entry?.statMultiplier).toBe(calibrationStatMultiplier(i + 1));
      if (i > 0) {
        const prev = schedule[i - 1];
        if (!entry || !prev) throw new Error('expected schedule entry');
        expect(entry.scripCost).toBeGreaterThan(prev.scripCost);
        expect(entry.cumulativeScripCost).toBeGreaterThan(prev.cumulativeScripCost);
      }
    }

    // Higher tier and higher item level cost strictly more scrip.
    expect(outpostCalibrationPipScripCost(0, 1, 2)).toBeGreaterThan(outpostCalibrationPipScripCost(0, 1, 1));
    expect(outpostCalibrationPipScripCost(0, 5, 1)).toBeGreaterThan(outpostCalibrationPipScripCost(0, 1, 1));
    // At max pip 15, upgrading further costs 0 / is disallowed.
    expect(outpostCalibrationPipScripCost(15, 1, 1)).toBe(0);
  });

  it('validates scrip balances and rejects invalid, negative, insufficient, or non-calibratable requests', () => {
    expect(validateScripBalance(100)).toEqual({ ok: true, scrip: 100 });
    expect(validateScripBalance(-1)).toEqual({ ok: false, reason: 'negative_scrip' });
    expect(validateScripBalance(Number.NaN)).toEqual({ ok: false, reason: 'invalid_scrip' });
    expect(validateScripBalance(Number.POSITIVE_INFINITY)).toEqual({ ok: false, reason: 'invalid_scrip' });

    const inv = emptyInv(10);
    const chest = makeSector1GearItem(inv, 'outpost_rig', 1);
    const gem = makeGem(createRng(1), inv, 'lens', 1, 3);
    const brick = makePropBrick(createRng(1), inv, 1);
    inv.items.push(chest, gem, brick);

    // Insufficient scrip leaves state completely unchanged.
    const denied = calibrateItemAtOutpost(inv, chest.id, 1);
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe('insufficient_scrip');
    expect(inv.currencies.scrip).toBe(10);
    expect(chest.calibration).toBe(0);

    // Non-calibratable items (lens, prop brick) are rejected.
    inv.currencies.scrip = 10_000;
    expect(canAffordOutpostCalibration(inv.currencies, gem, 1).reason).toBe('not_calibratable');
    expect(canAffordOutpostCalibration(inv.currencies, brick, 1).reason).toBe('not_calibratable');

    // Missing item & invalid pip counts are rejected.
    expect(calibrateItemAtOutpost(inv, 9999, 1).reason).toBe('not_found');
    expect(calibrateItemAtOutpost(inv, chest.id, 0).reason).toBe('invalid_pip_count');
    expect(calibrateItemAtOutpost(inv, chest.id, 16).reason).toBe('max_calibration');
  });

  it('deterministically scales damage/armor/retention per pip across 0..15 and deducts exact scrip', () => {
    const inv = emptyInv(100_000);
    const chest = makeSector1GearItem(inv, 'outpost_rig', 1);
    inv.items.push(chest);
    expect(equip(inv, chest.id)).toBe(true);

    const preview = previewOutpostCalibration(chest, 5);
    expect(preview.currentCalibration).toBe(0);
    expect(preview.targetCalibration).toBe(5);
    expect(preview.beforeMultiplier).toBe(1);
    expect(preview.afterMultiplier).toBe(1.3);
    expect(preview.scripCost).toBe(outpostCalibrationRangeScripCost(0, 5, chest.level, chest.tier));

    // Calibrate step-by-step from 0 -> 15 and verify deterministic +6% scaling per pip.
    let totalSpent = 0;
    const startingScrip = inv.currencies.scrip;
    const baseArmor = chest.stats.armor ?? 0;
    const baseRetention = chest.stats.retention ?? 0;

    for (let pip = 0; pip < OUTPOST04_MAX_CALIBRATION; pip++) {
      const expectedCost = outpostCalibrationPipScripCost(pip, chest.level, chest.tier);
      const res = calibrateItemAtOutpost(inv, chest.id, 1);
      expect(res.ok).toBe(true);
      expect(res.previousCalibration).toBe(pip);
      expect(res.newCalibration).toBe(pip + 1);
      expect(res.scripSpent).toBe(expectedCost);
      totalSpent += expectedCost;

      const expectedMult = Math.round((1 + 0.06 * (pip + 1)) * 10_000) / 10_000;
      expect(res.multiplier).toBe(expectedMult);
      expect(res.scaledStats.armor).toBeCloseTo(baseArmor * expectedMult, 4);
      expect(res.scaledStats.retention).toBeCloseTo(baseRetention * expectedMult, 4);
    }

    expect(chest.calibration).toBe(15);
    expect(inv.currencies.scrip).toBe(startingScrip - totalSpent);
    expect(scaleStatsForCalibration({ damage: 20, critPct: 10 }, 15)).toEqual({
      damage: 38,
      critPct: 10,
    });

    // Attempting pip 16 must fail cleanly with max_calibration.
    const overMax = calibrateItemAtOutpost(inv, chest.id, 1);
    expect(overMax.ok).toBe(false);
    expect(overMax.reason).toBe('max_calibration');
    expect(chest.calibration).toBe(15);

    // Multi-pip calibration equals cumulative single-pip cost.
    const invBatch = emptyInv(100_000);
    const chestBatch = makeSector1GearItem(invBatch, 'outpost_rig', 1);
    invBatch.items.push(chestBatch);
    const batchRes = calibrateItemAtOutpost(invBatch, chestBatch.id, 15);
    expect(batchRes.ok).toBe(true);
    expect(batchRes.scripSpent).toBe(totalSpent);
    expect(batchRes.newCalibration).toBe(15);

    const econ = outpostItemEconomy(chest);
    expect(econ.sellScrip).toBe(chest.value);
    expect(econ.buyScrip).toBeGreaterThan(econ.sellScrip);
    expect(econ.scrapTape).toBeGreaterThan(0);
  });
});
