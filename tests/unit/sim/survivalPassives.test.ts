import { describe, expect, it } from 'vitest';
import { HEX_APOTHEM, hexToWorld } from '../../../src/sim/hex';
import type { Stats } from '../../../src/sim/items/types';
import { Tile } from '../../../src/sim/level/schema';
import { createRng, deriveSeed } from '../../../src/sim/rng';
import {
  applySurvivalIncomingDamage,
  createPassiveSkillsState,
  isNearCover,
  onSurvivalCritOrKill,
  onSurvivalDodge,
  PASSIVE_DEFS,
  type PassiveProcEvent,
  recomputePassiveUnlocks,
  resetPassiveTransientState,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
  survivalPassiveStep,
  thermalGroundingBuildupMult,
  thermalGroundingDotMult,
} from '../../../src/sim/systems/survivalPassives';

function makeTestLevel() {
  // 8x8 room ringed by Tile.WALL on the outer border, plus one solid prop at (4.5, 4.5).
  const w = 8;
  const h = 8;
  const tiles = new Array<number>(w * h).fill(Tile.FLOOR);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        tiles[y * w + x] = Tile.WALL;
      }
    }
  }
  return {
    w,
    h,
    tiles,
    props: [
      { kind: 'crate' as const, x: 4.5, z: 4.5, rot: 0, solid: true, breakable: true },
      { kind: 'rubble' as const, x: 3.0, z: 3.0, rot: 0, solid: false, breakable: false },
    ],
  };
}

describe('survivalPassives', () => {
  it('defines all 8 hard sci-fi survival passives in PASSIVE_DEFS', () => {
    expect(SURVIVAL_PASSIVE_IDS).toHaveLength(8);
    for (const id of SURVIVAL_PASSIVE_IDS) {
      expect(PASSIVE_DEFS[id].id).toBe(id);
      expect(PASSIVE_DEFS[id].code.length).toBe(3);
    }
  });

  it('unlocks passives from items, rig modules, and level milestones and aggregates static stats', () => {
    const state = createPassiveSkillsState();
    const sheetStats: Stats = { armor: 10, retention: 20 };

    // Level 1 unlocks no milestone passives.
    recomputePassiveUnlocks(state, { level: 1, targetStats: sheetStats });
    expect(SURVIVAL_PASSIVE_IDS.every((id) => !state.unlocked[id])).toBe(true);
    expect(sheetStats).toEqual({ armor: 10, retention: 20 });

    // Item grants thermal_grounding, Rig Frame module grants kinetic_siphon at level 1.
    const itemRigStats: Stats = { armor: 10, retention: 20 };
    const itemRigBonus = recomputePassiveUnlocks(state, {
      equipped: {
        chest: {
          effects: ['thermal_grounding'],
          sockets: {
            lens: { affixes: [{ id: 'passive:kinetic_siphon' }] },
            cue: null,
          },
        },
      },
      rigModules: ['kinetic_siphon'],
      level: 1,
      targetStats: itemRigStats,
    });

    expect(state.unlocked.thermal_grounding).toBe(true);
    expect(state.sources.thermal_grounding).toEqual(['item']);
    expect(state.unlocked.kinetic_siphon).toBe(true);
    expect(state.sources.kinetic_siphon).toEqual(['rig']);
    expect(state.unlocked.emergency_capacitor).toBe(false);
    expect((itemRigBonus.armor ?? 0) > 0).toBe(true);
    expect(itemRigStats.armor).toBe(10 + (itemRigBonus.armor ?? 0));

    // Level reaching emergency_capacitor milestone also unlocks emergency_capacitor and aggregates stats.
    const nextStats: Stats = { armor: 10, retention: 20 };
    const bonus = recomputePassiveUnlocks(state, {
      equipped: {
        chest: {
          effects: ['thermal_grounding'],
        },
      },
      rigModules: ['kinetic_siphon'],
      level: PASSIVE_DEFS.emergency_capacitor.unlockLevel,
      targetStats: nextStats,
    });

    expect(state.unlocked.thermal_grounding).toBe(true);
    expect(state.sources.thermal_grounding).toContain('item');
    expect(state.unlocked.kinetic_siphon).toBe(true);
    expect(state.sources.kinetic_siphon).toContain('rig');
    expect(state.unlocked.emergency_capacitor).toBe(true);
    expect(state.sources.emergency_capacitor).toEqual(['level']);
    expect((bonus.armor ?? 0) > 0).toBe(true);
    expect((bonus.retention ?? 0) > 0).toBe(true);
    expect(nextStats.armor).toBe(10 + (bonus.armor ?? 0));
    expect(nextStats.retention).toBe(20 + (bonus.retention ?? 0));

    // Unequipping thermal_grounding removes it while keeping level milestones.
    recomputePassiveUnlocks(state, { level: 1 });
    expect(state.unlocked.thermal_grounding).toBe(false);
    expect(state.unlocked.emergency_capacitor).toBe(false);
  });

  describe('Emergency Capacitor', () => {
    it('prevents lethal damage with 15% HP floor, 120-step Capacitor Shield, and 2700-step cooldown', () => {
      const state = createPassiveSkillsState({ emergency_capacitor: true });
      const sink: PassiveProcEvent[] = [];

      const res = applySurvivalIncomingDamage(
        state,
        {
          rawDamage: 40,
          hp: 10,
          maxHp: 100,
          alreadyMitigatedByArmor: true,
        },
        sink,
      );

      expect(res.killed).toBe(false);
      expect(res.cheatDeathTriggered).toBe(true);
      expect(res.hp).toBe(15);
      expect(state.capacitorShield).toBeGreaterThan(0);
      expect(state.capacitorShieldSteps).toBe(120);
      expect(state.cooldowns.emergency_capacitor).toBe(2700);
      expect(sink).toContainEqual({
        type: 'passiveProc',
        passiveId: 'emergency_capacitor',
        phase: 'cheatDeath',
        value: 15,
        cooldownSteps: 2700,
      });

      // Capacitor Shield absorbs incoming damage for 120 steps, then expires on step 120.
      const shieldBefore = state.capacitorShield;
      const absorbedHit = applySurvivalIncomingDamage(state, {
        rawDamage: 10,
        hp: res.hp,
        maxHp: 100,
        alreadyMitigatedByArmor: true,
      });
      expect(absorbedHit.absorbedByShield).toBe(10);
      expect(absorbedHit.hp).toBe(15);
      expect(state.capacitorShield).toBe(shieldBefore - 10);

      for (let i = 0; i < 119; i++) {
        survivalPassiveStep(state, { hp: 15, maxHp: 100 });
      }
      expect(state.capacitorShield).toBeGreaterThan(0);
      const expireStep = survivalPassiveStep(state, { hp: 15, maxHp: 100 });
      expect(state.capacitorShield).toBe(0);
      expect(state.capacitorShieldSteps).toBe(0);
      expect(
        expireStep.events.some((e) => e.passiveId === 'emergency_capacitor' && e.phase === 'expire'),
      ).toBe(true);
      expect(state.cooldowns.emergency_capacitor).toBe(2700 - 120);
    });

    it('does not trigger cheat-death while on cooldown', () => {
      const state = createPassiveSkillsState({ emergency_capacitor: true });
      state.cooldowns.emergency_capacitor = 1500;

      const res = applySurvivalIncomingDamage(state, {
        rawDamage: 25,
        hp: 5,
        maxHp: 100,
        alreadyMitigatedByArmor: true,
      });

      expect(res.cheatDeathTriggered).toBe(false);
      expect(res.killed).toBe(true);
      expect(res.hp).toBe(0);
    });
  });

  describe('Reactive Carapace', () => {
    it('stacks armor and up to 35% DR on consecutive hits and expires after 240 idle steps', () => {
      const state = createPassiveSkillsState({ reactive_carapace: true });
      let hp = 200;

      // Take 6 consecutive non-lethal hits; stack cap is 5 -> 35% DR and +40 armor.
      for (let i = 0; i < 6; i++) {
        const res = applySurvivalIncomingDamage(state, {
          rawDamage: 10,
          hp,
          maxHp: 200,
          alreadyMitigatedByArmor: true,
        });
        hp = res.hp;
      }

      expect(state.carapaceStacks).toBe(5);
      expect(state.carapaceSteps).toBe(240);

      // Next hit with rawDamage 100 (alreadyMitigatedByArmor) takes 35% DR -> 65 damage.
      const drHit = applySurvivalIncomingDamage(state, {
        rawDamage: 100,
        hp,
        maxHp: 200,
        alreadyMitigatedByArmor: true,
      });
      expect(drHit.postMitigationDamage).toBe(65);
      expect(state.carapaceSteps).toBe(240);

      // Also grants flat armor bonus in step result when not already mitigated.
      const stepRes = survivalPassiveStep(state, { hp: drHit.hp, maxHp: 200 });
      expect(stepRes.armorBonus).toBe(5 * PASSIVE_DEFS.reactive_carapace.armorPerStack);
      expect(state.carapaceSteps).toBe(239);

      // Advance remaining 239 steps without taking a hit -> stacks reset to 0.
      let lastEvents: PassiveProcEvent[] = [];
      for (let i = 0; i < 239; i++) {
        lastEvents = survivalPassiveStep(state, { hp: drHit.hp, maxHp: 200 }).events;
      }
      expect(state.carapaceStacks).toBe(0);
      expect(state.carapaceSteps).toBe(0);
      expect(lastEvents.some((e) => e.passiveId === 'reactive_carapace' && e.phase === 'expire')).toBe(true);
    });
  });

  describe('Kinetic Siphon', () => {
    it('restores HP and recharges Capacitor Shield on crits and kills', () => {
      const state = createPassiveSkillsState({ kinetic_siphon: true });
      const sink: PassiveProcEvent[] = [];

      const critRes = onSurvivalCritOrKill(state, { kind: 'crit', hp: 50, maxHp: 100 }, sink);
      expect(critRes.hp).toBeGreaterThan(50);
      expect(critRes.hpRestored).toBe(PASSIVE_DEFS.kinetic_siphon.critHpRestore);
      expect(state.capacitorShield).toBe(PASSIVE_DEFS.kinetic_siphon.critShieldRestore);

      const killRes = onSurvivalCritOrKill(state, { kind: 'kill', hp: critRes.hp, maxHp: 100 }, sink);
      expect(killRes.hp).toBe(
        50 + PASSIVE_DEFS.kinetic_siphon.critHpRestore + PASSIVE_DEFS.kinetic_siphon.killHpRestore,
      );
      expect(state.capacitorShield).toBe(
        PASSIVE_DEFS.kinetic_siphon.critShieldRestore + PASSIVE_DEFS.kinetic_siphon.killShieldRestore,
      );
      expect(sink).toHaveLength(2);
      expect(sink[0]?.passiveId).toBe('kinetic_siphon');
    });
  });

  describe('Thermal Grounding', () => {
    it('reduces ailment buildup by 30% and DoT tick damage by 25% only when unlocked', () => {
      const locked = createPassiveSkillsState();
      expect(thermalGroundingBuildupMult(locked)).toBe(1);
      expect(thermalGroundingDotMult(locked)).toBe(1);

      const unlocked = createPassiveSkillsState({ thermal_grounding: true });
      expect(thermalGroundingBuildupMult(unlocked)).toBe(0.7);
      expect(thermalGroundingDotMult(unlocked)).toBe(0.75);
      expect(100 * thermalGroundingBuildupMult(unlocked)).toBe(70);
      expect(20 * thermalGroundingDotMult(unlocked)).toBe(15);
    });
  });

  describe('Evade Phase', () => {
    it('opens a 90-step window on dodge, deflects 1 projectile, and applies 30% DR to subsequent hits', () => {
      const state = createPassiveSkillsState({ evade_phase: true });
      const dodgeEvents = onSurvivalDodge(state);
      expect(state.evadePhaseSteps).toBe(90);
      expect(state.evadeDeflectReady).toBe(true);
      expect(dodgeEvents[0]?.passiveId).toBe('evade_phase');

      // First hostile projectile is deflected with 0 damage and emits phase: 'deflect'.
      const firstProj = applySurvivalIncomingDamage(state, {
        rawDamage: 50,
        hp: 100,
        maxHp: 100,
        isProjectile: true,
        alreadyMitigatedByArmor: true,
      });
      expect(firstProj.deflected).toBe(true);
      expect(firstProj.hp).toBe(100);
      expect(firstProj.damageToHp).toBe(0);
      expect(state.evadeDeflectReady).toBe(false);
      expect(firstProj.events[0]).toEqual({
        type: 'passiveProc',
        passiveId: 'evade_phase',
        phase: 'deflect',
        value: 0,
        cooldownSteps: 0,
      });

      // Second hostile projectile in the same window takes 70% of post-armor damage (30% DR).
      const secondProj = applySurvivalIncomingDamage(state, {
        rawDamage: 50,
        hp: firstProj.hp,
        maxHp: 100,
        isProjectile: true,
        alreadyMitigatedByArmor: true,
      });
      expect(secondProj.deflected).toBe(false);
      expect(secondProj.postMitigationDamage).toBe(35);
      expect(secondProj.hp).toBe(65);

      // Expires after 90 steps.
      for (let i = 0; i < 90; i++) {
        survivalPassiveStep(state, { hp: secondProj.hp, maxHp: 100 });
      }
      expect(state.evadePhaseSteps).toBe(0);
      expect(state.evadeDeflectReady).toBe(false);
    });
  });

  describe('Adrenaline Surge', () => {
    it('activates below 35% HP with speed/energy/dodge-cooldown bonuses and clears when healed', () => {
      const state = createPassiveSkillsState({ adrenaline_surge: true });

      const healthy = survivalPassiveStep(state, { hp: 35, maxHp: 100, dodgeCooldown: 10 });
      expect(state.adrenalineActive).toBe(false);
      expect(healthy.moveSpeedMult).toBe(1);
      expect(healthy.energyRegenMult).toBe(1);
      expect(healthy.dodgeCooldownBonusDecrement).toBe(0);

      const step1 = survivalPassiveStep(state, { hp: 30, maxHp: 100, dodgeCooldown: 10 });
      expect(state.adrenalineActive).toBe(true);
      expect(step1.moveSpeedMult).toBe(1.25);
      expect(step1.energyRegenMult).toBe(1.4);
      expect(step1.events.some((e) => e.passiveId === 'adrenaline_surge' && e.phase === 'proc')).toBe(true);

      // Over 2 steps while dodgeCooldown > 0, dodgeCooldownBonusDecrement sums to 1 (1.5x recovery rate).
      const step2 = survivalPassiveStep(state, { hp: 30, maxHp: 100, dodgeCooldown: 9 });
      expect(step1.dodgeCooldownBonusDecrement + step2.dodgeCooldownBonusDecrement).toBe(1);

      const healed = survivalPassiveStep(state, { hp: 50, maxHp: 100, dodgeCooldown: 5 });
      expect(state.adrenalineActive).toBe(false);
      expect(healed.moveSpeedMult).toBe(1);
      expect(healed.events.some((e) => e.passiveId === 'adrenaline_surge' && e.phase === 'expire')).toBe(
        true,
      );
    });
  });

  describe('Auto-Stim Injector', () => {
    it('automatically fires a stimpack below 20% HP and respects stim count and cooldown', () => {
      const state = createPassiveSkillsState({ auto_stim_injector: true });

      const above = survivalPassiveStep(state, { hp: 25, maxHp: 100, stims: 2, stimActive: false });
      expect(above.stimTriggered).toBe(false);
      expect(above.stims).toBe(2);

      const triggered = survivalPassiveStep(state, { hp: 15, maxHp: 100, stims: 2, stimActive: false });
      expect(triggered.stimTriggered).toBe(true);
      expect(triggered.stims).toBe(1);
      expect(triggered.hp).toBeGreaterThan(15);
      expect(triggered.stimSteps).toBe(60);
      expect(triggered.stimPerStep).toBeGreaterThan(0);
      expect(state.cooldowns.auto_stim_injector).toBe(PASSIVE_DEFS.auto_stim_injector.cooldownSteps);
      expect(triggered.events[0]?.passiveId).toBe('auto_stim_injector');

      // While on cooldown, does not consume remaining stim even below 20% HP.
      const onCd = survivalPassiveStep(state, { hp: 10, maxHp: 100, stims: 1, stimActive: false });
      expect(onCd.stimTriggered).toBe(false);
      expect(onCd.stims).toBe(1);
    });
  });

  describe('Reinforced Bulkhead', () => {
    it('regenerates Over-Shield when standing still or near cover and decays when exposed', () => {
      const state = createPassiveSkillsState({ reinforced_bulkhead: true });
      const level = makeTestLevel();

      expect(isNearCover(level, 1.5, 1.5)).toBe(true); // adjacent to outer wall
      expect(isNearCover(level, 4.0, 4.5)).toBe(true); // adjacent to solid crate
      expect(isNearCover(level, 3, 3)).toBe(false); // non-solid rubble only

      for (let i = 0; i < 60; i++) {
        survivalPassiveStep(state, {
          hp: 100,
          maxHp: 100,
          stillSteps: 0,
          level,
          x: 1.5,
          z: 1.5,
        });
      }
      expect(state.overShield).toBeGreaterThan(0);
      expect(state.overShield).toBeLessThanOrEqual(state.overShieldMax);

      // Standing still in open space also regenerates Over-Shield.
      const stillState = createPassiveSkillsState({ reinforced_bulkhead: true });
      for (let i = 0; i < 60; i++) {
        survivalPassiveStep(stillState, {
          hp: 100,
          maxHp: 100,
          stillSteps: i,
          nearCover: false,
        });
      }
      expect(stillState.overShield).toBeGreaterThan(0);

      // Moving away from cover decays Over-Shield after grace steps.
      const initial = state.overShield;
      for (let i = 0; i < PASSIVE_DEFS.reinforced_bulkhead.decayGraceSteps + 20; i++) {
        survivalPassiveStep(state, {
          hp: 100,
          maxHp: 100,
          stillSteps: 0,
          nearCover: false,
        });
      }
      expect(state.overShield).toBeLessThan(initial);
    });
  });

  it('resets transient state on hub return/respawn while preserving unlocks', () => {
    const state = createPassiveSkillsState({
      emergency_capacitor: true,
      reactive_carapace: true,
      evade_phase: true,
    });
    state.cooldowns.emergency_capacitor = 1200;
    state.capacitorShield = 30;
    state.capacitorShieldSteps = 60;
    state.carapaceStacks = 4;
    state.carapaceSteps = 120;
    state.evadePhaseSteps = 45;
    state.evadeDeflectReady = true;

    resetPassiveTransientState(state);

    expect(state.unlocked.emergency_capacitor).toBe(true);
    expect(state.cooldowns.emergency_capacitor).toBe(0);
    expect(state.capacitorShield).toBe(0);
    expect(state.carapaceStacks).toBe(0);
    expect(state.evadePhaseSteps).toBe(0);
    expect(state.evadeDeflectReady).toBe(false);
  });

  it('produces deeply identical PassiveSkillsState across identical seed and 240-step sequences', () => {
    const runSequence = (seed: number) => {
      const rng = createRng(deriveSeed(seed, 'survival-passives-test'));
      const state = createPassiveSkillsState();
      const allPassives: SurvivalPassiveId[] = [...SURVIVAL_PASSIVE_IDS];
      recomputePassiveUnlocks(state, { explicit: allPassives, level: 20 });

      let hp = 100;
      const maxHp = 100;
      let stims = 2;
      let dodgeCd = 0;
      const events: PassiveProcEvent[] = [];

      for (let stepIdx = 0; stepIdx < 240; stepIdx++) {
        if (dodgeCd > 0) dodgeCd--;
        if (stepIdx % 45 === 0 && dodgeCd === 0) {
          onSurvivalDodge(state, events);
          dodgeCd = 37;
        }
        if (stepIdx % 19 === 5) {
          const isProj = rng.chance(0.5);
          const rawDamage = rng.int(12, 48);
          const dmgRes = applySurvivalIncomingDamage(
            state,
            { rawDamage, hp, maxHp, baseArmor: 15, isProjectile: isProj },
            events,
          );
          hp = dmgRes.hp;
        }
        if (stepIdx % 17 === 3 && hp > 0) {
          const kind = rng.chance(0.4) ? 'kill' : 'crit';
          const siphonRes = onSurvivalCritOrKill(state, { kind, hp, maxHp }, events);
          hp = siphonRes.hp;
        }
        const stepRes = survivalPassiveStep(
          state,
          {
            hp,
            maxHp,
            stims,
            stimActive: false,
            stillSteps: stepIdx % 25,
            nearCover: stepIdx % 60 < 20,
            dodgeCooldown: dodgeCd,
          },
          events,
        );
        hp = stepRes.hp;
        stims = stepRes.stims;
        if (stepRes.dodgeCooldownBonusDecrement > 0) {
          dodgeCd = Math.max(0, dodgeCd - stepRes.dodgeCooldownBonusDecrement);
        }
      }

      return { state, hp, stims, events };
    };

    const runA = runSequence(7);
    const runB = runSequence(7);

    expect(runA.state).toEqual(runB.state);
    expect(runA.hp).toBe(runB.hp);
    expect(runA.stims).toBe(runB.stims);
    expect(runA.events).toEqual(runB.events);
  });
});

it('uses staggered hex wall edges at large map coordinates', () => {
  const tiles = new Array<number>(80 * 80).fill(Tile.FLOOR);
  tiles[61 * 80 + 60] = Tile.WALL;
  const level = { w: 80, h: 80, tiles, props: [] };
  const { x, z } = hexToWorld(60, 61);
  expect(isNearCover(level, x + HEX_APOTHEM + 1, z, 1)).toBe(true);
  expect(isNearCover(level, x + HEX_APOTHEM + 1.01, z, 1)).toBe(false);
  expect(isNearCover(level, 60.5, 61.5)).toBe(false);
});
