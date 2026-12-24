import type { Act2FoundryZoneId } from './constants';
import { type Act2ZoneHazardLayout, createAct2ZoneHazardLayout } from './layout';
import { createOutpost2HubState, type Outpost2HubState } from './outpost';
import type { FoundryHazardPool, FoundryLandmark } from './profiles';
import { createFerrofluidSurgeState } from './tide';
import type { Act2FoundryHazardState } from './types';
import type { SlagVentState } from './vents';

export interface CreateAct2HazardStateOptions {
  readonly zoneId?: Act2FoundryZoneId;
  readonly seed?: number;
  readonly pools?: readonly FoundryHazardPool[];
  readonly vents?: readonly SlagVentState[];
  readonly landmarks?: readonly FoundryLandmark[];
  readonly hub?: Outpost2HubState;
  readonly initialSurgeStep?: number;
}

/** Creates a complete pure-sim Sector II Foundry & Ferrofluid hazard state. */
export function createAct2FoundryHazardState(
  options: CreateAct2HazardStateOptions = {},
): Act2FoundryHazardState {
  const zoneId = options.zoneId ?? 'sodium_lightbox';
  const seed = options.seed ?? 7;
  const generated = createAct2ZoneHazardLayout(zoneId, seed);

  return {
    tick: 0,
    zoneId,
    thermalMeter: 0,
    overheated: false,
    heatWarned: false,
    resonancePhase: 0,
    resonanceIntensity: 0,
    inLandmarkShield: false,
    activeLandmarkId: null,
    landmarkShieldPct: 0,
    activePoolIds: [],
    activePoolKinds: [],
    activeVentIds: [],
    telegraphedVentIds: [],
    lastSpeedMultiplier: 1,
    lastSlipVelX: 0,
    lastSlipVelZ: 0,
    lastImpulseX: 0,
    lastImpulseZ: 0,
    lastDamageTaken: 0,
    lastBurnBuildup: 0,
    surge: createFerrofluidSurgeState(options.initialSurgeStep ?? 0),
    vents: options.vents ? [...options.vents] : generated.vents,
    pools: options.pools ? [...options.pools] : generated.pools,
    landmarks: options.landmarks ? [...options.landmarks] : generated.landmarks,
    hub: options.hub ?? createOutpost2HubState(),
  };
}

/** Transitions the active Sector II zone while keeping Outpost II hub & heat-shield calibration state. */
export function transitionAct2Zone(
  state: Act2FoundryHazardState,
  nextZoneId: Act2FoundryZoneId,
  seed = 7,
  customLayout?: Partial<Act2ZoneHazardLayout>,
): void {
  const layout = createAct2ZoneHazardLayout(nextZoneId, seed);
  state.zoneId = nextZoneId;
  state.pools = customLayout?.pools ? [...customLayout.pools] : layout.pools;
  state.vents = customLayout?.vents ? [...customLayout.vents] : layout.vents;
  state.landmarks = customLayout?.landmarks ? [...customLayout.landmarks] : layout.landmarks;
  state.activePoolIds = [];
  state.activePoolKinds = [];
  state.activeVentIds = [];
  state.telegraphedVentIds = [];
  state.inLandmarkShield = false;
  state.activeLandmarkId = null;
  state.landmarkShieldPct = 0;

  if (nextZoneId === 'hub_foundry') {
    state.thermalMeter = 0;
    state.overheated = false;
    state.heatWarned = false;
  }
}

/**
 * Clears transient Sector 2 hazard exposure (thermal meter, overheat, active pools/vents,
 * landmark shield, and movement drag/slip/impulse) while retaining persistent `Outpost2HubState`.
 */
export function resetAct2HazardExposure(state: Act2FoundryHazardState): void {
  state.thermalMeter = 0;
  state.overheated = false;
  state.heatWarned = false;
  state.resonancePhase = 0;
  state.resonanceIntensity = 0;
  state.inLandmarkShield = false;
  state.activeLandmarkId = null;
  state.landmarkShieldPct = 0;
  state.activePoolIds = [];
  state.activePoolKinds = [];
  state.activeVentIds = [];
  state.telegraphedVentIds = [];
  state.lastSpeedMultiplier = 1;
  state.lastSlipVelX = 0;
  state.lastSlipVelZ = 0;
  state.lastImpulseX = 0;
  state.lastImpulseZ = 0;
  state.lastDamageTaken = 0;
  state.lastBurnBuildup = 0;
}
