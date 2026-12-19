import { describe, expect, it } from 'vitest';
import { Paint } from '../../../src/sim/events';
import type { Stats } from '../../../src/sim/items/types';
import {
  AILMENT_DEFS,
  AILMENT_IDS,
  ailmentHealMult,
  ailmentIncomingDamageMult,
  ailmentPaintModifiers,
  ailmentStep,
  applyAilmentBuildup,
  cleanseAilment,
  createAilmentState,
  getAilmentState,
  resetAilmentState,
  shedBurnOnDodge,
  summarizeAilments,
} from '../../../src/sim/systems/ailments';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { paintCell } from '../../../src/sim/systems/paint';
import { Health, Run } from '../../../src/sim/traits';
import { DODGE } from '../../../src/sim/tuning';
import { hpOf, must, player, playerPos, playerRec, refSim } from './helpers';

type ResistStats = Stats & {
  resistBurnPct?: number;
  resistPoisonPct?: number;
  resistShockPct?: number;
};

describe('ailment system', () => {
  it('defines burn, poison, and shock in AILMENT_DEFS with valid positive bounds', () => {
    expect(AILMENT_IDS).toEqual(['burn', 'poison', 'shock']);

    for (const id of AILMENT_IDS) {
      const def = AILMENT_DEFS[id];
      expect(def.id).toBe(id);
      expect(def.threshold).toBe(100);
      expect(def.threshold).toBeGreaterThan(0);
      expect(def.decayPerStep).toBeGreaterThan(0);
      expect(def.decayDelaySteps).toBeGreaterThanOrEqual(0);
      expect(def.durationSteps).toBeGreaterThan(0);
      expect(def.maxStacks).toBeGreaterThanOrEqual(1);
      expect(def.tickIntervalSteps).toBeGreaterThan(0);
      expect(def.immunitySteps).toBeGreaterThanOrEqual(0);
    }

    const empty = createAilmentState();
    for (const id of AILMENT_IDS) {
      expect(empty[id]).toEqual({
        buildup: 0,
        active: false,
        stacks: 0,
        remainingSteps: 0,
        tickTimer: 0,
        immunitySteps: 0,
        sinceBuildupSteps: 0,
      });
    }
  });

  it('activates burn when buildup crosses threshold and decrements remainingSteps on step', () => {
    const sim = refSim(7);
    const applied = applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold, 'hazard');
    expect(applied).toBe(true);

    ailmentStep(sim);

    const snap = summarizeAilments(sim);
    expect(snap.burn.active).toBe(true);
    expect(snap.burn.stacks).toBe(1);
    expect(snap.burn.buildup).toBe(0);
    expect(snap.burn.remainingSteps).toBe(AILMENT_DEFS.burn.durationSteps - 1);
    expect(sim.events).toContainEqual({
      type: 'ailmentApply',
      ailment: 'burn',
      stacks: 1,
      durationSteps: AILMENT_DEFS.burn.durationSteps,
    });
  });

  it('decays partial buildup back to zero after decayDelaySteps', () => {
    const sim = refSim(7);
    const def = AILMENT_DEFS.poison;
    const half = def.threshold * 0.5;

    expect(applyAilmentBuildup(sim, 'poison', half)).toBe(false);
    expect(summarizeAilments(sim).poison.active).toBe(false);
    expect(summarizeAilments(sim).poison.buildup).toBe(half);

    for (let i = 0; i < def.decayDelaySteps; i++) {
      ailmentStep(sim);
    }
    expect(summarizeAilments(sim).poison.buildup).toBe(half);

    const decaySteps = Math.ceil(half / def.decayPerStep);
    for (let i = 0; i < decaySteps; i++) {
      ailmentStep(sim);
    }

    const after = summarizeAilments(sim).poison;
    expect(after.active).toBe(false);
    expect(after.buildup).toBe(0);
  });

  it('scales incoming buildup by resistance and clamps resistance multiplier to [0.1, 1.5]', () => {
    const sim = refSim(7);
    const stats = sim.p.stats as ResistStats;

    stats.resistShockPct = 50;
    expect(applyAilmentBuildup(sim, 'shock', AILMENT_DEFS.shock.threshold)).toBe(false);
    expect(summarizeAilments(sim).shock.active).toBe(false);
    expect(summarizeAilments(sim).shock.buildup).toBe(0.5 * AILMENT_DEFS.shock.threshold);

    // Extreme positive resistance clamps to 0.1x
    stats.resistBurnPct = 200;
    applyAilmentBuildup(sim, 'burn', 50);
    expect(summarizeAilments(sim).burn.buildup).toBe(5);

    // Negative resistance clamps to 1.5x
    stats.resistPoisonPct = -100;
    applyAilmentBuildup(sim, 'poison', 40);
    expect(summarizeAilments(sim).poison.buildup).toBe(60);
  });

  it('deals deterministic burn DoT on tick cadence, expires into immunity, and ignores buildup during immunity', () => {
    const sim = refSim(7);
    const def = AILMENT_DEFS.burn;
    const startHp = hpOf(player(sim));
    expect(startHp).toBe(100);

    applyAilmentBuildup(sim, 'burn', def.threshold);
    for (let i = 0; i < def.durationSteps; i++) {
      ailmentStep(sim);
    }

    const expectedLoss = Math.floor(def.durationSteps / def.tickIntervalSteps) * def.dotPerStack;
    expect(hpOf(player(sim))).toBeCloseTo(startHp - expectedLoss, 6);

    const snap = summarizeAilments(sim).burn;
    expect(snap.active).toBe(false);
    expect(snap.stacks).toBe(0);
    expect(snap.immunitySteps).toBe(def.immunitySteps);
    expect(snap.immunitySteps).toBeGreaterThan(0);

    const tickEvents = sim.events.filter((e) => (e as { type: string }).type === 'ailmentTick');
    expect(tickEvents).toHaveLength(Math.floor(def.durationSteps / def.tickIntervalSteps));
    expect(sim.events).toContainEqual({
      type: 'ailmentExpire',
      ailment: 'burn',
      immunitySteps: def.immunitySteps,
    });

    // Buildup is ignored while immunitySteps > 0.
    expect(applyAilmentBuildup(sim, 'burn', def.threshold * 3)).toBe(false);
    expect(summarizeAilments(sim).burn.buildup).toBe(0);
    expect(summarizeAilments(sim).burn.active).toBe(false);
  });

  it('caps stacks at maxStacks and refreshes duration on re-trigger', () => {
    const sim = refSim(7);
    const def = AILMENT_DEFS.burn;

    applyAilmentBuildup(sim, 'burn', def.threshold);
    for (let i = 0; i < 10; i++) ailmentStep(sim);
    expect(summarizeAilments(sim).burn.remainingSteps).toBe(def.durationSteps - 10);

    for (let s = 2; s <= def.maxStacks + 2; s++) {
      expect(applyAilmentBuildup(sim, 'burn', def.threshold)).toBe(true);
      const snap = summarizeAilments(sim).burn;
      expect(snap.stacks).toBe(Math.min(def.maxStacks, s));
      expect(snap.remainingSteps).toBe(def.durationSteps);
    }
  });

  it('amplifies incoming hit damage with active shock (20% per stack, 60% cap) and drains energy on pulse', () => {
    const baseline = refSim(7);
    expect(ailmentIncomingDamageMult(baseline)).toBe(1);
    const baseHpBefore = hpOf(player(baseline));
    hurtPlayer(baseline, 20 * ailmentIncomingDamageMult(baseline), 0, 0, 0, null);
    const baseLoss = baseHpBefore - hpOf(player(baseline));

    const shocked = refSim(7);
    applyAilmentBuildup(shocked, 'shock', AILMENT_DEFS.shock.threshold);
    expect(ailmentIncomingDamageMult(shocked)).toBeCloseTo(1.2, 6);

    const shockedHpBefore = hpOf(player(shocked));
    hurtPlayer(shocked, 20 * ailmentIncomingDamageMult(shocked), 0, 0, 0, null);
    const shockedLoss = shockedHpBefore - hpOf(player(shocked));
    expect(shockedLoss).toBeCloseTo(baseLoss * 1.2, 6);

    // 2 stacks -> 1.4x; 3 stacks -> 1.6x (capped at +60%)
    applyAilmentBuildup(shocked, 'shock', AILMENT_DEFS.shock.threshold);
    expect(ailmentIncomingDamageMult(shocked)).toBeCloseTo(1.4, 6);
    applyAilmentBuildup(shocked, 'shock', AILMENT_DEFS.shock.threshold);
    expect(ailmentIncomingDamageMult(shocked)).toBeCloseTo(1.6, 6);

    const startEnergy = playerRec(shocked).energy;
    for (let i = 0; i < AILMENT_DEFS.shock.tickIntervalSteps; i++) {
      ailmentStep(shocked);
    }
    const expectedDrain = AILMENT_DEFS.shock.energyDrainPerTick * 3;
    expect(playerRec(shocked).energy).toBe(startEnergy - expectedDrain);
  });

  it('reduces healing and leech efficiency by 40% while poison is active and deals poison DoT', () => {
    const sim = refSim(7);
    expect(ailmentHealMult(sim)).toBe(1);

    const pe = player(sim);
    pe.set(Health, { hp: 40, max: 100 });

    applyAilmentBuildup(sim, 'poison', AILMENT_DEFS.poison.threshold);
    expect(ailmentHealMult(sim)).toBeCloseTo(0.6, 6);

    // Example leech of 20 HP while poisoned only heals 12 HP (40% reduction).
    const rawLeech = 20;
    const effectiveHeal = rawLeech * ailmentHealMult(sim);
    expect(effectiveHeal).toBeCloseTo(12, 6);

    for (let i = 0; i < AILMENT_DEFS.poison.tickIntervalSteps; i++) {
      ailmentStep(sim);
    }
    expect(hpOf(pe)).toBeCloseTo(40 - AILMENT_DEFS.poison.dotPerStack, 6);
  });

  it('sheds burn stacks or 50% duration on dodge and extinguishes on second dodge', () => {
    const sim = refSim(7);
    applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
    expect(summarizeAilments(sim).burn.stacks).toBe(1);

    // First dodge sheds 50% duration when at 1 stack.
    expect(shedBurnOnDodge(sim)).toBe(true);
    expect(summarizeAilments(sim).burn.active).toBe(true);
    expect(summarizeAilments(sim).burn.remainingSteps).toBe(
      Math.floor(AILMENT_DEFS.burn.durationSteps * 0.5),
    );

    // Advance by dodge cooldown window.
    const cooldownSteps = DODGE.steps + DODGE.cooldown;
    for (let i = 0; i < cooldownSteps; i++) {
      ailmentStep(sim);
    }
    expect(summarizeAilments(sim).burn.active).toBe(true);

    // Second dodge extinguishes burn cleanly and emits ailmentCleanse.
    sim.events.length = 0;
    expect(shedBurnOnDodge(sim)).toBe(true);
    expect(summarizeAilments(sim).burn.active).toBe(false);
    expect(summarizeAilments(sim).burn.stacks).toBe(0);
    expect(sim.events).toContainEqual({
      type: 'ailmentCleanse',
      ailment: 'burn',
      reason: 'dodge',
      immunitySteps: 0,
    });

    // Multi-stack burn sheds 1 stack per dodge.
    applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
    applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
    expect(summarizeAilments(sim).burn.stacks).toBe(2);
    expect(shedBurnOnDodge(sim)).toBe(true);
    expect(summarizeAilments(sim).burn.stacks).toBe(1);
    expect(summarizeAilments(sim).burn.active).toBe(true);
  });

  it('cleanses active poison on stim and grants immunitySteps', () => {
    const sim = refSim(7);
    applyAilmentBuildup(sim, 'poison', AILMENT_DEFS.poison.threshold);
    expect(summarizeAilments(sim).poison.active).toBe(true);

    sim.events.length = 0;
    expect(cleanseAilment(sim, 'poison', 'stim')).toBe(true);

    const snap = summarizeAilments(sim).poison;
    expect(snap.active).toBe(false);
    expect(snap.stacks).toBe(0);
    expect(snap.immunitySteps).toBe(AILMENT_DEFS.poison.immunitySteps);
    expect(sim.events).toContainEqual({
      type: 'ailmentCleanse',
      ailment: 'poison',
      reason: 'stim',
      immunitySteps: AILMENT_DEFS.poison.immunitySteps,
    });

    // Poison buildup cannot re-apply while stim immunity lasts.
    expect(applyAilmentBuildup(sim, 'poison', AILMENT_DEFS.poison.threshold)).toBe(false);
    expect(summarizeAilments(sim).poison.active).toBe(false);
  });

  it('applies Paint.CYAN synergies: +35% shock buildup and 2x burn decay', () => {
    expect(ailmentPaintModifiers(Paint.NONE)).toEqual({ shockBuildupMult: 1, burnDecayMult: 1 });
    expect(ailmentPaintModifiers(Paint.CYAN)).toEqual({ shockBuildupMult: 1.35, burnDecayMult: 2 });

    const sim = refSim(7);
    const pos = playerPos(sim);
    expect(paintCell(sim, pos.x, pos.z, Paint.CYAN)).toBe(true);

    // +35% shock buildup on cyan paint.
    applyAilmentBuildup(sim, 'shock', 50);
    expect(summarizeAilments(sim).shock.buildup).toBeCloseTo(67.5, 6);

    // 2x active burn decay on cyan paint.
    applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
    ailmentStep(sim);
    expect(summarizeAilments(sim).burn.remainingSteps).toBe(AILMENT_DEFS.burn.durationSteps - 2);

    // 2x partial burn buildup decay on cyan paint.
    const simDecay = refSim(7);
    const posDecay = playerPos(simDecay);
    paintCell(simDecay, posDecay.x, posDecay.z, Paint.CYAN);
    applyAilmentBuildup(simDecay, 'burn', 50);
    for (let i = 0; i < AILMENT_DEFS.burn.decayDelaySteps + 1; i++) {
      ailmentStep(simDecay);
    }
    expect(summarizeAilments(simDecay).burn.buildup).toBeCloseTo(50 - AILMENT_DEFS.burn.decayPerStep * 2, 6);
  });

  it('handles fatal DoT death transition and resetAilmentState cleanly', () => {
    const sim = refSim(7);
    const pe = player(sim);
    pe.set(Health, { hp: 2, max: 100 });
    applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);

    for (let i = 0; i < AILMENT_DEFS.burn.tickIntervalSteps; i++) {
      ailmentStep(sim);
    }

    expect(hpOf(pe)).toBe(0);
    expect(playerRec(sim).state).toBe('dead');
    expect(must(sim.world.get(Run)).flow).toBe('dead');
    expect(sim.events.some((e) => e.type === 'playerDeath')).toBe(true);

    // Reset clears all slots.
    const simReset = refSim(7);
    applyAilmentBuildup(simReset, 'burn', AILMENT_DEFS.burn.threshold);
    applyAilmentBuildup(simReset, 'shock', 40);
    getAilmentState(simReset).poison.immunitySteps = 50;
    resetAilmentState(simReset);
    expect(summarizeAilments(simReset)).toEqual({
      burn: {
        active: false,
        buildup: 0,
        threshold: AILMENT_DEFS.burn.threshold,
        stacks: 0,
        remainingSteps: 0,
        immunitySteps: 0,
      },
      poison: {
        active: false,
        buildup: 0,
        threshold: AILMENT_DEFS.poison.threshold,
        stacks: 0,
        remainingSteps: 0,
        immunitySteps: 0,
      },
      shock: {
        active: false,
        buildup: 0,
        threshold: AILMENT_DEFS.shock.threshold,
        stacks: 0,
        remainingSteps: 0,
        immunitySteps: 0,
      },
    });
  });

  it('is strictly deterministic across identical seeds and action sequences', () => {
    const runSequence = () => {
      const sim = refSim(7);
      const eventsLog: unknown[] = [];
      for (let i = 0; i < 180; i++) {
        sim.events.length = 0;
        if (i === 0) applyAilmentBuildup(sim, 'burn', 100, 'test');
        if (i === 15) applyAilmentBuildup(sim, 'shock', 60, 'test');
        if (i === 40) applyAilmentBuildup(sim, 'shock', 55, 'test');
        if (i === 60) shedBurnOnDodge(sim);
        if (i === 100) shedBurnOnDodge(sim);
        ailmentStep(sim);
        if (sim.events.length > 0) eventsLog.push({ step: i, events: [...sim.events] });
      }
      return {
        ailments: summarizeAilments(sim),
        hp: hpOf(player(sim)),
        energy: playerRec(sim).energy,
        eventsLog,
      };
    };

    const a = runSequence();
    const b = runSequence();
    expect(a).toEqual(b);
  });
});
