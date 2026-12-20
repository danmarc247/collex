import { describe, expect, test } from 'vitest';
import {
  applyRarityCeiling,
  BOSS_MILESTONE_IDS,
  capShopTier,
  capShopTierWeights,
  createRarityPacingState,
  gatedTierWeights,
  installmentFromLevel,
  migrateRarityPacingState,
  PITY_THRESHOLD,
  parseRarityPacingState,
  RarityPacingSchema,
  recordBossMilestoneKill,
  recordDropForPity,
  recordSector1MidMilestone,
  resolveCampaignCeiling,
  resolveDropCeiling,
  rollGatedTier,
  serializeRarityPacingState,
  syncCampaignProgress,
  TIER_DESIGNATIONS,
  tierUnlockMask,
  unlockRarityTier,
} from '../../../src/sim/items/rarityPacing';
import { TIER_BASE_WEIGHT, TIERS } from '../../../src/sim/items/tuning';
import type { Tier } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';

describe('Campaign rarity unlock ceiling rules', () => {
  test('installmentFromLevel maps levels to Installments I–V', () => {
    expect(installmentFromLevel(1)).toBe(1);
    expect(installmentFromLevel(6)).toBe(1);
    expect(installmentFromLevel(7)).toBe(2);
    expect(installmentFromLevel(12)).toBe(2);
    expect(installmentFromLevel(13)).toBe(3);
    expect(installmentFromLevel(16)).toBe(3);
    expect(installmentFromLevel(17)).toBe(4);
    expect(installmentFromLevel(22)).toBe(4);
    expect(installmentFromLevel(23)).toBe(5);
    expect(installmentFromLevel(50)).toBe(5);
  });

  test('start of Act I allows only Tiers 1 and 2 on normal mobs across 500 rolls', () => {
    const ctx = { level: 3, elite: false, boss: false, friction: 0 };
    const weights = gatedTierWeights(ctx);
    expect(weights[1]).toBeGreaterThan(0);
    expect(weights[2]).toBeGreaterThan(0);
    expect(weights[3]).toBe(0);
    expect(weights[4]).toBe(0);
    expect(weights[5]).toBe(0);
    expect(weights[6]).toBe(0);

    const rng = createRng(7);
    for (let i = 0; i < 500; i++) {
      const rolled = rollGatedTier(rng, ctx);
      expect(rolled === 1 || rolled === 2).toBe(true);
    }
  });

  test('Installment I elites, Sector 01 boss, and mid-Act I milestone unlock Tier 3 Contraband', () => {
    const eliteWeights = gatedTierWeights({ level: 4, elite: true, friction: 0 });
    expect(eliteWeights[3]).toBeGreaterThan(0);
    expect(eliteWeights[4]).toBe(0);
    expect(eliteWeights[5]).toBe(0);
    expect(eliteWeights[6]).toBe(0);

    const bossWeights = gatedTierWeights({ level: 4, boss: true, friction: 0 });
    expect(bossWeights[3]).toBeGreaterThan(0);
    expect(bossWeights[4]).toBe(0);

    expect(resolveCampaignCeiling({ level: 1 })).toBe(2);
    expect(resolveCampaignCeiling({ level: 4, sector1MidMilestoneCleared: true })).toBe(3);
    expect(resolveCampaignCeiling({ level: 5, sector1BossDefeated: true })).toBe(3);
    expect(resolveCampaignCeiling({ level: 5, bossMilestones: { inst1_capstone: true } })).toBe(3);
  });

  test('Installment II promotes Tier 3 to standard drops and locks Tier 4 to capstone or rare chests', () => {
    const mobWeights = gatedTierWeights({ installment: 2, level: 9, source: 'mob', friction: 0 });
    const eliteWeights = gatedTierWeights({
      installment: 2,
      level: 9,
      elite: true,
      source: 'elite',
      friction: 0,
    });
    expect(mobWeights[3]).toBeGreaterThan(0);
    expect(eliteWeights[3]).toBeGreaterThan(0);
    expect(mobWeights[4]).toBe(0);
    expect(eliteWeights[4]).toBe(0);
    expect(eliteWeights[5]).toBe(0);
    expect(eliteWeights[6]).toBe(0);

    const capstoneWeights = gatedTierWeights({ installment: 2, level: 10, source: 'capstone', friction: 0 });
    const chestWeights = gatedTierWeights({ installment: 2, level: 10, source: 'rare_chest', friction: 0 });
    expect(capstoneWeights[4]).toBeGreaterThan(0);
    expect(chestWeights[4]).toBeGreaterThan(0);
    expect(capstoneWeights[5]).toBe(0);
    expect(capstoneWeights[6]).toBe(0);
  });

  test('Installment III and IV gate Tier 4 to elites/mobs and Tier 5 to III boss or IV+', () => {
    const inst3Elite = gatedTierWeights({
      installment: 3,
      level: 14,
      elite: true,
      source: 'elite',
      friction: 0,
    });
    expect(inst3Elite[4]).toBeGreaterThan(0);
    expect(inst3Elite[5]).toBe(0);
    expect(inst3Elite[6]).toBe(0);

    const inst3Boss = gatedTierWeights({ installment: 3, level: 16, boss: true, friction: 0 });
    expect(inst3Boss[5]).toBeGreaterThan(0);
    expect(inst3Boss[6]).toBe(0);

    const inst4Mob = gatedTierWeights({ installment: 4, level: 19, source: 'mob', friction: 0 });
    expect(inst4Mob[5]).toBeGreaterThan(0);
    expect(inst4Mob[6]).toBe(0);
  });

  test('Tier 6 Unredacted Paradox requires late campaign AND friction > 0 plus finale clear or deep/high-friction Stacks', () => {
    const lockedBeforeFinale = gatedTierWeights({
      level: 24,
      friction: 60,
      actVFinaleCleared: false,
      scene: 'foundry',
    });
    expect(lockedBeforeFinale[6]).toBe(0);

    const lockedShallowStacks = gatedTierWeights({
      level: 24,
      friction: 20,
      actVFinaleCleared: false,
      scene: 'stacks',
      depth: 2,
    });
    expect(lockedShallowStacks[6]).toBe(0);

    const lockedZeroFriction = gatedTierWeights({
      level: 25,
      friction: 0,
      actVFinaleCleared: true,
      scene: 'stacks',
      depth: 8,
    });
    expect(lockedZeroFriction[6]).toBe(0);

    const unlockedFinale = gatedTierWeights({
      level: 23,
      friction: 25,
      actVFinaleCleared: true,
    });
    expect(unlockedFinale[6]).toBeGreaterThan(0);

    const unlockedDeepStacks = gatedTierWeights({
      level: 23,
      friction: 15,
      scene: 'stacks',
      depth: 5,
    });
    expect(unlockedDeepStacks[6]).toBeGreaterThan(0);

    const unlockedHighFrictionStacks = gatedTierWeights({
      level: 23,
      friction: 50,
      scene: 'stacks',
      depth: 1,
    });
    expect(unlockedHighFrictionStacks[6]).toBeGreaterThan(0);
    expect(resolveDropCeiling({ level: 23, friction: 50, scene: 'stacks', depth: 1 })).toBe(6);
  });
});

describe('applyRarityCeiling', () => {
  test('zeroes weights above ceiling and enforces friction > 0 for Tier 6 without mutating input', () => {
    const base: Record<Tier, number> = { ...TIER_BASE_WEIGHT, 6: 0.9 };
    const snapshot = { ...base };

    const masked2 = applyRarityCeiling(base, 2, 50);
    expect(masked2).toEqual({ 1: 58, 2: 28, 3: 0, 4: 0, 5: 0, 6: 0 });
    expect(base).toEqual(snapshot);

    const masked6NoFriction = applyRarityCeiling(base, 6, 0);
    expect(masked6NoFriction[5]).toBe(0.65);
    expect(masked6NoFriction[6]).toBe(0);

    const masked6WithFriction = applyRarityCeiling(base, 6, 30);
    expect(masked6WithFriction[6]).toBe(0.9);
  });

  test('sanitizes negative and non-finite weights', () => {
    const dirty: Record<Tier, number> = {
      1: 10,
      2: -5,
      3: Number.NaN,
      4: 4,
      5: 1,
      6: 0.5,
    };
    const filtered = applyRarityCeiling(dirty, 4, 20);
    expect(filtered).toEqual({ 1: 10, 2: 0, 3: 0, 4: 4, 5: 0, 6: 0 });
  });
});

describe('Deterministic bad-luck pity accumulator (recordDropForPity)', () => {
  test('increments misses on missed chase tier and forces guaranteed upgrade at threshold', () => {
    let pity = { misses: PITY_THRESHOLD[3] - 1, chaseTier: 3 as Tier };
    const outcome = recordDropForPity(pity, 2, 3);
    expect(outcome.tier).toBe(3);
    expect(outcome.pityTriggered).toBe(true);
    expect(outcome.pity).toEqual({ misses: 0, chaseTier: 3 });

    // Accumulation from 0 reaches threshold deterministically.
    pity = { misses: 0, chaseTier: 3 };
    for (let i = 0; i < PITY_THRESHOLD[3] - 1; i++) {
      const step = recordDropForPity(pity, 1, 3);
      expect(step.pityTriggered).toBe(false);
      expect(step.tier).toBe(1);
      expect(step.pity.misses).toBe(i + 1);
      pity = step.pity;
    }
    const guaranteed = recordDropForPity(pity, 2, 3);
    expect(guaranteed.pityTriggered).toBe(true);
    expect(guaranteed.tier).toBe(3);
    expect(guaranteed.pity.misses).toBe(0);
  });

  test('resets misses on natural hit and leaves misses unchanged when ineligible or switching chase tier', () => {
    const afterMiss = recordDropForPity({ misses: 4, chaseTier: 3 }, 2, 3);
    expect(afterMiss.pity.misses).toBe(5);

    const ineligible = recordDropForPity(afterMiss.pity, 1, 3, false);
    expect(ineligible.pity.misses).toBe(5);
    expect(ineligible.pityTriggered).toBe(false);

    const naturalHit = recordDropForPity(afterMiss.pity, 3, 3);
    expect(naturalHit.tier).toBe(3);
    expect(naturalHit.pityTriggered).toBe(false);
    expect(naturalHit.pity.misses).toBe(0);

    // Switching chase tier resets counter instead of carrying old dry spell across tiers.
    const tierSwitch = recordDropForPity({ misses: 11, chaseTier: 3 }, 2, 4);
    expect(tierSwitch.pity).toEqual({ misses: 1, chaseTier: 4 });
    expect(tierSwitch.pityTriggered).toBe(false);
  });

  test('replays identical pity counters and drop tiers across save/reload per seed', () => {
    const runSequence = (seed: number) => {
      const rng = createRng(seed);
      let state = createRarityPacingState();
      state = recordBossMilestoneKill(state, 'inst1_capstone').state;
      const tiers: Tier[] = [];

      for (let i = 0; i < 30; i++) {
        if (i === 12) {
          const saved = serializeRarityPacingState(state);
          const reloaded = parseRarityPacingState(JSON.parse(JSON.stringify(saved)));
          expect(reloaded).not.toBeNull();
          if (reloaded) state = reloaded;
        }
        const ctx = { installment: 2 as const, level: 9, source: 'mob' as const, friction: 0 };
        const rolled = rollGatedTier(rng, ctx);
        const pityOutcome = recordDropForPity(state.pity, rolled, 3);
        state = { ...state, pity: pityOutcome.pity };
        tiers.push(pityOutcome.tier);
      }
      return { state, tiers };
    };

    const runA = runSequence(7);
    const runB = runSequence(7);
    expect(runA).toEqual(runB);
  });
});

describe('Vendor and gamble tier capping (capShopTier)', () => {
  test('caps merchant, gaffer, and supervisor tiers to unlocked ceiling', () => {
    expect(capShopTier(3, 2)).toBe(2);
    expect(capShopTier(5, 2)).toBe(2);
    expect(capShopTier(1, 2)).toBe(1);
    expect(capShopTier(3, 3)).toBe(3);

    // Tier 6 requires friction > 0 even when maxUnlockedTier is 6.
    expect(capShopTier(6, { maxUnlockedTier: 6, friction: 0 })).toBe(5);
    expect(capShopTier(6, { maxUnlockedTier: 6, friction: 25, tier6Unlocked: true })).toBe(6);
  });

  test('100 vending gamble rolls at maxUnlockedTier = 2 never exceed Tier 2', () => {
    const rng = createRng(7);
    const gambleBase: Partial<Record<Tier, number>> = { 2: 52, 3: 30, 4: 12, 5: 4, 6: 0.9 };
    const weights = capShopTierWeights(gambleBase, 2, 50);
    expect(weights[3]).toBe(0);
    expect(weights[4]).toBe(0);
    expect(weights[5]).toBe(0);
    expect(weights[6]).toBe(0);

    const candidates = TIERS.filter((t) => weights[t] > 0);
    for (let i = 0; i < 100; i++) {
      const tier = rng.weighted(candidates, (t) => weights[t]);
      expect(tier).toBeLessThanOrEqual(2);
    }
  });
});

describe('First-time rarityUnlock events, boss milestones, and Zod persistence', () => {
  test('boss first-kill milestones emit rarityUnlock once and repeat kills emit none', () => {
    let state = createRarityPacingState();
    expect(state.maxUnlockedTier).toBe(2);

    const mid = recordSector1MidMilestone(state);
    expect(mid.unlocked).toBe(true);
    expect(mid.events).toEqual([
      {
        type: 'rarityUnlock',
        tier: 3,
        designation: TIER_DESIGNATIONS[3],
        source: 'sector1_mid',
      },
    ]);
    state = mid.state;

    // Sector 01 Boss after mid-milestone still marks boss milestone without duplicate T3 toast.
    const inst1Boss = recordBossMilestoneKill(state, 'inst1_capstone');
    expect(inst1Boss.firstKill).toBe(true);
    expect(inst1Boss.guaranteedTier).toBe(3);
    expect(inst1Boss.events).toEqual([]);
    state = inst1Boss.state;

    // Foundry Capstone first kill unlocks Tier 4 and emits rarityUnlock.
    const foundry1 = recordBossMilestoneKill(state, 'inst2_foundry');
    expect(foundry1.firstKill).toBe(true);
    expect(foundry1.guaranteedTier).toBe(4);
    expect(foundry1.state.maxUnlockedTier).toBe(4);
    expect(foundry1.state.bossMilestones.inst2_foundry).toBe(true);
    expect(foundry1.events).toEqual([
      {
        type: 'rarityUnlock',
        tier: 4,
        designation: 'Auteur Prototype',
        source: 'inst2_foundry',
      },
    ]);
    state = foundry1.state;

    // Repeat Foundry kill grants neither first-kill guarantee nor unlock event.
    const foundry2 = recordBossMilestoneKill(state, 'inst2_foundry');
    expect(foundry2.firstKill).toBe(false);
    expect(foundry2.guaranteedTier).toBeNull();
    expect(foundry2.events).toEqual([]);
  });

  test('Act V finale at zero friction unlocks Tier 5, then unlocks Tier 6 once when friction > 0', () => {
    let state = createRarityPacingState();
    const finaleZeroFriction = recordBossMilestoneKill(state, 'inst5_finale', 0);
    expect(finaleZeroFriction.guaranteedTier).toBe(5);
    expect(finaleZeroFriction.state.actVFinaleCleared).toBe(true);
    expect(finaleZeroFriction.state.maxUnlockedTier).toBe(5);
    state = finaleZeroFriction.state;

    const syncedWithFriction = syncCampaignProgress(state, { level: 24, friction: 30 });
    expect(syncedWithFriction.unlocked).toBe(true);
    expect(syncedWithFriction.state.maxUnlockedTier).toBe(6);
    expect(syncedWithFriction.events).toEqual([
      {
        type: 'rarityUnlock',
        tier: 6,
        designation: 'Unredacted Paradox',
        source: 'inst5_finale',
      },
    ]);

    const secondSync = syncCampaignProgress(syncedWithFriction.state, { level: 25, friction: 60 });
    expect(secondSync.unlocked).toBe(false);
    expect(secondSync.events).toEqual([]);

    const manualNoOp = unlockRarityTier(syncedWithFriction.state, 4, 'rare_chest');
    expect(manualNoOp.unlocked).toBe(false);
    expect(manualNoOp.events).toEqual([]);
  });

  test('RarityPacingSchema validates, rejects malformed inputs, and migrates partial saves', () => {
    const fresh = createRarityPacingState();
    expect(RarityPacingSchema.safeParse(fresh).success).toBe(true);
    expect(parseRarityPacingState(serializeRarityPacingState(fresh))).toEqual(fresh);

    expect(parseRarityPacingState({ ...fresh, maxUnlockedTier: 7 })).toBeNull();
    expect(parseRarityPacingState({ ...fresh, pity: { misses: -1, chaseTier: 3 } })).toBeNull();

    const migratedEmpty = migrateRarityPacingState(null);
    expect(migratedEmpty).toEqual(fresh);

    const migratedPartial = migrateRarityPacingState({
      maxUnlockedTier: 4,
      pityMisses: 5,
      bossMilestones: { inst2_foundry: true },
    });
    expect(migratedPartial.maxUnlockedTier).toBe(4);
    expect(migratedPartial.pity).toEqual({ misses: 5, chaseTier: 4 });
    for (const id of BOSS_MILESTONE_IDS) {
      expect(migratedPartial.bossMilestones[id]).toBe(id === 'inst2_foundry');
    }

    // tierUnlockMask stays consistent across all 6 tiers.
    const mask = tierUnlockMask({ level: 1, friction: 0 });
    expect(mask).toEqual({ 1: true, 2: true, 3: false, 4: false, 5: false, 6: false });
  });
});
