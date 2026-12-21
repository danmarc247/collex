import { describe, expect, it } from 'vitest';
import {
  ACT2_FOUNDRY_STEP_SECONDS,
  ACT2_FOUNDRY_TICK_HZ,
  ACT2_FOUNDRY_ZONE_IDS,
  ACT2_HAZARD_BOUNDS,
  ACT2_ZONE_HAZARD_PROFILES,
  type Act2FoundryHazardEvent,
  calibrateOutpost2HeatShield,
  createAct2FoundryHazardState,
  createFerrofluidSurgeState,
  createOutpost2HubState,
  createSlagVentSpec,
  createSlagVentState,
  effectivePoolRadius,
  evaluateSlagVentExposure,
  FOUNDRY_SURGE_TIDE_TUNING,
  HEAT_SHIELD_CALIBRATION_TIERS,
  OUTPOST2_RESTOCK_TIERS,
  purchaseOutpost2Consumable,
  repairAtOutpost2Station,
  sampleFerrofluidSurgeAt,
  stepAct2FoundryHazards,
  stepFerrofluidSurgeTide,
  stepSlagVent,
  transitionAct2Zone,
  upgradeOutpost2RestockTier,
} from '../../../src/sim/systems/act2FoundryHazards';

describe('Act II Outpost II (hub_foundry) Operations & Heat-Shield Calibration', () => {
  it('starts at restock tier 1 and advances restock tier and unlocked consumables when credits are spent', () => {
    const hub = createOutpost2HubState();
    expect(hub.hubId).toBe('hub_foundry');
    expect(hub.restockTier).toBe(1);
    expect(hub.unlockedConsumableIds).toEqual(['slag_guard_stim']);

    const denied = upgradeOutpost2RestockTier(hub, 50);
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe('insufficient_credits');
    expect(hub.restockTier).toBe(1);

    const tier2Cost = OUTPOST2_RESTOCK_TIERS[2].upgradeCostFromPrev;
    const upgraded2 = upgradeOutpost2RestockTier(hub, 200);
    expect(upgraded2.ok).toBe(true);
    expect(upgraded2.creditsSpent).toBe(tier2Cost);
    expect(upgraded2.remainingCredits).toBe(200 - tier2Cost);
    expect(hub.restockTier).toBe(2);

    const upgraded3 = upgradeOutpost2RestockTier(hub, 300);
    expect(upgraded3.ok).toBe(true);
    expect(hub.restockTier).toBe(3);

    const maxReached = upgradeOutpost2RestockTier(hub, 1000);
    expect(maxReached.ok).toBe(false);
    expect(maxReached.reason).toBe('max_restock_tier_reached');
  });

  it('sells only consumables that do something, on every tier', () => {
    const withoutEffect = [
      'sodium_coolant_vial',
      'ferro_traction_cleats',
      'cryo_sodium_canister',
      'amber_condenser_cell',
      'crucible_overplate_charge',
    ];
    const hub = createOutpost2HubState();
    for (const tier of [1, 2, 3] as const) {
      hub.restockTier = tier;
      for (const id of withoutEffect) {
        const res = purchaseOutpost2Consumable(hub, id, 500);
        expect(res.ok, `${id} on tier ${tier}`).toBe(false);
        expect(res.remainingCredits).toBe(500);
      }
      expect(purchaseOutpost2Consumable(hub, 'slag_guard_stim', 500).creditsSpent).toBe(30);
    }
  });

  it('applies Outpost II repair discounts across restock tiers and manages heat-shield calibration buff state', () => {
    const hub = createOutpost2HubState();
    const repairTier1 = repairAtOutpost2Station(hub, 20, 100);
    expect(repairTier1.ok).toBe(true);
    expect(repairTier1.creditsSpent).toBe(30);

    // Tier 1 restock gates calibration to MK-I unless bypassed.
    const gated = calibrateOutpost2HeatShield(hub, 2, 500);
    expect(gated.ok).toBe(false);
    expect(gated.reason).toBe('restock_tier_too_low');

    const cal1 = calibrateOutpost2HeatShield(hub, 1, 100);
    expect(cal1.ok).toBe(true);
    expect(hub.heatShield.active).toBe(true);
    expect(hub.heatShield.tier).toBe(1);
    expect(hub.heatShield.thermalResistancePct).toBe(HEAT_SHIELD_CALIBRATION_TIERS[1].thermalResistancePct);
    expect(hub.heatShield.remainingSteps).toBe(HEAT_SHIELD_CALIBRATION_TIERS[1].durationSteps);

    upgradeOutpost2RestockTier(hub, 200);
    const repairTier2 = repairAtOutpost2Station(hub, 20, 100);
    expect(repairTier2.ok).toBe(true);
    expect(repairTier2.creditsSpent).toBeLessThan(repairTier1.creditsSpent);

    const cal2 = calibrateOutpost2HeatShield(hub, 2, 200);
    expect(cal2.ok).toBe(true);
    expect(hub.heatShield.tier).toBe(2);
    expect(hub.heatShield.calibrationCount).toBe(2);
  });

  it('pauses and stabilizes heat-shield charge inside hub_foundry, then ticks down and expires outside', () => {
    const state = createAct2FoundryHazardState({ zoneId: 'hub_foundry', seed: 7 });
    calibrateOutpost2HeatShield(state.hub, 1, 100);
    state.hub.heatShield.shieldCharge = 5;

    for (let i = 0; i < 30; i++) {
      stepAct2FoundryHazards(state, {
        zoneId: 'hub_foundry',
        playerX: 10,
        playerZ: 15,
        inputVelX: 0,
        inputVelZ: 0,
      });
    }
    expect(state.hub.heatShield.remainingSteps).toBe(HEAT_SHIELD_CALIBRATION_TIERS[1].durationSteps);
    expect(state.hub.heatShield.shieldCharge).toBe(HEAT_SHIELD_CALIBRATION_TIERS[1].maxShieldCharge);

    // Move into sodium_lightbox and fast-forward remaining steps to verify expiration event.
    transitionAct2Zone(state, 'sodium_lightbox', 7, { pools: [], vents: [], landmarks: [] });
    state.hub.heatShield.remainingSteps = 3;

    const events: Act2FoundryHazardEvent[] = [];
    for (let i = 0; i < 3; i++) {
      stepAct2FoundryHazards(state, {
        zoneId: 'sodium_lightbox',
        playerX: 0,
        playerZ: 0,
        inputVelX: 0,
        inputVelZ: 0,
        eventSink: events,
      });
    }

    expect(state.hub.heatShield.active).toBe(false);
    expect(state.hub.heatShield.tier).toBe(0);
    expect(events).toContainEqual({
      type: 'heatShieldExpired',
      tick: 33,
      previousTier: 1,
    });
  });
});

describe('Sodium Lightbox Thermal Hazard & Outpost II Buff Mitigation', () => {
  it('uses an exact 1/60 s fixed step and defines all four Act II zones', () => {
    expect(ACT2_FOUNDRY_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
    expect(ACT2_FOUNDRY_TICK_HZ).toBe(60);
    expect(ACT2_FOUNDRY_ZONE_IDS).toEqual([
      'hub_foundry',
      'sodium_lightbox',
      'ferrofluid_forge',
      'amber_dew',
    ]);
  });

  it('accumulates thermal meter deterministically over 60 steps near molten pools and scales with resistance', () => {
    const unshielded = createAct2FoundryHazardState({
      zoneId: 'sodium_lightbox',
      pools: [
        {
          id: 'molten_1',
          kind: 'molten_sodium',
          x: 10,
          z: 10,
          baseRadius: 3.0,
          viscosityCoeff: 0.14,
          slipCoeff: 0.04,
          thermalPerStep: 0.6,
          damagePerStep: 0.2,
        },
      ],
      vents: [],
      landmarks: [],
    });

    const calibrated = createAct2FoundryHazardState({
      zoneId: 'sodium_lightbox',
      pools: [
        {
          id: 'molten_1',
          kind: 'molten_sodium',
          x: 10,
          z: 10,
          baseRadius: 3.0,
          viscosityCoeff: 0.14,
          slipCoeff: 0.04,
          thermalPerStep: 0.6,
          damagePerStep: 0.2,
        },
      ],
      vents: [],
      landmarks: [],
    });
    upgradeOutpost2RestockTier(calibrated.hub, 200);
    calibrateOutpost2HeatShield(calibrated.hub, 2, 200);

    for (let i = 0; i < 60; i++) {
      stepAct2FoundryHazards(unshielded, {
        playerX: 10,
        playerZ: 10,
        inputVelX: 2,
        inputVelZ: 0,
      });
      stepAct2FoundryHazards(calibrated, {
        playerX: 10,
        playerZ: 10,
        inputVelX: 2,
        inputVelZ: 0,
        gearThermalResistPct: 20,
      });
    }

    expect(unshielded.thermalMeter).toBeGreaterThan(30);
    expect(calibrated.thermalMeter).toBeGreaterThan(0);
    expect(calibrated.thermalMeter).toBeLessThan(unshielded.thermalMeter * 0.5);
    expect(calibrated.hub.heatShield.shieldCharge).toBeLessThan(
      HEAT_SHIELD_CALIBRATION_TIERS[2].maxShieldCharge,
    );
  });

  it('triggers thermalOverheat at 100 and clears overheat below cooldown threshold', () => {
    const state = createAct2FoundryHazardState({
      zoneId: 'sodium_lightbox',
      pools: [
        {
          id: 'molten_core',
          kind: 'molten_sodium',
          x: 5,
          z: 5,
          baseRadius: 3.0,
          viscosityCoeff: 0.1,
          slipCoeff: 0,
          thermalPerStep: 2.0,
          damagePerStep: 0,
        },
      ],
      vents: [],
      landmarks: [],
    });

    const events: Act2FoundryHazardEvent[] = [];
    for (let i = 0; i < 60; i++) {
      stepAct2FoundryHazards(state, {
        playerX: 5,
        playerZ: 5,
        inputVelX: 0,
        inputVelZ: 0,
        eventSink: events,
      });
    }

    expect(state.thermalMeter).toBe(ACT2_HAZARD_BOUNDS.maxThermalMeter);
    expect(state.overheated).toBe(true);
    expect(state.lastDamageTaken).toBeGreaterThan(0);
    expect(state.lastBurnBuildup).toBeGreaterThan(0);
    expect(events.some((e) => e.type === 'thermalOverheat')).toBe(true);

    // Move out of pool to a cooling landmark until below cooldown target.
    state.landmarks.push({
      id: 'cool_pylon',
      kind: 'heat_sink_pylon',
      x: 30,
      z: 30,
      shieldRadius: 4,
      thermalShieldPct: 0.8,
      coolingBonusPerStep: 0.6,
      resonanceDampening: 0.5,
    });
    for (let i = 0; i < 60; i++) {
      stepAct2FoundryHazards(state, {
        playerX: 30,
        playerZ: 30,
        inputVelX: 0,
        inputVelZ: 0,
      });
    }
    expect(state.thermalMeter).toBeLessThanOrEqual(
      ACT2_ZONE_HAZARD_PROFILES.sodium_lightbox.overheatCooldownTarget,
    );
    expect(state.overheated).toBe(false);
  });
});

describe('Telegraphed Slag Furnace Vent Pulses', () => {
  it('transitions deterministically idle -> telegraph -> erupting -> cooldown with accurate countdowns', () => {
    const spec = createSlagVentSpec({
      id: 'vent_alpha',
      x: 12,
      z: 12,
      idleSteps: 10,
      telegraphSteps: 5,
      activeSteps: 3,
      cooldownSteps: 2,
      phaseOffsetSteps: 0,
    });
    const vent = createSlagVentState(spec);
    expect(vent.phase).toBe('idle');
    expect(vent.stepsUntilEruption).toBe(15);

    for (let i = 0; i < 10; i++) stepSlagVent(vent);
    expect(vent.phase).toBe('telegraph');
    expect(vent.justTelegraphed).toBe(true);
    expect(vent.telegraphProgress).toBeCloseTo(0.2, 4);
    expect(vent.stepsUntilEruption).toBe(5);

    for (let i = 0; i < 4; i++) stepSlagVent(vent);
    expect(vent.phase).toBe('telegraph');
    expect(vent.telegraphProgress).toBe(1);
    expect(vent.stepsUntilEruption).toBe(1);

    stepSlagVent(vent);
    expect(vent.phase).toBe('erupting');
    expect(vent.justErupted).toBe(true);
    expect(vent.eruptionCount).toBe(1);
    expect(vent.stepsUntilEruption).toBe(0);

    for (let i = 0; i < 3; i++) stepSlagVent(vent);
    expect(vent.phase).toBe('cooldown');

    for (let i = 0; i < 2; i++) stepSlagVent(vent);
    expect(vent.phase).toBe('idle');
  });

  it('evaluates radial & cone exposure, emits telegraph/erupt events, and applies thermal/damage unless dodging', () => {
    const coneVent = createSlagVentState(
      createSlagVentSpec({
        id: 'vent_cone',
        x: 10,
        z: 10,
        shape: 'cone',
        directionRad: 0, // +z
        coneHalfAngleRad: Math.PI / 6,
        radius: 4,
      }),
    );
    expect(evaluateSlagVentExposure(coneVent, 10, 12.5).inZone).toBe(true);
    expect(evaluateSlagVentExposure(coneVent, 10, 7.5).inZone).toBe(false);

    const radialVent = createSlagVentState(
      createSlagVentSpec({
        id: 'vent_radial',
        x: 10,
        z: 10,
        idleSteps: 2,
        telegraphSteps: 3,
        activeSteps: 2,
        cooldownSteps: 3,
        radius: 3.0,
        pulseDamagePerStep: 5,
        thermalHeatSpikePerStep: 6,
      }),
    );

    const state = createAct2FoundryHazardState({
      zoneId: 'sodium_lightbox',
      pools: [],
      vents: [radialVent],
      landmarks: [],
    });

    const events: Act2FoundryHazardEvent[] = [];
    // Steps 1..2 -> telegraph starts on step 2
    for (let i = 0; i < 4; i++) {
      const res = stepAct2FoundryHazards(state, {
        playerX: 11,
        playerZ: 10,
        inputVelX: 0,
        inputVelZ: 0,
        eventSink: events,
      });
      expect(res.eruptingVents).toHaveLength(0);
    }
    expect(events.some((e) => e.type === 'ventTelegraph' && e.ventId === 'vent_radial')).toBe(true);

    // Step 5: eruption begins
    const eruptRes = stepAct2FoundryHazards(state, {
      playerX: 11,
      playerZ: 10,
      inputVelX: 0,
      inputVelZ: 0,
      eventSink: events,
    });
    expect(eruptRes.eruptingVents).toHaveLength(1);
    expect(eruptRes.damageTaken).toBeGreaterThan(0);
    expect(eruptRes.impulseX).toBeGreaterThan(0);
    expect(events.some((e) => e.type === 'ventErupt' && e.ventId === 'vent_radial')).toBe(true);

    // Step 6: dodging avoids pulse damage
    const dodgeRes = stepAct2FoundryHazards(state, {
      playerX: 11,
      playerZ: 10,
      inputVelX: 0,
      inputVelZ: 0,
      dodging: true,
    });
    expect(dodgeRes.eruptingVents).toHaveLength(1);
    expect(dodgeRes.damageTaken).toBe(0);
  });
});

describe('Ferrofluid Forge Surge Tides, Viscosity Slow & Lateral Slip', () => {
  it('matches stepFerrofluidSurgeTide bit-for-bit with sampleFerrofluidSurgeAt across full cycles', () => {
    const stepped = createFerrofluidSurgeState(0);
    const seenPhases = new Set<string>([stepped.phase]);

    for (let tick = 1; tick <= FOUNDRY_SURGE_TIDE_TUNING.totalCycleSteps * 2; tick++) {
      stepFerrofluidSurgeTide(stepped);
      const sampled = sampleFerrofluidSurgeAt(tick);
      expect(stepped).toEqual(sampled);
      seenPhases.add(stepped.phase);
    }

    expect([...seenPhases]).toEqual(['ebb', 'rising', 'high_surge', 'receding']);
  });

  it('expands ferrofluid pool radius during surge and applies viscosity slowdown, lateral slip, and magnetic impulse', () => {
    const pool = {
      id: 'ferro_test',
      kind: 'ferrofluid' as const,
      x: 10,
      z: 10,
      baseRadius: 3.0,
      viscosityCoeff: 0.42,
      slipCoeff: 0.35,
      thermalPerStep: 0.1,
      damagePerStep: 0,
    };

    const ebbSurge = createFerrofluidSurgeState(10);
    const highSurge = createFerrofluidSurgeState(
      FOUNDRY_SURGE_TIDE_TUNING.ebbSteps + FOUNDRY_SURGE_TIDE_TUNING.risingSteps + 10,
    );
    expect(ebbSurge.phase).toBe('ebb');
    expect(highSurge.phase).toBe('high_surge');
    expect(effectivePoolRadius(pool, highSurge, 'ferrofluid_forge')).toBeGreaterThan(
      effectivePoolRadius(pool, ebbSurge, 'ferrofluid_forge'),
    );

    const state = createAct2FoundryHazardState({
      zoneId: 'ferrofluid_forge',
      pools: [pool],
      vents: [],
      landmarks: [],
      initialSurgeStep: FOUNDRY_SURGE_TIDE_TUNING.ebbSteps + FOUNDRY_SURGE_TIDE_TUNING.risingSteps,
    });

    const res = stepAct2FoundryHazards(state, {
      playerX: 10,
      playerZ: 10,
      inputVelX: 6.0,
      inputVelZ: 0,
    });

    expect(res.surgePhase).toBe('high_surge');
    expect(res.speedMultiplier).toBeLessThan(0.6);
    expect(Math.hypot(res.slipVelX, res.slipVelZ)).toBeGreaterThan(0.5);
    expect(Math.abs(res.slipVelZ)).toBeGreaterThan(0.5); // lateral perpendicular to +x input
    expect(Math.hypot(res.impulseX, res.impulseZ)).toBeGreaterThan(1.0);
    expect(res.resolvedVelX).not.toBe(6.0);
  });
});

describe('Amber Dew Density, Resonance Pacing & Landmark Thermal Shielding', () => {
  it('regulates movement speed in amber dew pools and grants thermal shielding near landmarks', () => {
    const amberPool = {
      id: 'amber_1',
      kind: 'amber_dew' as const,
      x: 10,
      z: 10,
      baseRadius: 3.5,
      viscosityCoeff: 0.55,
      slipCoeff: 0.08,
      thermalPerStep: 0.35,
      damagePerStep: 0,
    };
    const landmark = {
      id: 'amber_condenser_1',
      kind: 'amber_condenser' as const,
      x: 18,
      z: 10,
      shieldRadius: 4.0,
      thermalShieldPct: 0.75,
      coolingBonusPerStep: 0.35,
      resonanceDampening: 0.65,
    };

    const exposed = createAct2FoundryHazardState({
      zoneId: 'amber_dew',
      pools: [amberPool],
      vents: [],
      landmarks: [landmark],
    });
    const shielded = createAct2FoundryHazardState({
      zoneId: 'amber_dew',
      pools: [{ ...amberPool, x: 18, z: 10 }],
      vents: [],
      landmarks: [landmark],
    });

    let lastExposedSpeed = 1;
    for (let i = 0; i < 120; i++) {
      const r1 = stepAct2FoundryHazards(exposed, {
        playerX: 10,
        playerZ: 10,
        inputVelX: 5,
        inputVelZ: 0,
      });
      lastExposedSpeed = r1.speedMultiplier;

      const r2 = stepAct2FoundryHazards(shielded, {
        playerX: 18,
        playerZ: 10,
        inputVelX: 5,
        inputVelZ: 0,
      });
      expect(r2.inLandmarkShield).toBe(true);
      expect(r2.landmarkShieldPct).toBeCloseTo(0.75, 4);
    }

    expect(lastExposedSpeed).toBeLessThan(0.5);
    expect(exposed.thermalMeter).toBeGreaterThan(shielded.thermalMeter * 2);
  });
});

describe('Act II Hazards Determinism', () => {
  it('produces bit-for-bit identical states and events across runs with identical seeds and inputs', () => {
    const a = createAct2FoundryHazardState({ zoneId: 'ferrofluid_forge', seed: 42 });
    const b = createAct2FoundryHazardState({ zoneId: 'ferrofluid_forge', seed: 42 });

    calibrateOutpost2HeatShield(a.hub, 1, 100);
    calibrateOutpost2HeatShield(b.hub, 1, 100);

    const eventsA: Act2FoundryHazardEvent[] = [];
    const eventsB: Act2FoundryHazardEvent[] = [];

    for (let i = 0; i < 600; i++) {
      const x = 10 + Math.sin(i * 0.05) * 6;
      const z = 12 + Math.cos(i * 0.04) * 4;
      const vx = Math.cos(i * 0.05) * 5;
      const vz = -Math.sin(i * 0.04) * 4;

      const resA = stepAct2FoundryHazards(a, {
        playerX: x,
        playerZ: z,
        inputVelX: vx,
        inputVelZ: vz,
        eventSink: eventsA,
      });
      const resB = stepAct2FoundryHazards(b, {
        playerX: x,
        playerZ: z,
        inputVelX: vx,
        inputVelZ: vz,
        eventSink: eventsB,
      });

      expect(resA).toEqual(resB);
    }

    expect(a).toEqual(b);
    expect(eventsA).toEqual(eventsB);
  });
});
