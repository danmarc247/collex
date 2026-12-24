import { clamp } from '../internal';
import { round4 } from './constants';
import { cleatsStep, coolantStep } from './consumables';
import { computeThermalMagneticResonance, effectivePoolRadius } from './exposure';
import { awayFromHeatSources, heatWarningStep } from './heat';
import { stepHeatShieldCalibration } from './outpost';
import { ACT2_HAZARD_BOUNDS, ACT2_ZONE_HAZARD_PROFILES, type FoundryPoolKind } from './profiles';
import { stepFerrofluidSurgeTide } from './tide';
import type {
  Act2FoundryHazardEvent,
  Act2FoundryHazardState,
  Act2HazardStepInput,
  Act2HazardStepResult,
} from './types';
import { evaluateSlagVentExposure, type SlagVentState, stepSlagVent } from './vents';

/**
 * Advances the Sector II Foundry Hazards, Ferrofluid Surge Tides, Telegraphed Slag Furnace Vents,
 * Thermal Accumulation, Landmark Shielding, and Velocity/Slip physics by exactly 1 fixed step (1/60 s).
 */
export function stepAct2FoundryHazards(
  state: Act2FoundryHazardState,
  input: Act2HazardStepInput,
): Act2HazardStepResult {
  const zoneId = input.zoneId ?? state.zoneId;
  state.zoneId = zoneId;
  state.tick += 1;

  const profile = ACT2_ZONE_HAZARD_PROFILES[zoneId];
  const events: Act2FoundryHazardEvent[] = [];
  const pushEvent = (ev: Act2FoundryHazardEvent): void => {
    events.push(ev);
    if (input.eventSink) input.eventSink.push(ev);
  };

  // 1. Outpost II Heat-Shield calibration state tick
  const shieldTick = stepHeatShieldCalibration(state.hub.heatShield, zoneId);
  if (shieldTick.expired) {
    pushEvent({
      type: 'heatShieldExpired',
      tick: state.tick,
      previousTier: shieldTick.previousTier,
    });
  }

  // 2. Ferrofluid surge tide tick (advances deterministically every step)
  const surgeStep = stepFerrofluidSurgeTide(state.surge);
  if (surgeStep.phaseChanged && profile.hasFerrofluidSurgeTides) {
    pushEvent({
      type: 'ferroSurgePhase',
      tick: state.tick,
      phase: state.surge.phase,
      surgeLevel: state.surge.surgeLevel,
      cycleIndex: state.surge.cycleIndex,
    });
  }

  // 3. Slag furnace vent pulse telegraphs & eruptions
  const telegraphedVents: SlagVentState[] = [];
  const eruptingVents: SlagVentState[] = [];
  const activeVentIds: string[] = [];
  const telegraphedVentIds: string[] = [];

  for (const vent of state.vents) {
    stepSlagVent(vent);
    if (vent.justTelegraphed) {
      pushEvent({
        type: 'ventTelegraph',
        tick: state.tick,
        ventId: vent.spec.id,
        x: vent.spec.x,
        z: vent.spec.z,
        radius: vent.spec.radius,
        telegraphSteps: vent.spec.telegraphSteps,
      });
    }
    if (vent.justErupted) {
      pushEvent({
        type: 'ventErupt',
        tick: state.tick,
        ventId: vent.spec.id,
        x: vent.spec.x,
        z: vent.spec.z,
        radius: vent.spec.radius,
      });
    }
    if (vent.phase === 'telegraph') {
      telegraphedVents.push(vent);
      telegraphedVentIds.push(vent.spec.id);
    } else if (vent.phase === 'erupting') {
      eruptingVents.push(vent);
      activeVentIds.push(vent.spec.id);
    }
  }

  // 4. Landmark proximity shielding
  let bestLandmarkId: string | null = null;
  let bestLandmarkShieldPct = 0;
  let bestCoolingBonus = 0;
  let bestResonanceDampening = 0;

  for (const lm of state.landmarks) {
    const dist = Math.hypot(input.playerX - lm.x, input.playerZ - lm.z);
    if (dist <= lm.shieldRadius && lm.thermalShieldPct >= bestLandmarkShieldPct) {
      bestLandmarkId = lm.id;
      bestLandmarkShieldPct = lm.thermalShieldPct;
      bestCoolingBonus = lm.coolingBonusPerStep;
      bestResonanceDampening = lm.resonanceDampening;
    }
  }

  state.inLandmarkShield = bestLandmarkId !== null;
  state.activeLandmarkId = bestLandmarkId;
  state.landmarkShieldPct = round4(bestLandmarkShieldPct);

  // 5. Pool overlap & viscosity / slip evaluation
  const activePoolIds: string[] = [];
  const activePoolKinds: FoundryPoolKind[] = [];
  let maxPoolViscosity = 0;
  let maxPoolSlip = 0;
  let poolThermalPerStep = 0;
  let poolDamagePerStep = 0;
  let onFerrofluidPool = false;
  let onAmberPool = false;

  for (const pool of state.pools) {
    const r = effectivePoolRadius(pool, state.surge, zoneId);
    const dist = Math.hypot(input.playerX - pool.x, input.playerZ - pool.z);
    if (dist <= r) {
      activePoolIds.push(pool.id);
      if (!activePoolKinds.includes(pool.kind)) activePoolKinds.push(pool.kind);
      maxPoolViscosity = Math.max(maxPoolViscosity, pool.viscosityCoeff);
      maxPoolSlip = Math.max(maxPoolSlip, pool.slipCoeff);
      poolThermalPerStep += pool.thermalPerStep;
      poolDamagePerStep += pool.damagePerStep;
      if (pool.kind === 'ferrofluid') onFerrofluidPool = true;
      if (pool.kind === 'amber_dew') onAmberPool = true;
    }
  }

  if (input.nearMoltenPoolOverride && zoneId === 'sodium_lightbox' && poolThermalPerStep === 0) {
    poolThermalPerStep = 0.55;
    poolDamagePerStep = 0.22;
  }

  state.activePoolIds = activePoolIds;
  state.activePoolKinds = activePoolKinds;
  state.activeVentIds = activeVentIds;
  state.telegraphedVentIds = telegraphedVentIds;

  // 6. Thermal-magnetic resonance in amber_dew
  const resonance = computeThermalMagneticResonance(profile, state.tick);
  state.resonancePhase = resonance.phase;
  state.resonanceIntensity = resonance.intensity;

  // 7. Slag vent eruption exposure
  let ventHeatSpike = 0;
  let ventRawDamage = 0;
  let ventImpulseX = 0;
  let ventImpulseZ = 0;

  for (const vent of eruptingVents) {
    const exposure = evaluateSlagVentExposure(vent, input.playerX, input.playerZ);
    if (!exposure.inZone) continue;

    ventHeatSpike += vent.spec.thermalHeatSpikePerStep * exposure.intensity;
    if (!input.dodging) {
      ventRawDamage += vent.spec.pulseDamagePerStep * exposure.intensity;
    }

    const dx = input.playerX - vent.spec.x;
    const dz = input.playerZ - vent.spec.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-4) {
      ventImpulseX += (dx / dist) * vent.spec.knockbackStrength * exposure.intensity;
      ventImpulseZ += (dz / dist) * vent.spec.knockbackStrength * exposure.intensity;
    }
  }

  // 8. Thermal meter accumulation & cooling
  const gearResistPct = clamp(input.gearThermalResistPct ?? 0, 0, ACT2_HAZARD_BOUNDS.maxGearThermalResistPct);
  const shield = state.hub.heatShield;
  const calibrationResistPct = shield.active ? shield.thermalResistancePct : 0;
  const totalThermalResistFrac = clamp((gearResistPct + calibrationResistPct) / 100, 0, 0.9);
  const thermalExposureMult = Math.max(ACT2_HAZARD_BOUNDS.minResistMult, 1 - totalThermalResistFrac);
  const landmarkMult = 1 - clamp(bestLandmarkShieldPct, 0, 0.9);

  const resonanceHeat = profile.hasThermalMagneticResonance
    ? profile.resonancePeakHeatPerStep * resonance.intensity * (1 - bestResonanceDampening)
    : 0;

  const inTheClear = profile.coolsAwayFromSources && awayFromHeatSources(state, input.playerX, input.playerZ);
  // Otherwise a rig that has overheated once would never get back below the limit.
  const ambientHeat = inTheClear && state.overheated ? 0 : profile.ambientHeatPerStep;
  const rawThermalGain = ambientHeat + poolThermalPerStep + ventHeatSpike + resonanceHeat;
  const effectiveThermalGain = rawThermalGain * thermalExposureMult * landmarkMult;

  const isCoolingOnly =
    zoneId === 'hub_foundry' ||
    (poolThermalPerStep === 0 &&
      ventHeatSpike === 0 &&
      (state.inLandmarkShield || inTheClear || profile.ambientHeatPerStep <= 0.06));
  const coolingRate =
    zoneId === 'hub_foundry'
      ? profile.baseCoolingPerStep
      : isCoolingOnly
        ? profile.baseCoolingPerStep + bestCoolingBonus
        : bestCoolingBonus * 0.5;

  const prevThermal = state.thermalMeter;
  const nextThermal = clamp(
    prevThermal + effectiveThermalGain - coolingRate,
    ACT2_HAZARD_BOUNDS.minThermalMeter,
    ACT2_HAZARD_BOUNDS.maxThermalMeter,
  );
  state.thermalMeter = round4(nextThermal);
  const inHub = zoneId === 'hub_foundry';
  if (!inHub && !state.overheated)
    state.thermalMeter = coolantStep(
      state.hub,
      state.thermalMeter,
      profile.overheatThreshold,
      state.tick,
      pushEvent,
    );
  const thermalDelta = round4(state.thermalMeter - prevThermal);

  if (!state.overheated && state.thermalMeter >= profile.overheatThreshold) {
    state.overheated = true;
    pushEvent({
      type: 'thermalOverheat',
      tick: state.tick,
      zoneId,
      thermalMeter: state.thermalMeter,
    });
  } else if (state.overheated && state.thermalMeter <= profile.overheatCooldownTarget) {
    state.overheated = false;
  }
  if (!inHub) heatWarningStep(state, pushEvent);

  // 9. Damage, burn buildup & heat-shield ablative charge absorption
  const ventMitigationFrac = shield.active ? shield.ventDamageMitigationPct / 100 : 0;
  const mitigatedVentDamage = ventRawDamage * (1 - ventMitigationFrac);
  const overheatDamage = state.overheated ? profile.overheatDamagePerStep : 0;
  const grossDamage = (poolDamagePerStep + mitigatedVentDamage + overheatDamage) * landmarkMult;

  let shieldAbsorbed = 0;
  let damageTaken = grossDamage;

  if (grossDamage > 0 && shield.active && shield.shieldCharge > 0) {
    shieldAbsorbed = Math.min(shield.shieldCharge, grossDamage);
    shield.shieldCharge = round4(shield.shieldCharge - shieldAbsorbed);
    damageTaken = grossDamage - shieldAbsorbed;
    pushEvent({
      type: 'heatShieldAbsorb',
      tick: state.tick,
      absorbed: round4(shieldAbsorbed),
      remainingShieldCharge: shield.shieldCharge,
    });
  }

  const burnBuildup = state.overheated
    ? round4(profile.overheatBurnBuildupPerStep * thermalExposureMult * landmarkMult)
    : 0;

  damageTaken = round4(damageTaken);
  shieldAbsorbed = round4(shieldAbsorbed);
  state.lastDamageTaken = damageTaken;
  state.lastBurnBuildup = burnBuildup;

  // 10. Locomotion velocity, viscosity drag, lateral slip & magnetic current impulse
  let speedMultiplier = profile.baseViscositySpeedMult;
  if (maxPoolViscosity > 0) {
    let surgeViscosityBonus = 0;
    if (onFerrofluidPool && profile.hasFerrofluidSurgeTides) {
      surgeViscosityBonus = 0.1 * state.surge.surgeLevel;
    }
    let resonanceViscosityMod = 0;
    if (onAmberPool && profile.hasThermalMagneticResonance) {
      resonanceViscosityMod = 0.08 * resonance.intensity * (1 - bestResonanceDampening);
    }
    const effectiveDrag = clamp(maxPoolViscosity + surgeViscosityBonus + resonanceViscosityMod, 0, 0.75);
    speedMultiplier *= 1 - effectiveDrag;
  }
  speedMultiplier = round4(
    clamp(speedMultiplier, ACT2_HAZARD_BOUNDS.minSpeedMult, ACT2_HAZARD_BOUNDS.maxSpeedMult),
  );

  const scaledInputX = input.inputVelX * speedMultiplier;
  const scaledInputZ = input.inputVelZ * speedMultiplier;
  const inputSpeed = Math.hypot(input.inputVelX, input.inputVelZ);

  let slipVelX = 0;
  let slipVelZ = 0;
  let magneticImpulseX = 0;
  let magneticImpulseZ = 0;

  const slipDampening = shield.active ? 1 - shield.surgeSlipDampeningPct / 100 : 1;

  if (onFerrofluidPool || (profile.hasFerrofluidSurgeTides && maxPoolSlip > 0)) {
    const curX = input.currentVelX ?? scaledInputX;
    const curZ = input.currentVelZ ?? scaledInputZ;

    // Lateral perpendicular slip relative to movement direction, plus momentum carry
    if (inputSpeed > 1e-4) {
      const dirX = input.inputVelX / inputSpeed;
      const dirZ = input.inputVelZ / inputSpeed;
      // Right-hand lateral tangent vector (-dirZ, dirX) steered by surge current alignment
      const latX = -dirZ;
      const latZ = dirX;
      const curDirX = Math.sin(state.surge.magneticCurrentAngleRad);
      const curDirZ = Math.cos(state.surge.magneticCurrentAngleRad);
      const latSign = latX * curDirX + latZ * curDirZ >= 0 ? 1 : -1;
      const lateralMag = inputSpeed * maxPoolSlip * (0.45 + 0.55 * state.surge.surgeLevel) * slipDampening;
      slipVelX = latX * latSign * lateralMag + (curX - scaledInputX) * 0.25 * maxPoolSlip;
      slipVelZ = latZ * latSign * lateralMag + (curZ - scaledInputZ) * 0.25 * maxPoolSlip;
    } else {
      slipVelX = curX * 0.35 * maxPoolSlip * slipDampening;
      slipVelZ = curZ * 0.35 * maxPoolSlip * slipDampening;
    }

    if (profile.hasFerrofluidSurgeTides) {
      const magStrength = state.surge.magneticCurrentStrength * (onFerrofluidPool ? 1 : 0.25) * slipDampening;
      magneticImpulseX = Math.sin(state.surge.magneticCurrentAngleRad) * magStrength;
      magneticImpulseZ = Math.cos(state.surge.magneticCurrentAngleRad) * magStrength;
    }
  } else if (maxPoolSlip > 0 && inputSpeed > 1e-4) {
    // Mild condensation drift in amber_dew pools
    const curX = input.currentVelX ?? scaledInputX;
    const curZ = input.currentVelZ ?? scaledInputZ;
    slipVelX = (curX - scaledInputX) * maxPoolSlip * 0.5;
    slipVelZ = (curZ - scaledInputZ) * maxPoolSlip * 0.5;
  }

  if (!inHub) {
    const driftLeft = cleatsStep(state.hub, maxPoolSlip, state.tick, pushEvent);
    slipVelX *= driftLeft;
    slipVelZ *= driftLeft;
    magneticImpulseX *= driftLeft;
    magneticImpulseZ *= driftLeft;
  }

  const impulseX = round4(magneticImpulseX + ventImpulseX);
  const impulseZ = round4(magneticImpulseZ + ventImpulseZ);
  slipVelX = round4(slipVelX);
  slipVelZ = round4(slipVelZ);

  const resolvedVelX = round4(scaledInputX + slipVelX + impulseX);
  const resolvedVelZ = round4(scaledInputZ + slipVelZ + impulseZ);

  state.lastSpeedMultiplier = speedMultiplier;
  state.lastSlipVelX = slipVelX;
  state.lastSlipVelZ = slipVelZ;
  state.lastImpulseX = impulseX;
  state.lastImpulseZ = impulseZ;

  return {
    tick: state.tick,
    zoneId,
    thermalMeter: state.thermalMeter,
    thermalDelta,
    overheated: state.overheated,
    damageTaken,
    burnBuildup,
    shieldAbsorbed,
    speedMultiplier,
    resolvedVelX,
    resolvedVelZ,
    slipVelX,
    slipVelZ,
    impulseX,
    impulseZ,
    inLandmarkShield: state.inLandmarkShield,
    landmarkShieldPct: state.landmarkShieldPct,
    resonanceIntensity: state.resonanceIntensity,
    surgePhase: state.surge.phase,
    surgeLevel: state.surge.surgeLevel,
    telegraphedVents,
    eruptingVents,
    events,
  };
}
