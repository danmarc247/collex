import { createRng, deriveSeed } from '../../core';
import { type Act2FoundryZoneId, round4 } from './constants';
import type { FoundryHazardPool, FoundryLandmark } from './profiles';
import { createSlagVentSpec, createSlagVentState, type SlagVentState } from './vents';

// ============================================================================
// Zone Hazard Layout & Main Fixed-Step Simulation
// ============================================================================

export interface Act2ZoneHazardLayout {
  readonly pools: FoundryHazardPool[];
  readonly vents: SlagVentState[];
  readonly landmarks: FoundryLandmark[];
}

/** Deterministically builds pools, slag vents, and landmarks for a Sector II zone and seed. */
export function createAct2ZoneHazardLayout(zoneId: Act2FoundryZoneId, seed: number): Act2ZoneHazardLayout {
  if (zoneId === 'hub_foundry') {
    return { pools: [], vents: [], landmarks: [] };
  }

  const rng = createRng(deriveSeed(seed, `act2_hazards_${zoneId}`));
  const pools: FoundryHazardPool[] = [];
  const vents: SlagVentState[] = [];
  const landmarks: FoundryLandmark[] = [];

  if (zoneId === 'sodium_lightbox') {
    for (let i = 0; i < 4; i++) {
      pools.push({
        id: `sodium_pool_${i + 1}`,
        kind: 'molten_sodium',
        x: round4(8 + i * 7 + rng.range(-1.5, 1.5)),
        z: round4(10 + (i % 2 === 0 ? -3 : 3) + rng.range(-1.2, 1.2)),
        baseRadius: round4(rng.range(2.1, 2.9)),
        viscosityCoeff: 0.14,
        slipCoeff: 0.04,
        thermalPerStep: 0.55,
        damagePerStep: 0.22,
      });
    }
    for (let i = 0; i < 3; i++) {
      vents.push(
        createSlagVentState(
          createSlagVentSpec({
            id: `sodium_vent_${i + 1}`,
            x: round4(10 + i * 8 + rng.range(-1, 1)),
            z: round4(12 + rng.range(-2.5, 2.5)),
            radius: 2.8,
            phaseOffsetSteps: i * 80,
          }),
        ),
      );
    }
    landmarks.push({
      id: 'sodium_heatsink_1',
      kind: 'heat_sink_pylon',
      x: 16,
      z: 16,
      shieldRadius: 3.2,
      thermalShieldPct: 0.5,
      coolingBonusPerStep: 0.22,
      resonanceDampening: 0.2,
    });
  } else if (zoneId === 'ferrofluid_forge') {
    for (let i = 0; i < 4; i++) {
      pools.push({
        id: `ferro_pool_${i + 1}`,
        kind: 'ferrofluid',
        x: round4(8 + i * 6.5 + rng.range(-1.2, 1.2)),
        z: round4(12 + (i % 2 === 0 ? -2.5 : 2.5) + rng.range(-1, 1)),
        baseRadius: round4(rng.range(2.4, 3.2)),
        viscosityCoeff: 0.42,
        slipCoeff: 0.35,
        thermalPerStep: 0.14,
        damagePerStep: 0,
      });
    }
    for (let i = 0; i < 2; i++) {
      vents.push(
        createSlagVentState(
          createSlagVentSpec({
            id: `forge_vent_${i + 1}`,
            x: round4(14 + i * 10),
            z: round4(11 + rng.range(-2, 2)),
            radius: 2.6,
            phaseOffsetSteps: i * 120,
          }),
        ),
      );
    }
    landmarks.push({
      id: 'forge_baffle_1',
      kind: 'magnetic_baffle',
      x: 18,
      z: 15,
      shieldRadius: 3.4,
      thermalShieldPct: 0.45,
      coolingBonusPerStep: 0.18,
      resonanceDampening: 0.4,
    });
  } else {
    // amber_dew
    for (let i = 0; i < 4; i++) {
      pools.push({
        id: `amber_pool_${i + 1}`,
        kind: 'amber_dew',
        x: round4(9 + i * 6 + rng.range(-1, 1)),
        z: round4(12 + (i % 2 === 0 ? -2 : 2) + rng.range(-1, 1)),
        baseRadius: round4(rng.range(2.5, 3.3)),
        viscosityCoeff: 0.52,
        slipCoeff: 0.08,
        thermalPerStep: 0.18,
        damagePerStep: 0,
      });
    }
    for (let i = 0; i < 3; i++) {
      landmarks.push({
        id: `amber_condenser_${i + 1}`,
        kind: 'amber_condenser',
        x: round4(10 + i * 7.5),
        z: round4(12 + (i % 2 === 0 ? 3.5 : -3.5)),
        shieldRadius: 3.8,
        thermalShieldPct: 0.72,
        coolingBonusPerStep: 0.34,
        resonanceDampening: 0.6,
      });
    }
    vents.push(
      createSlagVentState(
        createSlagVentSpec({
          id: 'amber_vent_1',
          x: 20,
          z: 12,
          radius: 2.5,
          phaseOffsetSteps: 40,
        }),
      ),
    );
  }

  return { pools, vents, landmarks };
}
