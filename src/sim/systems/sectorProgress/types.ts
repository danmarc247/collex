/** Generic parameterized types and config contracts for sector progression engines. */
import type { HubId } from '../../level/hubs/types';
import type { OutpostGateState, ZoneClearanceStatus } from './zones.data';

export type { OutpostGateState, ZoneClearanceStatus };

export interface ZoneProgress {
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface LevelResolveOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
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

export interface ZoneClearanceProgressInput<Z extends string> {
  readonly zoneId: Z;
  readonly remainingHostiles?: number;
  readonly clearancePct?: number;
  readonly mapEmptied?: boolean;
  readonly bossDefeated: boolean;
  readonly tick?: number;
}

export interface ZoneClearedEventOf<Z extends string> {
  readonly type: 'zoneCleared';
  readonly zoneId: Z;
  readonly bossDefeated: boolean;
  readonly tick: number;
}

export interface NextHubUnlockedEventOf<H extends HubId, Z extends string> {
  readonly type: 'nextHubUnlocked';
  readonly hubId: H;
  readonly triggeredByZoneId: Z;
  readonly tick: number;
}

export type ProgressEventOf<H extends HubId, Z extends string> =
  ZoneClearedEventOf<Z> | NextHubUnlockedEventOf<H, Z>;

export interface MarkZoneResultOf<S, H extends HubId, Z extends string> {
  readonly state: S;
  readonly changed: boolean;
  readonly cleared: boolean;
  readonly events: readonly ProgressEventOf<H, Z>[];
  readonly nextHubUnlocked: NextHubUnlockedEventOf<H, Z> | null;
}

export interface HubTravelCheckResultOf<Z extends string> {
  readonly allowed: boolean;
  readonly hubId: HubId | string;
  readonly remainingZoneIds: readonly Z[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeExitResultCore<S, H extends HubId, Z extends string> {
  readonly state: S;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly gateState: OutpostGateState;
  readonly events: readonly ProgressEventOf<H, Z>[];
  readonly nextHubUnlocked: NextHubUnlockedEventOf<H, Z> | null;
}

export interface ZoneOverviewSpec<Z extends string, N extends number = number, B extends string = string> {
  readonly zoneId: Z;
  readonly label: string;
  readonly campaignZoneNumber: N;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossId: B;
  readonly bossName: string;
  readonly fixedBossLevel: number;
}

export interface ZoneOverviewEntryOf<Z extends string, N extends number = number> {
  readonly zoneId: Z;
  readonly label: string;
  readonly campaignZoneNumber: N;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossName: string;
  readonly fixedBossLevel: number;
  readonly unlocked: boolean;
  readonly status: ZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface SectorOverviewCore<Z extends string, N extends number = number> {
  readonly zones: readonly ZoneOverviewEntryOf<Z, N>[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Z[];
  readonly allCleared: boolean;
  readonly summaryLabel: string;
}

export interface GateSnapshot {
  readonly gateState: OutpostGateState;
  readonly transitAuthorized: boolean;
  readonly telemetrySealSigned: boolean;
  readonly canAccessNextHub: boolean;
  readonly entryAuthorized: boolean;
}

export interface SectorGateFields {
  readonly gateState: string;
  readonly transitAuthorized: string;
  readonly telemetrySealSigned: string;
  readonly canAccessNextHub: string;
  readonly entryAuthorized?: string;
}

export interface SectorProgressStateBase<Z extends string> {
  readonly zones: Readonly<Record<Z, ZoneProgress>>;
  readonly unlockedHubs: readonly HubId[];
  readonly floorCheckpoints: Partial<Record<Z, number>>;
}

export interface SectorProgressConfig<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
> {
  readonly sectorLabel: string;
  readonly nextOutpostLabel: string;
  readonly zoneIds: readonly Z[];
  readonly maxFloors: Readonly<Record<Z, number>>;
  readonly finalZoneId: Z;
  readonly baseHubs: readonly HubId[];
  readonly entryHub?: {
    readonly hubId: HubId;
    readonly deniedReason: string;
  };
  readonly nextHubId: H;
  readonly laterHubIds: readonly HubId[];
  readonly awaitingExitLorePrompt: string;
  readonly requireBossDefeatedForClearance: boolean;
  readonly acceptJsonString?: boolean;
  readonly fields: SectorGateFields;
  readonly readGate: (state: S) => GateSnapshot;
  readonly buildState: (
    zones: Readonly<Record<Z, ZoneProgress>>,
    gate: GateSnapshot,
    unlockedHubs: readonly HubId[],
    floorCheckpoints: Partial<Record<Z, number>>,
  ) => S;
}
