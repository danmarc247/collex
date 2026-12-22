/** Progress state, its events and the results of every change. */

import type { HubId } from '../../level/hubs/types';
import type { ZoneClearanceStatus, ZoneProgress } from '../sectorProgress';
import type { Outpost3GateState, Sector2ZoneId } from './zones.data';

export interface Sector2LevelResolveOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface Sector2ProgressState {
  readonly zones: Readonly<Record<Sector2ZoneId, ZoneProgress>>;
  readonly outpost3GateState: Outpost3GateState;
  readonly foundryTransitAuthorized: boolean;
  readonly foundryTelemetrySealSigned: boolean;
  readonly canAccessOutpost3: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector2ZoneId, number>>;
}

export interface Sector2ZoneClearedEvent {
  readonly type: 'zoneCleared';
  readonly zoneId: Sector2ZoneId;
  readonly bossDefeated: boolean;
  readonly tick: number;
}

export interface Outpost3UnlockedEvent {
  readonly type: 'nextHubUnlocked';
  readonly hubId: 'hub_gallery';
  readonly triggeredByZoneId: Sector2ZoneId;
  readonly tick: number;
}

export type Sector2ProgressEvent = Sector2ZoneClearedEvent | Outpost3UnlockedEvent;

export interface MarkSector2ZoneResult {
  readonly state: Sector2ProgressState;
  readonly changed: boolean;
  readonly cleared: boolean;
  readonly events: readonly Sector2ProgressEvent[];
  readonly nextHubUnlocked: Outpost3UnlockedEvent | null;
}

export interface Sector2ZoneOverviewEntry {
  readonly zoneId: Sector2ZoneId;
  readonly label: string;
  readonly campaignZoneNumber: 4 | 5 | 6;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossName: string;
  readonly fixedBossLevel: number;
  readonly unlocked: boolean;
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface Sector2Overview {
  readonly zones: readonly Sector2ZoneOverviewEntry[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Sector2ZoneId[];
  readonly allCleared: boolean;
  readonly outpost3GateState: Outpost3GateState;
  readonly foundryTransitAuthorized: boolean;
  readonly foundryTelemetrySealSigned: boolean;
  readonly canAccessOutpost3: boolean;
  readonly summaryLabel: string;
}

export interface Sector2HubTravelCheckResult {
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly remainingZoneIds: readonly Sector2ZoneId[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeOutpost3Options {
  readonly tick?: number;
}

export interface AuthorizeOutpost3ExitOptions {
  readonly foundryTransitAuthorized?: boolean;
  readonly foundryTelemetrySealSigned?: boolean;
  readonly tick?: number;
}

export interface AuthorizeOutpost3Result {
  readonly state: Sector2ProgressState;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly outpost3GateState: Outpost3GateState;
  readonly events: readonly Sector2ProgressEvent[];
  readonly nextHubUnlocked: Outpost3UnlockedEvent | null;
}

export interface MarkSector2ZoneInProgressOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
}

export interface MarkSector2ZoneClearedOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
  readonly tick?: number;
}

export interface Sector2ClearanceProgressInput {
  readonly zoneId: Sector2ZoneId;
  readonly remainingHostiles?: number;
  readonly clearancePct?: number;
  readonly mapEmptied?: boolean;
  readonly bossDefeated: boolean;
  readonly tick?: number;
}
