/** What Sector III offers to the rest of the game. */
import type { SECTOR_CATALOG } from '../../shared/sectorCatalog';
import type { CampaignHubId, SectorTransitGateState } from './contracts';
import type { SectorZoneClearanceStatus, SectorZoneProgress } from './sectorTravel';

export type Sector3ZoneIdContract = (typeof SECTOR_CATALOG)[3]['zoneTilesets'][number];
export type Sector3ZoneBossIdContract =
  'ultraviolet_choreographer' | 'three_panel_warden' | 'ruby_chevron_prime';

export interface Sector3ZoneSpecContract {
  readonly zoneId: Sector3ZoneIdContract;
  readonly label: string;
  readonly campaignZoneNumber: 7 | 8 | 9;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossId: Sector3ZoneBossIdContract;
  readonly bossName: string;
  readonly fixedBossLevel: number;
}

export interface Sector3ProgressContract {
  readonly zones: Readonly<Record<Sector3ZoneIdContract, SectorZoneProgress>>;
  readonly outpost3Authorized: boolean;
  readonly outpost4GateState: SectorTransitGateState;
  readonly galleryTransitAuthorized: boolean;
  readonly galleryTelemetrySealSigned: boolean;
  readonly canAccessOutpost4: boolean;
  readonly unlockedHubs: readonly CampaignHubId[];
  readonly floorCheckpoints: Partial<Record<Sector3ZoneIdContract, number>>;
}

export interface Sector3ZoneOverviewEntryContract {
  readonly zoneId: Sector3ZoneIdContract;
  readonly label: string;
  readonly campaignZoneNumber: 7 | 8 | 9;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossName: string;
  readonly fixedBossLevel: number;
  readonly unlocked: boolean;
  readonly status: SectorZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface Sector3OverviewContract {
  readonly zones: readonly Sector3ZoneOverviewEntryContract[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Sector3ZoneIdContract[];
  readonly allCleared: boolean;
  readonly outpost3Authorized: boolean;
  readonly outpost4GateState: SectorTransitGateState;
  readonly galleryTransitAuthorized: boolean;
  readonly galleryTelemetrySealSigned: boolean;
  readonly canAccessOutpost4: boolean;
  readonly summaryLabel: string;
}

export interface Sector3HubTravelCheckResultContract {
  readonly allowed: boolean;
  readonly hubId: CampaignHubId | string;
  readonly remainingZoneIds: readonly Sector3ZoneIdContract[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeOutpost4ResultContract {
  readonly state: Sector3ProgressContract;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly outpost4GateState: SectorTransitGateState;
  readonly events: readonly unknown[];
  readonly nextHubUnlocked: {
    readonly type: 'nextHubUnlocked';
    readonly hubId: 'hub_bleach';
    readonly triggeredByZoneId: Sector3ZoneIdContract;
    readonly tick: number;
  } | null;
}

export interface Sector3ProgressionOps {
  createProgressState(): Sector3ProgressContract;
  parseProgressOrDefault(raw: unknown): Sector3ProgressContract;
  authorizeOutpost3(state: Sector3ProgressContract): Sector3ProgressContract;
  getOverview(state: Sector3ProgressContract): Sector3OverviewContract;
  getZoneSpec(zoneId: Sector3ZoneIdContract): Sector3ZoneSpecContract;
  resolveZoneLevel(
    zoneId: Sector3ZoneIdContract,
    opts?: { readonly dynamicScaling?: boolean; readonly playerLevel?: number },
  ): number;
  resolveBossLevel(
    zoneId: Sector3ZoneIdContract,
    opts?: { readonly dynamicScaling?: boolean; readonly playerLevel?: number },
  ): number;
  isZoneUnlocked(state: Sector3ProgressContract, zoneId: Sector3ZoneIdContract): boolean;
  getFloorCheckpoint(state: Sector3ProgressContract, zoneId: Sector3ZoneIdContract): number;
  saveFloorCheckpoint(
    state: Sector3ProgressContract,
    zoneId: Sector3ZoneIdContract,
    floor: number,
  ): Sector3ProgressContract;
  resetFloorCheckpointOnDeath(
    state: Sector3ProgressContract,
    zoneId: Sector3ZoneIdContract,
  ): Sector3ProgressContract;
  markZoneInProgress(
    state: Sector3ProgressContract,
    zoneId: Sector3ZoneIdContract,
  ): { readonly state: Sector3ProgressContract };
  syncZoneFromSectorClearance(
    state: Sector3ProgressContract,
    input: {
      readonly zoneId: Sector3ZoneIdContract;
      readonly remainingHostiles: number;
      readonly clearancePct: number;
      readonly mapEmptied: boolean;
      readonly bossDefeated: boolean;
      readonly tick: number;
    },
  ): { readonly state: Sector3ProgressContract; readonly cleared: boolean };
  authorizeOutpost4Exit(
    state: Sector3ProgressContract,
    opts?: {
      readonly galleryTransitAuthorized?: boolean;
      readonly galleryTelemetrySealSigned?: boolean;
      readonly tick?: number;
    },
  ): AuthorizeOutpost4ResultContract;
  canTravelToHub(
    state: Sector3ProgressContract,
    hubId: CampaignHubId | string,
  ): Sector3HubTravelCheckResultContract;
}
