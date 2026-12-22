/** Progress in Sector I, its events and results. */
import type { HubId } from '../../level/hubs/types';
import type { Outpost2GateState, Sector1ZoneId, ZoneClearanceStatus } from './zones.data';

export interface ZoneProgress {
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface SectorProgressState {
  readonly zones: Readonly<Record<Sector1ZoneId, ZoneProgress>>;
  readonly outpost2GateState: Outpost2GateState;
  readonly krollTransitAuthorized: boolean;
  readonly telemetrySealSigned: boolean;
  readonly canAccessOutpost2: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector1ZoneId, number>>;
}

export interface ZoneClearedEvent {
  readonly type: 'zoneCleared';
  readonly zoneId: Sector1ZoneId;
  readonly bossDefeated: boolean;
  readonly tick: number;
}

export interface NextHubUnlockedEvent {
  readonly type: 'nextHubUnlocked';
  readonly hubId: 'hub_foundry';
  readonly triggeredByZoneId: Sector1ZoneId;
  readonly tick: number;
}

export type SectorProgressEvent = ZoneClearedEvent | NextHubUnlockedEvent;

export interface MarkZoneResult {
  readonly state: SectorProgressState;
  readonly changed: boolean;
  readonly cleared: boolean;
  readonly events: readonly SectorProgressEvent[];
  readonly nextHubUnlocked: NextHubUnlockedEvent | null;
}

export interface Sector1ZoneOverviewEntry {
  readonly zoneId: Sector1ZoneId;
  readonly label: string;
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface Sector1Overview {
  readonly zones: readonly Sector1ZoneOverviewEntry[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Sector1ZoneId[];
  readonly allCleared: boolean;
  readonly outpost2GateState: Outpost2GateState;
  readonly krollTransitAuthorized: boolean;
  readonly telemetrySealSigned: boolean;
  readonly canAccessOutpost2: boolean;
  readonly summaryLabel: string;
}

export interface HubTravelCheckResult {
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly remainingZoneIds: readonly Sector1ZoneId[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeOutpost2Options {
  readonly tick?: number;
}

export interface AuthorizeOutpost2ExitOptions {
  readonly krollTransitAuthorized?: boolean;
  readonly telemetrySealSigned?: boolean;
  readonly tick?: number;
}

export interface AuthorizeOutpost2Result {
  readonly state: SectorProgressState;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly outpost2GateState: Outpost2GateState;
  readonly events: readonly SectorProgressEvent[];
  readonly nextHubUnlocked: NextHubUnlockedEvent | null;
}

export interface MarkZoneInProgressOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
}

export interface MarkZoneClearedOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
  readonly tick?: number;
}

export interface SectorClearanceProgressInput {
  readonly zoneId: Sector1ZoneId;
  readonly remainingHostiles?: number;
  readonly clearancePct?: number;
  readonly mapEmptied?: boolean;
  readonly bossDefeated: boolean;
  readonly tick?: number;
}
