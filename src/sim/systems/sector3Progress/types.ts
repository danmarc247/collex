/** Progress state, its events and the results of every change. */

import type { HubId } from '../../level/hubs/types';
import type { ZoneClearanceStatus, ZoneProgress } from '../sectorProgress';
import type { Outpost4GateState, Sector3ZoneId } from './zones.data';

export interface Sector3LevelResolveOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface CreateSector3ProgressOptions {
  readonly outpost3Authorized?: boolean;
}

export interface Sector3ProgressState {
  readonly zones: Readonly<Record<Sector3ZoneId, ZoneProgress>>;
  readonly outpost3Authorized: boolean;
  readonly outpost4GateState: Outpost4GateState;
  readonly galleryTransitAuthorized: boolean;
  readonly galleryTelemetrySealSigned: boolean;
  readonly canAccessOutpost4: boolean;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Sector3ZoneId, number>>;
}

export interface Sector3ZoneClearedEvent {
  readonly type: 'zoneCleared';
  readonly zoneId: Sector3ZoneId;
  readonly bossDefeated: boolean;
  readonly tick: number;
}

export interface Outpost4UnlockedEvent {
  readonly type: 'nextHubUnlocked';
  readonly hubId: 'hub_bleach';
  readonly triggeredByZoneId: Sector3ZoneId;
  readonly tick: number;
}

export type Sector3ProgressEvent = Sector3ZoneClearedEvent | Outpost4UnlockedEvent;

export interface MarkSector3ZoneResult {
  readonly state: Sector3ProgressState;
  readonly changed: boolean;
  readonly cleared: boolean;
  readonly events: readonly Sector3ProgressEvent[];
  readonly nextHubUnlocked: Outpost4UnlockedEvent | null;
}

export interface Sector3ZoneOverviewEntry {
  readonly zoneId: Sector3ZoneId;
  readonly label: string;
  readonly campaignZoneNumber: 7 | 8 | 9;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossName: string;
  readonly fixedBossLevel: number;
  readonly unlocked: boolean;
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface Sector3Overview {
  readonly zones: readonly Sector3ZoneOverviewEntry[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Sector3ZoneId[];
  readonly allCleared: boolean;
  readonly outpost3Authorized: boolean;
  readonly outpost4GateState: Outpost4GateState;
  readonly galleryTransitAuthorized: boolean;
  readonly galleryTelemetrySealSigned: boolean;
  readonly canAccessOutpost4: boolean;
  readonly summaryLabel: string;
}

export interface Sector3HubTravelCheckResult {
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly remainingZoneIds: readonly Sector3ZoneId[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeOutpost4Options {
  readonly tick?: number;
}

export interface AuthorizeOutpost4ExitOptions {
  readonly galleryTransitAuthorized?: boolean;
  readonly galleryTelemetrySealSigned?: boolean;
  readonly tick?: number;
}

export interface AuthorizeOutpost4Result {
  readonly state: Sector3ProgressState;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly outpost4GateState: Outpost4GateState;
  readonly events: readonly Sector3ProgressEvent[];
  readonly nextHubUnlocked: Outpost4UnlockedEvent | null;
}

export interface MarkSector3ZoneInProgressOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
}

export interface MarkSector3ZoneClearedOptions {
  readonly mapEmptied?: boolean;
  readonly bossDefeated?: boolean;
  readonly tick?: number;
}

export interface Sector3ClearanceProgressInput {
  readonly zoneId: Sector3ZoneId;
  readonly remainingHostiles?: number;
  readonly clearancePct?: number;
  readonly mapEmptied?: boolean;
  readonly bossDefeated: boolean;
  readonly tick?: number;
}
