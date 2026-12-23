import { describe, expect, test } from 'vitest';
import {
  BOSS_MILESTONE_IDS,
  createRarityPacingState,
  migrateRarityPacingState,
  PITY_THRESHOLD,
  parseRarityPacingState,
  RarityPacingSchema,
  recordBossMilestoneKill,
  recordDropForPity,
  serializeRarityPacingState,
} from '../../../src/sim/items/rarityPacing';
import { rollTier } from '../../../src/sim/items/tier';
import type { Tier } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';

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
      state = recordBossMilestoneKill(state, 'inst1_capstone', 9).state;
      const tiers: Tier[] = [];

      for (let i = 0; i < 30; i++) {
        if (i === 12) {
          const saved = serializeRarityPacingState(state);
          const reloaded = parseRarityPacingState(JSON.parse(JSON.stringify(saved)));
          expect(reloaded).not.toBeNull();
          if (reloaded) state = reloaded;
        }
        const rolled = rollTier(rng, { level: 9, elite: false, friction: 0 });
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

describe('Boss milestones and their save format', () => {
  test('the first kill guarantees the milestone tier once, never above the ceiling of the level', () => {
    const fresh = createRarityPacingState();
    const first = recordBossMilestoneKill(fresh, 'inst2_foundry', 12);
    expect(first.firstKill).toBe(true);
    expect(first.guaranteedTier).toBe(4);
    expect(first.state.bossMilestones.inst2_foundry).toBe(true);
    expect(fresh.bossMilestones.inst2_foundry).toBe(false);

    const again = recordBossMilestoneKill(first.state, 'inst2_foundry', 12);
    expect(again.firstKill).toBe(false);
    expect(again.guaranteedTier).toBeNull();

    expect(recordBossMilestoneKill(fresh, 'inst1_capstone', 5).guaranteedTier).toBe(2);
    expect(recordBossMilestoneKill(fresh, 'inst1_capstone', 1).guaranteedTier).toBe(1);
  });

  test('only the finale marks Sector V as cleared', () => {
    const fresh = createRarityPacingState();
    expect(recordBossMilestoneKill(fresh, 'inst4_bleach', 25).state.actVFinaleCleared).toBe(false);
    const finale = recordBossMilestoneKill(fresh, 'inst5_finale', 25);
    expect(finale.guaranteedTier).toBe(6);
    expect(finale.state.actVFinaleCleared).toBe(true);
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
  });
});
