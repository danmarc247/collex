import type { Act2FoundryZoneId } from './constants';
import type { SupplyEvent } from './consumables';
import type { HeatShieldTier, Outpost2HubState } from './outpost';
import type { FoundryHazardPool, FoundryLandmark, FoundryPoolKind } from './profiles';
import type { FerrofluidSurgePhase, FerrofluidSurgeState } from './tide';
import type { SlagVentState } from './vents';

export type Act2FoundryHazardEvent =
  | {
      readonly type: 'ferroSurgePhase';
      readonly tick: number;
      readonly phase: FerrofluidSurgePhase;
      readonly surgeLevel: number;
      readonly cycleIndex: number;
    }
  | {
      readonly type: 'ventTelegraph';
      readonly tick: number;
      readonly ventId: string;
      readonly x: number;
      readonly z: number;
      readonly radius: number;
      readonly telegraphSteps: number;
    }
  | {
      readonly type: 'ventErupt';
      readonly tick: number;
      readonly ventId: string;
      readonly x: number;
      readonly z: number;
      readonly radius: number;
    }
  | {
      readonly type: 'thermalOverheat';
      readonly tick: number;
      readonly zoneId: Act2FoundryZoneId;
      readonly thermalMeter: number;
    }
  | {
      readonly type: 'thermalWarning';
      readonly tick: number;
      readonly thermalMeter: number;
    }
  | {
      readonly type: 'heatShieldAbsorb';
      readonly tick: number;
      readonly absorbed: number;
      readonly remainingShieldCharge: number;
    }
  | {
      readonly type: 'heatShieldExpired';
      readonly tick: number;
      readonly previousTier: HeatShieldTier;
    }
  | SupplyEvent;

export interface Act2FoundryHazardState {
  tick: number;
  zoneId: Act2FoundryZoneId;
  thermalMeter: number;
  overheated: boolean;
  /** The warning before overheating has been given and the rig has not cooled down since. */
  heatWarned: boolean;
  resonancePhase: number;
  resonanceIntensity: number;
  inLandmarkShield: boolean;
  activeLandmarkId: string | null;
  landmarkShieldPct: number;
  activePoolIds: string[];
  activePoolKinds: FoundryPoolKind[];
  activeVentIds: string[];
  telegraphedVentIds: string[];
  lastSpeedMultiplier: number;
  lastSlipVelX: number;
  lastSlipVelZ: number;
  lastImpulseX: number;
  lastImpulseZ: number;
  lastDamageTaken: number;
  lastBurnBuildup: number;
  surge: FerrofluidSurgeState;
  vents: SlagVentState[];
  pools: FoundryHazardPool[];
  landmarks: FoundryLandmark[];
  hub: Outpost2HubState;
}

export interface Act2HazardStepInput {
  readonly zoneId?: Act2FoundryZoneId;
  readonly playerX: number;
  readonly playerZ: number;
  readonly inputVelX: number;
  readonly inputVelZ: number;
  readonly currentVelX?: number;
  readonly currentVelZ?: number;
  readonly gearThermalResistPct?: number;
  readonly nearMoltenPoolOverride?: boolean;
  readonly dodging?: boolean;
  readonly eventSink?: Act2FoundryHazardEvent[];
}

export interface Act2HazardStepResult {
  readonly tick: number;
  readonly zoneId: Act2FoundryZoneId;
  readonly thermalMeter: number;
  readonly thermalDelta: number;
  readonly overheated: boolean;
  readonly damageTaken: number;
  readonly burnBuildup: number;
  readonly shieldAbsorbed: number;
  readonly speedMultiplier: number;
  readonly resolvedVelX: number;
  readonly resolvedVelZ: number;
  readonly slipVelX: number;
  readonly slipVelZ: number;
  readonly impulseX: number;
  readonly impulseZ: number;
  readonly inLandmarkShield: boolean;
  readonly landmarkShieldPct: number;
  readonly resonanceIntensity: number;
  readonly surgePhase: FerrofluidSurgePhase;
  readonly surgeLevel: number;
  readonly telegraphedVents: readonly SlagVentState[];
  readonly eruptingVents: readonly SlagVentState[];
  readonly events: readonly Act2FoundryHazardEvent[];
}
