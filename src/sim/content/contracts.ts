import type { Sim } from '../sim';

/** Built-in campaign sector identifiers (Sectors I through V). */
export type SectorId = 'sector1' | 'sector2' | 'sector3' | 'sector4' | 'sector5';

/** Sector identifier accepting built-in sectors and custom plugin sectors (e.g. `'sector6'`). */
export type AnySectorId = SectorId | (string & {});

/** Built-in outpost hub identifiers across Sectors I through V (structurally identical to `HubId`). */
export type CampaignHubId =
  'projection_sanctuary' | 'hub_foundry' | 'hub_gallery' | 'hub_bleach' | 'hub_collapse';

/** Clearance status of a single campaign zone. */
export type SectorZoneClearanceStatus = 'uncleared' | 'in_progress' | 'cleared';

/** Per-zone clearance state shared across campaign sectors. */
export interface SectorZoneProgress {
  readonly status: SectorZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

/** Outpost transit gate state shared across Sectors I–III. */
export type SectorTransitGateState = 'locked_zones' | 'awaiting_exit_lore' | 'authorized_open';

/** Strict validation result returned by `SectorModule.parseProgressStrict`. */
export type StrictProgressParseResult<TProgress> =
  | { readonly success: true; readonly data: TProgress }
  | {
      readonly success: false;
      readonly issues: readonly { readonly message: string; readonly path: readonly PropertyKey[] }[];
    };

/** Lightweight HUD summary projected from a sector's live progression state. */
export interface SectorHudSummary {
  readonly sectorId: string;
  readonly displayName: string;
  readonly clearanceKey: string;
  readonly clearedZones: string[];
  readonly bossDefeatedCount: number;
  readonly totalZones: number;
  readonly nextGateUnlocked: boolean;
}

/** Declarative contract for a playable zone (combat zone, prologue corridor, or boss arena). */
export interface ZoneModule {
  readonly id: string;
  readonly sectorId: AnySectorId;
  readonly tilesetId: string;
  readonly targetLevel: number;
  readonly displayName?: string;
  readonly isPrologue?: boolean;
  readonly isBossArena?: boolean;
  readonly defaultSeed?: number;
  buildLevel?(seed: number): unknown;
  createGuaranteedDrop?(itemId: number): unknown;
  /** Fixed world position of the guaranteed drop. */
  guaranteedDropPoint?(): { x: number; z: number };
  onEnter?(sim: Sim): void;
  onStep?(sim: Sim, dt: number): void;
  onBossDefeated?(sim: Sim): void;
}

/** Optional transit gate leading from a sector's outpost hub to the next sector's hub. */
export interface HubNextSectorGate {
  readonly targetHubId: string;
  isUnlocked(sim: Sim): boolean;
}

/** Declarative contract for an outpost hub belonging to a sector. */
export interface HubModule {
  readonly id: string;
  readonly sectorId: AnySectorId;
  readonly displayName: string;
  readonly hubIndex: number;
  readonly nextSectorGate?: HubNextSectorGate;
}

/**
 * Isolated content-plugin contract for a campaign sector.
 * Core simulation systems (`create`, `save`, `step`, `flow`, `hudSync`) interact with sectors
 * through this interface rather than hardcoding sector-specific logic.
 */
export interface SectorModule<TProgress = unknown> {
  readonly id: AnySectorId;
  readonly order: number;
  readonly displayName: string;
  readonly hub: HubModule;
  readonly zones: readonly ZoneModule[];
  readonly bossArchetypeId: string;
  readonly legacySaveKey?: string;
  createInitialProgress(): TProgress;
  parseProgress(raw: unknown): TProgress;
  parseProgressStrict?(raw: unknown): StrictProgressParseResult<TProgress>;
  readFromSim?(sim: Sim): TProgress | undefined;
  writeToSim?(sim: Sim, progress: TProgress): void;
  onStep?(sim: Sim): void;
  onZoneEnter?(sim: Sim, zoneId: string): void;
  serializeTransientState?(sim: Sim): Record<string, unknown> | undefined;
  restoreTransientState?(sim: Sim, raw: unknown): void;
  getHudSummary(sim: Sim): SectorHudSummary;
}

export type Sector2ZoneIdContract = 'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew';
export type Sector2ZoneBossIdContract = 'monolith_arbiter' | 'copper_oxide_king' | 'amber_hydra';

export type Act2EnemyKindContract =
  'foundry_smelter' | 'ferrofluid_hound' | 'sodium_arc_drone' | 'slag_brute';

export type Act2AffixIdContract =
  'volatile' | 'vampiric' | 'shielded' | 'phased' | 'ferrofluid_surge' | 'thermal_crucible';

export type Sector2BossArchetypeContract =
  | 'monolith_arbiter'
  | 'copper_oxide_king'
  | 'copper_oxide_prime'
  | 'amber_hydra'
  | 'amber_manifold'
  | 'cobalt_leviathan';

export interface Sector2EntityMetadataContract {
  readonly entity: number;
  readonly zoneId: Sector2ZoneIdContract;
  readonly archetypeId: Act2EnemyKindContract | Sector2BossArchetypeContract;
  readonly isBoss: boolean;
  readonly isCapstone: boolean;
  readonly bossId?: Sector2BossArchetypeContract;
  readonly affixes: readonly string[];
  readonly act2Affixes: readonly Act2AffixIdContract[];
  readonly spawnLevel: number;
}

export interface Sector2HazardHudStateContract {
  readonly zoneId: 'hub_foundry' | Sector2ZoneIdContract;
  readonly thermalMeter: number;
  readonly overheated: boolean;
  readonly heatShieldTier: 0 | 1 | 2 | 3;
  readonly heatShieldCharge: number;
  readonly heatShieldMaxCharge: number;
  readonly heatShieldRemainingTicks: number;
  readonly ferrofluidSurgePhase: 'ebb' | 'rising' | 'high_surge' | 'receding';
  readonly ferrofluidSurgeLevel: number;
  readonly speedMultiplier: number;
  readonly inLandmarkShield: boolean;
  readonly landmarkShieldPct: number;
  readonly resonanceIntensity: number;
}

export interface Outpost2HeatShieldCalibrationContract {
  active: boolean;
  tier: 0 | 1 | 2 | 3;
  label: string;
  remainingSteps: number;
  maxSteps: number;
  thermalResistancePct: number;
  ventDamageMitigationPct: number;
  surgeSlipDampeningPct: number;
  shieldCharge: number;
  maxShieldCharge: number;
  calibrationCount: number;
}

export interface Outpost2HubStateContract {
  readonly hubId: 'hub_foundry';
  restockTier: 1 | 2 | 3;
  unlockedConsumableIds: string[];
  consumableInventory: Record<string, number>;
  repairCount: number;
  operatorInteractions: Record<'supply_quartermaster' | 'furnace_calibrator' | 'armor_smith', number>;
  heatShield: Outpost2HeatShieldCalibrationContract;
}

export interface Act2HazardStepEventContract {
  readonly type: string;
  readonly surgeLevel?: number;
  readonly x?: number;
  readonly z?: number;
  readonly radius?: number;
  readonly telegraphSteps?: number;
  readonly thermalMeter?: number;
  readonly absorbed?: number;
  readonly previousTier?: number;
}

export interface Act2HazardStepSummaryContract {
  readonly zoneId: 'hub_foundry' | Sector2ZoneIdContract;
  readonly burnBuildup: number;
  readonly damageTaken: number;
  readonly events: readonly Act2HazardStepEventContract[];
}

export interface Outpost2ServiceHudStateContract {
  readonly hubId: 'hub_foundry';
  readonly unlocked: boolean;
  readonly restockTier: 1 | 2 | 3;
  readonly restockCostScrip: number;
  readonly repairCostScrip: number;
  readonly standingPoints: number;
  readonly standingTier: 1 | 2 | 3 | 4;
  readonly maxCalibrationPip: number;
  readonly unlockedRecipes: readonly string[];
  readonly zoneClearances: Readonly<Record<Sector2ZoneIdContract, SectorZoneClearanceStatus>>;
  readonly capstoneDefeated: boolean;
  readonly unlockedConsumableIds: readonly string[];
  readonly consumableInventory: Readonly<Record<string, number>>;
  readonly restockCycle: number;
}

export interface Sector2ZoneSpecContract {
  readonly zoneId: Sector2ZoneIdContract;
  readonly label: string;
  readonly campaignZoneNumber: 4 | 5 | 6;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossId: Sector2ZoneBossIdContract;
  readonly bossName: string;
  readonly fixedBossLevel: number;
}

export interface Sector2ProgressContract {
  readonly zones: Readonly<Record<Sector2ZoneIdContract, SectorZoneProgress>>;
  readonly outpost3GateState: SectorTransitGateState;
  readonly foundryTransitAuthorized: boolean;
  readonly foundryTelemetrySealSigned: boolean;
  readonly canAccessOutpost3: boolean;
  readonly unlockedHubs: readonly CampaignHubId[];
  readonly floorCheckpoints: Partial<Record<Sector2ZoneIdContract, number>>;
}

export interface Sector2ZoneOverviewEntryContract {
  readonly zoneId: Sector2ZoneIdContract;
  readonly label: string;
  readonly campaignZoneNumber: 4 | 5 | 6;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossName: string;
  readonly fixedBossLevel: number;
  readonly unlocked: boolean;
  readonly status: SectorZoneClearanceStatus;
  readonly bossDefeated: boolean;
  readonly mapEmptied: boolean;
}

export interface Sector2OverviewContract {
  readonly zones: readonly Sector2ZoneOverviewEntryContract[];
  readonly clearedCount: number;
  readonly inProgressCount: number;
  readonly unclearedCount: number;
  readonly totalCount: number;
  readonly remainingZoneIds: readonly Sector2ZoneIdContract[];
  readonly allCleared: boolean;
  readonly outpost3GateState: SectorTransitGateState;
  readonly foundryTransitAuthorized: boolean;
  readonly foundryTelemetrySealSigned: boolean;
  readonly canAccessOutpost3: boolean;
  readonly summaryLabel: string;
}

export interface Sector2HubTravelCheckResultContract {
  readonly allowed: boolean;
  readonly hubId: CampaignHubId | string;
  readonly remainingZoneIds: readonly Sector2ZoneIdContract[];
  readonly reason: string | null;
  readonly prompt?: string;
}

export interface AuthorizeOutpost3ResultContract {
  readonly state: Sector2ProgressContract;
  readonly changed: boolean;
  readonly authorized: boolean;
  readonly outpost3GateState: SectorTransitGateState;
  readonly events: readonly unknown[];
  readonly nextHubUnlocked: {
    readonly type: 'nextHubUnlocked';
    readonly hubId: 'hub_gallery';
    readonly triggeredByZoneId: Sector2ZoneIdContract;
    readonly tick: number;
  } | null;
}

export interface Sector2ProgressionOps {
  readonly outpost3HubId: CampaignHubId;
  createProgressState(): Sector2ProgressContract;
  parseProgressOrDefault(raw: unknown): Sector2ProgressContract;
  getOverview(state: Sector2ProgressContract): Sector2OverviewContract;
  getZoneSpec(zoneId: Sector2ZoneIdContract): Sector2ZoneSpecContract;
  resolveZoneLevel(
    zoneId: Sector2ZoneIdContract,
    opts?: { readonly dynamicScaling?: boolean; readonly playerLevel?: number },
  ): number;
  resolveBossLevel(
    zoneId: Sector2ZoneIdContract,
    opts?: { readonly dynamicScaling?: boolean; readonly playerLevel?: number },
  ): number;
  isZoneUnlocked(state: Sector2ProgressContract, zoneId: Sector2ZoneIdContract): boolean;
  getFloorCheckpoint(state: Sector2ProgressContract, zoneId: Sector2ZoneIdContract): number;
  saveFloorCheckpoint(
    state: Sector2ProgressContract,
    zoneId: Sector2ZoneIdContract,
    floor: number,
  ): Sector2ProgressContract;
  resetFloorCheckpointOnDeath(
    state: Sector2ProgressContract,
    zoneId: Sector2ZoneIdContract,
  ): Sector2ProgressContract;
  markZoneInProgress(
    state: Sector2ProgressContract,
    zoneId: Sector2ZoneIdContract,
  ): { readonly state: Sector2ProgressContract };
  syncZoneFromSectorClearance(
    state: Sector2ProgressContract,
    input: {
      readonly zoneId: Sector2ZoneIdContract;
      readonly remainingHostiles: number;
      readonly clearancePct: number;
      readonly mapEmptied: boolean;
      readonly bossDefeated: boolean;
      readonly tick: number;
    },
  ): { readonly state: Sector2ProgressContract; readonly cleared: boolean };
  authorizeFoundryTransit(
    state: Sector2ProgressContract,
    opts?: { readonly tick?: number },
  ): AuthorizeOutpost3ResultContract;
  signFoundryTelemetrySeal(
    state: Sector2ProgressContract,
    opts?: { readonly tick?: number },
  ): AuthorizeOutpost3ResultContract;
  authorizeOutpost3Exit(
    state: Sector2ProgressContract,
    opts?: {
      readonly foundryTransitAuthorized?: boolean;
      readonly foundryTelemetrySealSigned?: boolean;
      readonly tick?: number;
    },
  ): AuthorizeOutpost3ResultContract;
  canTravelToHub(
    state: Sector2ProgressContract,
    hubId: CampaignHubId | string,
  ): Sector2HubTravelCheckResultContract;
  resolveFoundryArchetype(kind: string, speciesId?: string, elite?: boolean): Act2EnemyKindContract;
  buildSpawnMetadata(
    zoneId: Sector2ZoneIdContract,
    spawns: readonly {
      readonly entity: number;
      readonly kind: string;
      readonly species?: string;
      readonly x: number;
      readonly z: number;
      readonly elite: boolean;
      readonly level: number;
    }[],
    seed: number,
  ): Sector2EntityMetadataContract[];
  buildBossMetadata(
    zoneId: Sector2ZoneIdContract,
    entity: number,
    spawnLevel: number,
  ): Sector2EntityMetadataContract;
  getAct2HazardHudState(sim: Sim): Sector2HazardHudStateContract | null;
  getOutpost2HubHudState(sim: Sim): Outpost2ServiceHudStateContract;
  createOutpost2HubState(): Outpost2HubStateContract;
  parseOutpost2HubStateOrDefault(raw: unknown): Outpost2HubStateContract;
  parseOutpost2HubStateStrict(raw: unknown): StrictProgressParseResult<Outpost2HubStateContract>;
  createAct2HazardState(opts: {
    readonly zoneId: 'hub_foundry' | Sector2ZoneIdContract;
    readonly seed: number;
    readonly hub?: Outpost2HubStateContract;
  }): unknown;
  stepAct2Hazards(
    sim: Sim,
    input: {
      readonly zoneId: 'hub_foundry' | Sector2ZoneIdContract;
      readonly playerX: number;
      readonly playerZ: number;
      readonly inputVelX: number;
      readonly inputVelZ: number;
      readonly currentVelX: number;
      readonly currentVelZ: number;
      readonly gearThermalResistPct: number;
      readonly dodging: boolean;
    },
  ): Act2HazardStepSummaryContract | null;
  resetAct2HazardExposure(sim: Sim): void;
  transitionAct2Zone(sim: Sim, zoneId: 'hub_foundry' | Sector2ZoneIdContract, seed: number): void;
  upgradeOutpost2RestockTier(
    sim: Sim,
    credits: number,
  ): { readonly ok: boolean; readonly remainingCredits: number; readonly restockTier: 1 | 2 | 3 };
  purchaseOutpost2Consumable(
    sim: Sim,
    itemId: string,
    credits: number,
  ): { readonly ok: boolean; readonly remainingCredits: number; readonly isStim: boolean };
  repairAtOutpost2Station(
    sim: Sim,
    repairDeficit: number,
    credits: number,
  ): { readonly ok: boolean; readonly remainingCredits: number };
  calibrateOutpost2HeatShield(
    sim: Sim,
    tier: 1 | 2 | 3,
    credits: number,
  ): { readonly ok: boolean; readonly remainingCredits: number };
}

export type Sector3ZoneIdContract = 'bloom_gallery' | 'triptych_monolith' | 'polarized_prism';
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
  readonly outpost4HubId: CampaignHubId;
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
  authorizeGalleryTransit(
    state: Sector3ProgressContract,
    opts?: { readonly tick?: number },
  ): AuthorizeOutpost4ResultContract;
  signGalleryTelemetrySeal(
    state: Sector3ProgressContract,
    opts?: { readonly tick?: number },
  ): AuthorizeOutpost4ResultContract;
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
