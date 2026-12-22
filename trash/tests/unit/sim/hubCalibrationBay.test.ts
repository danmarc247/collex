import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROJECTION_SANCTUARY } from '../../../src/sim/level/hubs/projection_sanctuary';
import { step } from '../../../src/sim/step';
import {
  CALIBRATION_AILMENT_DEFS,
  CALIBRATION_BAY_HP_FLOOR,
  CALIBRATION_FIXED_STEP_S,
  castCalibrationSkill,
  createHubCalibrationBay,
  DEFAULT_CALIBRATION_LAYOUT,
  HAZARD_PAD_KINDS,
  resetSkillsAndEnergy,
  SURVIVAL_PASSIVE_IDS,
  SURVIVAL_PASSIVE_TUNING,
  setCalibrationPassiveUnlocked,
  snapshotHubCalibrationBay,
  stepHubCalibrationBay,
  syncHubCalibrationBayWithSim,
  toggleHazardPad,
  triggerSimulateCriticalHit,
} from '../../../src/sim/systems/hubCalibrationBay';
import { Health, Player, Position, Run } from '../../../src/sim/traits';
import { actions, makeSim, must, placePlayer } from './helpers';

describe('Outpost-04 Ailment & Skill Calibration Rig (src/sim/systems/hubCalibrationBay.ts)', () => {
  it('contains zero Three.js, DOM, Math.random, or wall-clock calls', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/sim/systems/hubCalibrationBay.ts'), 'utf8');
    expect(source).not.toMatch(/\bfrom\s+['"]three/);
    expect(source).not.toMatch(/\b(window|document|HTMLElement|navigator)\b/);
    expect(source).not.toMatch(/\bMath\.random\s*\(/);
    expect(source).not.toMatch(/\b(Date\.now|performance\.now)\s*\(/);
  });

  it('places all default calibration pads on walkable open floor tiles in Outpost-04 (projection_sanctuary)', () => {
    const map = PROJECTION_SANCTUARY.map;
    const locations = [
      DEFAULT_CALIBRATION_LAYOUT.pads.thermal_coil,
      DEFAULT_CALIBRATION_LAYOUT.pads.coolant_leak,
      DEFAULT_CALIBRATION_LAYOUT.pads.arc_plate,
      DEFAULT_CALIBRATION_LAYOUT.critSwitch,
      DEFAULT_CALIBRATION_LAYOUT.resetPad,
    ];
    for (const loc of locations) {
      const gx = Math.floor(loc.x);
      const gz = Math.floor(loc.z);
      const tile = map[gz]?.[gx];
      expect(tile).toBe('.');
    }
  });

  it('is 100% deterministic across 60+ fixed steps with identical inputs and emits frozen snapshots', () => {
    const bayA = createHubCalibrationBay();
    const bayB = createHubCalibrationBay();

    const coil = DEFAULT_CALIBRATION_LAYOUT.pads.thermal_coil;
    for (let i = 0; i < 60; i++) {
      stepHubCalibrationBay(bayA, { x: coil.x, z: coil.z });
      stepHubCalibrationBay(bayB, { x: coil.x, z: coil.z });
    }
    stepHubCalibrationBay(bayA, { x: coil.x, z: coil.z, simulateCriticalHit: true });
    stepHubCalibrationBay(bayB, { x: coil.x, z: coil.z, simulateCriticalHit: true });

    const snapA = snapshotHubCalibrationBay(bayA);
    const snapB = snapshotHubCalibrationBay(bayB);

    expect(snapA).toEqual(snapB);
    expect(snapA.tick).toBe(61);
    expect(snapA.ailments.burn.active).toBe(true);
    expect(Object.isFrozen(snapA)).toBe(true);
    expect(Object.isFrozen(snapA.player)).toBe(true);
    expect(Object.isFrozen(snapA.ailments.burn)).toBe(true);
    expect(Object.isFrozen(snapA.passives)).toBe(true);
    expect(Object.isFrozen(snapA.skills)).toBe(true);
  });

  it('accumulates Burn on thermal_coil pad with TSL glow and enforces non-lethal HP >= 1 floor', () => {
    const bay = createHubCalibrationBay({ player: { hp: 5, hpMax: 100 } });
    const coil = DEFAULT_CALIBRATION_LAYOUT.pads.thermal_coil;
    const stepsToTrigger = Math.ceil(
      CALIBRATION_AILMENT_DEFS.burn.threshold / CALIBRATION_AILMENT_DEFS.burn.buildupPerStep,
    );

    // Step onto thermal coil pad until Burn activates.
    for (let i = 0; i < stepsToTrigger; i++) {
      stepHubCalibrationBay(bay, { x: coil.x, z: coil.z });
    }

    let snap = snapshotHubCalibrationBay(bay);
    expect(snap.pads.thermal_coil.playerOnPad).toBe(true);
    expect(snap.pads.thermal_coil.glowIntensity).toBe(1);
    expect(snap.ailments.burn.active).toBe(true);
    expect(snap.ailments.burn.stacks).toBeGreaterThanOrEqual(1);
    expect(snap.indicators.burnFlameActive).toBe(true);
    expect(snap.indicators.activeGlowHex).toBe(CALIBRATION_AILMENT_DEFS.burn.glowColorHex);
    expect(snap.indicators.activeGlowIntensity).toBeGreaterThan(0.5);
    expect(snap.events.some((e) => e.type === 'ailmentApply' && e.ailment === 'burn')).toBe(true);

    // Continue standing on pad for 300 ticks: DoT fires repeatedly, HP clamps safely at >= 1, never dies.
    for (let i = 0; i < 300; i++) {
      stepHubCalibrationBay(bay, { x: coil.x, z: coil.z });
      expect(bay.player.hp).toBeGreaterThanOrEqual(CALIBRATION_BAY_HP_FLOOR);
      expect(bay.player.dead).toBe(false);
    }

    snap = snapshotHubCalibrationBay(bay);
    expect(snap.player.hp).toBe(CALIBRATION_BAY_HP_FLOOR);
    expect(snap.player.dead).toBe(false);
  });

  it('accumulates Poison on coolant_leak pad with active visual indicators and HP >= 1 floor', () => {
    const bay = createHubCalibrationBay({ player: { hp: 3, hpMax: 100 } });
    const leak = DEFAULT_CALIBRATION_LAYOUT.pads.coolant_leak;
    const stepsToTrigger = Math.ceil(
      CALIBRATION_AILMENT_DEFS.poison.threshold / CALIBRATION_AILMENT_DEFS.poison.buildupPerStep,
    );

    for (let i = 0; i < stepsToTrigger; i++) {
      stepHubCalibrationBay(bay, { x: leak.x, z: leak.z });
    }

    const snap = snapshotHubCalibrationBay(bay);
    expect(snap.pads.coolant_leak.playerOnPad).toBe(true);
    expect(snap.ailments.poison.active).toBe(true);
    expect(snap.indicators.poisonAuraActive).toBe(true);
    expect(snap.indicators.activeGlowHex).toBe(CALIBRATION_AILMENT_DEFS.poison.glowColorHex);
    expect(snap.events.some((e) => e.type === 'ailmentApply' && e.ailment === 'poison')).toBe(true);

    for (let i = 0; i < 180; i++) {
      stepHubCalibrationBay(bay, { x: leak.x, z: leak.z });
      expect(bay.player.hp).toBeGreaterThanOrEqual(CALIBRATION_BAY_HP_FLOOR);
      expect(bay.player.dead).toBe(false);
    }
  });

  it('accumulates Shock on arc_plate pad with electric arc indicators and safe energy pulse drain', () => {
    const bay = createHubCalibrationBay({ player: { hp: 50, hpMax: 100, energy: 100, energyMax: 100 } });
    const arc = DEFAULT_CALIBRATION_LAYOUT.pads.arc_plate;
    const stepsToTrigger = Math.ceil(
      CALIBRATION_AILMENT_DEFS.shock.threshold / CALIBRATION_AILMENT_DEFS.shock.buildupPerStep,
    );

    for (let i = 0; i < stepsToTrigger; i++) {
      stepHubCalibrationBay(bay, { x: arc.x, z: arc.z });
    }

    let snap = snapshotHubCalibrationBay(bay);
    expect(snap.pads.arc_plate.playerOnPad).toBe(true);
    expect(snap.ailments.shock.active).toBe(true);
    expect(snap.indicators.electricArcActive).toBe(true);
    expect(snap.indicators.activeGlowHex).toBe(CALIBRATION_AILMENT_DEFS.shock.glowColorHex);

    // Advance through a shock tick interval to observe safe energy pulse drain.
    for (let i = 0; i < CALIBRATION_AILMENT_DEFS.shock.tickIntervalSteps; i++) {
      stepHubCalibrationBay(bay, { x: arc.x, z: arc.z });
    }

    snap = snapshotHubCalibrationBay(bay);
    expect(snap.player.energy).toBeLessThan(100);
    expect(snap.player.energy).toBeGreaterThanOrEqual(0);
    expect(snap.player.hp).toBe(50);
  });

  it('supports toggling industrial hazard pads on and off', () => {
    const bay = createHubCalibrationBay();
    const coil = DEFAULT_CALIBRATION_LAYOUT.pads.thermal_coil;

    expect(toggleHazardPad(bay, 'thermal_coil', false)).toBe(false);
    expect(bay.events.some((e) => e.type === 'padToggle' && e.padId === 'thermal_coil' && !e.enabled)).toBe(
      true,
    );

    for (let i = 0; i < 40; i++) {
      stepHubCalibrationBay(bay, { x: coil.x, z: coil.z });
    }
    let snap = snapshotHubCalibrationBay(bay);
    expect(snap.pads.thermal_coil.enabled).toBe(false);
    expect(snap.pads.thermal_coil.playerOnPad).toBe(false);
    expect(snap.pads.thermal_coil.glowIntensity).toBe(0);
    expect(snap.ailments.burn.buildup).toBe(0);
    expect(snap.ailments.burn.active).toBe(false);

    // Toggle back on without passing an explicit boolean (flip).
    expect(toggleHazardPad(bay, 'thermal_coil')).toBe(true);
    for (let i = 0; i < 5; i++) {
      stepHubCalibrationBay(bay, { x: coil.x, z: coil.z });
    }
    snap = snapshotHubCalibrationBay(bay);
    expect(snap.pads.thermal_coil.enabled).toBe(true);
    expect(snap.pads.thermal_coil.playerOnPad).toBe(true);
    expect(snap.ailments.burn.buildup).toBeGreaterThan(0);
  });

  it('decays partial ailment buildup back to zero after leaving a hazard pad', () => {
    const bay = createHubCalibrationBay();
    const leak = DEFAULT_CALIBRATION_LAYOUT.pads.coolant_leak;

    // Accumulate partial buildup (10 steps = 40 < 100 threshold).
    for (let i = 0; i < 10; i++) {
      stepHubCalibrationBay(bay, { x: leak.x, z: leak.z });
    }
    expect(bay.ailments.poison.active).toBe(false);
    expect(bay.ailments.poison.buildup).toBe(40);

    // Step off pad and wait decayDelaySteps + decay time.
    const totalWait =
      CALIBRATION_AILMENT_DEFS.poison.decayDelaySteps +
      Math.ceil(40 / CALIBRATION_AILMENT_DEFS.poison.decayPerStep);
    for (let i = 0; i < totalWait; i++) {
      stepHubCalibrationBay(bay, { x: 23.5, z: 17.5 });
    }

    const snap = snapshotHubCalibrationBay(bay);
    expect(snap.ailments.poison.buildup).toBe(0);
    expect(snap.ailments.poison.glowIntensity).toBe(0);
  });

  it('immediately extinguishes Burn on dodge and cleanses Poison on stim usage', () => {
    const bay = createHubCalibrationBay({ player: { hp: 50, hpMax: 100 } });
    const coil = DEFAULT_CALIBRATION_LAYOUT.pads.thermal_coil;
    const leak = DEFAULT_CALIBRATION_LAYOUT.pads.coolant_leak;

    // Activate Burn on thermal coil.
    for (let i = 0; i < 25; i++) {
      stepHubCalibrationBay(bay, { x: coil.x, z: coil.z });
    }
    expect(bay.ailments.burn.active).toBe(true);

    // Step off coil and execute dodge -> Burn immediately cleared & glow dissipates.
    stepHubCalibrationBay(bay, { x: 23.5, z: 17.5, dodge: true });
    let snap = snapshotHubCalibrationBay(bay);
    expect(snap.ailments.burn.active).toBe(false);
    expect(snap.ailments.burn.remainingSteps).toBe(0);
    expect(snap.ailments.burn.stacks).toBe(0);
    expect(snap.ailments.burn.glowIntensity).toBe(0);
    expect(snap.indicators.burnFlameActive).toBe(false);
    expect(
      snap.events.some((e) => e.type === 'ailmentCleanse' && e.ailment === 'burn' && e.reason === 'dodge'),
    ).toBe(true);

    // Activate Poison on coolant leak.
    for (let i = 0; i < 30; i++) {
      stepHubCalibrationBay(bay, { x: leak.x, z: leak.z });
    }
    expect(bay.ailments.poison.active).toBe(true);

    // Step off leak and use healing stim -> Poison immediately cleared + immunity granted.
    stepHubCalibrationBay(bay, { x: 23.5, z: 17.5, useStim: true });
    snap = snapshotHubCalibrationBay(bay);
    expect(snap.ailments.poison.active).toBe(false);
    expect(snap.ailments.poison.remainingSteps).toBe(0);
    expect(snap.ailments.poison.stacks).toBe(0);
    expect(snap.ailments.poison.immunitySteps).toBe(CALIBRATION_AILMENT_DEFS.poison.immunitySteps);
    expect(snap.indicators.poisonAuraActive).toBe(false);
    expect(
      snap.events.some((e) => e.type === 'ailmentCleanse' && e.ailment === 'poison' && e.reason === 'stim'),
    ).toBe(true);
  });

  it('triggers Simulate Critical Hit switch for all survival passives without permanent HP loss', () => {
    const bay = createHubCalibrationBay({ player: { hp: 72, hpMax: 100 } });
    const critSwitch = DEFAULT_CALIBRATION_LAYOUT.critSwitch;

    // Stand on switch and interact.
    stepHubCalibrationBay(bay, { x: critSwitch.x, z: critSwitch.z, interact: true });

    let snap = snapshotHubCalibrationBay(bay);
    expect(snap.critSwitch.playerOnSwitch).toBe(true);
    expect(snap.critSwitch.triggerCount).toBe(1);
    expect(snap.events).toContainEqual(
      expect.objectContaining({
        type: 'simulateCriticalHit',
        simulatedDamage: expect.any(Number),
        hpBefore: 72,
        hpAfter: 72,
        triggeredPassives: expect.arrayContaining([...SURVIVAL_PASSIVE_IDS]),
      }),
    );
    expect(snap.player.hp).toBe(72);
    expect(snap.player.dead).toBe(false);

    for (const pid of SURVIVAL_PASSIVE_IDS) {
      expect(snap.events.some((e) => e.type === 'passiveProc' && e.simulated && e.passiveId === pid)).toBe(
        true,
      );
    }
    expect(
      snap.events.some((e) => e.type === 'simulateCriticalHit' && e.hpBefore === 72 && e.hpAfter === 72),
    ).toBe(true);

    expect(snap.passives.capacitorShield).toBe(
      Math.round(100 * SURVIVAL_PASSIVE_TUNING.emergencyCapacitorShieldShare),
    );
    expect(snap.passives.cooldowns.emergency_capacitor).toBe(
      SURVIVAL_PASSIVE_TUNING.emergencyCapacitorCooldownSteps,
    );
    expect(snap.passives.carapaceStacks).toBe(1);
    expect(snap.passives.carapaceDrPct).toBe(SURVIVAL_PASSIVE_TUNING.reactiveCarapaceDrPerStackPct);
    expect(snap.passives.evadePhaseSteps).toBe(SURVIVAL_PASSIVE_TUNING.evadePhaseDurationSteps);
    expect(snap.passives.siphonCharges).toBe(1);

    // Triggering again while Emergency Capacitor is on cooldown skips Emergency Capacitor but stacks Carapace up to 5.
    for (let i = 0; i < 6; i++) {
      bay.events.length = 0;
      const res = triggerSimulateCriticalHit(bay);
      expect(res.hpBefore).toBe(72);
      expect(res.hpAfter).toBe(72);
      expect(res.triggeredPassives).not.toContain('emergency_capacitor');
      expect(res.triggeredPassives).toContain('reactive_carapace');
    }

    snap = snapshotHubCalibrationBay(bay);
    expect(snap.passives.carapaceStacks).toBe(SURVIVAL_PASSIVE_TUNING.reactiveCarapaceMaxStacks);
    expect(snap.passives.carapaceDrPct).toBe(35);

    // Locking a passive excludes it from evaluation.
    setCalibrationPassiveUnlocked(bay, 'evade_phase', false);
    bay.events.length = 0;
    const lockedRes = triggerSimulateCriticalHit(bay);
    expect(lockedRes.triggeredPassives).not.toContain('evade_phase');
  });

  it('resets all active skill 1-2-3-4 cooldowns, charges, and full energy on the reset pad', () => {
    const bay = createHubCalibrationBay({ player: { energy: 100, energyMax: 100, dodgeCooldown: 20 } });

    // Cast all 4 skills (slot 2 has 2 charges, cast twice to drain charges).
    expect(castCalibrationSkill(bay, 1)).toBe(true);
    expect(castCalibrationSkill(bay, 2)).toBe(true);
    expect(castCalibrationSkill(bay, 2)).toBe(true);
    expect(castCalibrationSkill(bay, 3)).toBe(true);
    // Remaining energy after 20+25+25+30 = 100 is 0, so slot 4 is blocked until energy is available.
    expect(castCalibrationSkill(bay, 4)).toBe(false);

    // Refill enough energy for slot 4 and cast it too so all 4 slots are on cooldown.
    bay.player.energy = 40;
    expect(castCalibrationSkill(bay, 4)).toBe(true);

    // Also put Emergency Capacitor on cooldown via Simulate Crit.
    triggerSimulateCriticalHit(bay);

    expect(bay.skills.every((s) => s.cooldownSteps > 0)).toBe(true);
    expect(bay.player.energy).toBe(5);
    expect(bay.passives.cooldowns.emergency_capacitor).toBeGreaterThan(0);

    // Step player onto the reset pad.
    const resetPad = DEFAULT_CALIBRATION_LAYOUT.resetPad;
    stepHubCalibrationBay(bay, { x: resetPad.x, z: resetPad.z });

    const snap = snapshotHubCalibrationBay(bay);
    expect(snap.resetPad.playerOnPad).toBe(true);
    expect(snap.player.energy).toBe(snap.player.energyMax);
    expect(snap.player.dodgeCooldown).toBe(0);
    for (const slot of snap.skills) {
      expect(slot.cooldownSteps).toBe(0);
      expect(slot.charges).toBe(slot.maxCharges);
    }
    expect(snap.passives.cooldowns.emergency_capacitor).toBe(0);
    expect(snap.events.some((e) => e.type === 'calibrationReset' && e.slotsReset.length === 4)).toBe(true);

    // Direct resetSkillsAndEnergy helper also resets everything cleanly.
    expect(castCalibrationSkill(bay, 1)).toBe(true);
    const direct = resetSkillsAndEnergy(bay);
    expect(direct.slotsReset).toEqual([1, 2, 3, 4]);
    expect(direct.energyRestored).toBe(100);
    expect(bay.skills[0].cooldownSteps).toBe(0);
  });

  it('supports multi-step dt advancement and synchronizes safely with a Koota Sim in hub', () => {
    const bayA = createHubCalibrationBay();
    const bayB = createHubCalibrationBay();
    const coil = DEFAULT_CALIBRATION_LAYOUT.pads.thermal_coil;

    // 1.0 s dt === 60 fixed steps of 1/60 s.
    stepHubCalibrationBay(bayA, { x: coil.x, z: coil.z }, 1.0);
    for (let i = 0; i < 60; i++) {
      stepHubCalibrationBay(bayB, { x: coil.x, z: coil.z }, CALIBRATION_FIXED_STEP_S);
    }
    expect(snapshotHubCalibrationBay(bayA)).toEqual(snapshotHubCalibrationBay(bayB));

    // Synchronize with a real Koota Sim in Outpost-04 hub.
    const sim = makeSim({ scene: 'hub', seed: 7 });
    const bay = createHubCalibrationBay();
    const pe = must(sim.player);
    pe.set(Health, { hp: 4, max: 100 });
    placePlayer(sim, coil.x, coil.z);

    // Step Koota sim + calibration bay on thermal coil without lethal death.
    for (let i = 0; i < 120; i++) {
      const a = actions();
      step(sim, a);
      syncHubCalibrationBayWithSim(bay, sim, a);
    }
    expect(must(pe.get(Health)).hp).toBeGreaterThanOrEqual(CALIBRATION_BAY_HP_FLOOR);
    expect(must(sim.world.get(Run)).flow).toBe('playing');
    expect(bay.ailments.burn.active).toBe(true);

    // Dodge in Koota sim extinguishes Burn in the synced bay.
    const dodgeAct = actions({ dodge: true });
    step(sim, dodgeAct);
    const afterDodge = syncHubCalibrationBayWithSim(bay, sim, dodgeAct);
    expect(afterDodge.ailments.burn.active).toBe(false);

    // Walk onto reset pad restores Player energy & clears dodgeCooldown.
    const resetPad = DEFAULT_CALIBRATION_LAYOUT.resetPad;
    const plBefore = must(pe.get(Player));
    expect(plBefore.energy).toBeLessThan(plBefore.energyMax);
    placePlayer(sim, resetPad.x, resetPad.z);
    const idleAct = actions();
    step(sim, idleAct);
    const afterReset = syncHubCalibrationBayWithSim(bay, sim, idleAct);
    expect(afterReset.resetPad.playerOnPad).toBe(true);
    expect(must(pe.get(Player)).energy).toBe(must(pe.get(Player)).energyMax);
    expect(must(pe.get(Player)).dodgeCooldown).toBe(0);

    // Verify all 3 hazard pad kinds are defined cleanly.
    expect(HAZARD_PAD_KINDS).toEqual(['thermal_coil', 'coolant_leak', 'arc_plate']);
    expect(Math.abs(must(pe.get(Position)).x - resetPad.x)).toBeLessThanOrEqual(resetPad.halfExtentX);
  });
});
