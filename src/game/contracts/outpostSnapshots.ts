/**
 * Pure read-only Outpost-04 & Outpost II Hub snapshot builders shared by `src/game/hudSync.ts` and
 * `src/game/hud/hubInteractionRouter.ts`.
 *
 * Layer invariant: imports only from `src/sim/`. Zero imports from `src/game/*`, `src/game/hud/*`,
 * `src/game/story/*`, `src/game/view/*`, or `three`.
 */

import type {
  Outpost2ServiceHudStateContract,
  Sector2HazardHudStateContract,
  Sector2ProgressionOps,
  Sector2ZoneIdContract,
} from '../../sim/content/contracts';
import { getSectorOps } from '../../sim/content/registry';
import { createEmptyLoadouts, type LoadoutPreset } from '../../sim/economy/loadouts';
import {
  type BulkScrapResult,
  bulkScrapUnlockedTier1,
  createEmptyStash,
  type QuickPrepSummary,
  quickPrepSummary,
  type StashItem,
  type StashState,
} from '../../sim/economy/stash';
import {
  aggregateTelemetryWall,
  createDebriefTracker,
  type DebriefBeaconsSnapshot,
  type DebriefTrackerState,
  type HubTelemetryWall,
  SECTOR_01_TOTAL_ZONES,
  SECTOR_01_ZONE_IDS,
  snapshotDebriefBeacons,
  syncDebriefsFromProgress,
} from '../../sim/npc/hubProgression';
import type { Sim } from '../../sim/sim';
import { getAilmentState } from '../../sim/systems/ailments';
import { getSector1Progress } from '../../sim/systems/flow';
import {
  buildSector1ThreatDossier,
  createHubBountiesState,
  type HubBountiesState,
  type Sector1DeploymentOption,
  type Sector1ThreatDossier,
  type Sector1WingIndex,
} from '../../sim/systems/hubBounties';
import { Clock, Inventory, Run, VendorStock } from '../../sim/traits';
import { isFoundryGround } from '../../sim/zones/foundryGround';

export interface OutpostStashViewModel {
  readonly stash: StashState;
  readonly recovery?: readonly StashItem[];
  readonly bag: readonly StashItem[];
  readonly presets: readonly (LoadoutPreset | null)[];
  readonly quickPrep: QuickPrepSummary;
  readonly bulkScrap?: BulkScrapResult | null;
  readonly scrip?: number;
  readonly statusMessage?: string | null;
  /** Which outpost the player is in, 0 for the first. */
  readonly hubDepth?: number;
}

export interface SimWithOutpost {
  readonly stash?: StashState | null;
  readonly loadouts?: readonly (LoadoutPreset | null)[] | null;
  readonly presets?: readonly (LoadoutPreset | null)[] | null;
  readonly stashStatusMessage?: string | null;
  readonly hubBounties?: HubBountiesState | null;
  readonly bounties?: HubBountiesState | null;
  readonly telemetryWall?: HubTelemetryWall | null;
  readonly debriefs?: DebriefBeaconsSnapshot | DebriefTrackerState | null;
  readonly raresNeutralized?: number;
  readonly fastestExtractionTicks?: number | null;
  readonly seenBeatIds?: ReadonlySet<string> | readonly string[];
  readonly hubLoop?: {
    readonly hubStorage?: { readonly stash?: StashState | null } | null;
    readonly telemetryWall?: HubTelemetryWall | null;
    readonly debriefs?: DebriefTrackerState | null;
  } | null;
}

export function isDebriefSnapshot(
  value: DebriefBeaconsSnapshot | DebriefTrackerState | null | undefined,
): value is DebriefBeaconsSnapshot {
  return (
    typeof value === 'object' &&
    value !== null &&
    'anyActive' in value &&
    'totalUnread' in value &&
    'operators' in value
  );
}

export function toSeenBeatList(
  simBeats: ReadonlySet<string> | readonly string[] | undefined,
  optBeats: ReadonlySet<string> | readonly string[] | undefined,
): string[] {
  const out = new Set<string>();
  if (simBeats) {
    for (const id of simBeats) out.add(id);
  }
  if (optBeats) {
    for (const id of optBeats) out.add(id);
  }
  return [...out];
}

/**
 * Builds a live `OutpostStashViewModel` snapshot from `sim` without mutating ECS or simulation state.
 */
export function buildStashPanelViewModel(
  sim: Sim,
  fallbackStash?: StashState,
  fallbackPresets?: readonly (LoadoutPreset | null)[],
): OutpostStashViewModel {
  const simOut = sim as unknown as SimWithOutpost;
  const inv = sim.world.get(Inventory);
  const run = sim.world.get(Run);
  const stock = sim.world.get(VendorStock);
  const stash = simOut.stash ?? simOut.hubLoop?.hubStorage?.stash ?? fallbackStash ?? createEmptyStash();
  const presets = simOut.loadouts ?? simOut.presets ?? fallbackPresets ?? createEmptyLoadouts();
  const ailments = getAilmentState(sim);

  const safeInv = inv ?? {
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: 0,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    nextId: 1,
  };

  const quickPrep = quickPrepSummary(safeInv, {
    level: run?.level ?? 1,
    stimPrice: stock?.stimPrice,
    activeAilments: {
      burn: ailments.burn.active,
      poison: ailments.poison.active,
      shock: ailments.shock.active,
    },
  });
  const bulkScrap = bulkScrapUnlockedTier1(safeInv, { dryRun: true });
  return {
    stash,
    bag: safeInv.items,
    recovery: inv?.recovery ?? [],
    presets,
    quickPrep,
    bulkScrap,
    scrip: Math.max(0, Math.floor(safeInv.currencies.scrip)),
    statusMessage: simOut.stashStatusMessage ?? null,
    hubDepth: run?.depth ?? 0,
  };
}

export const SECTOR_02_ZONE_IDS: readonly Sector2ZoneIdContract[] = Object.freeze([
  'sodium_lightbox',
  'ferrofluid_forge',
  'amber_dew',
] as const);

export interface Sector2ZoneTelemetryMeta {
  readonly id: Sector2ZoneIdContract;
  readonly code: string;
  readonly label: string;
  readonly bossName: string;
  readonly fixedLevel: number;
  readonly floors: number;
}

export const SECTOR_02_ZONE_DIRECTORY: Readonly<Record<Sector2ZoneIdContract, Sector2ZoneTelemetryMeta>> =
  Object.freeze({
    sodium_lightbox: Object.freeze({
      id: 'sodium_lightbox',
      code: 'Z-04',
      label: 'SODIUM LIGHTBOX',
      bossName: 'MONOLITH ARBITER',
      fixedLevel: 7,
      floors: 3,
    }),
    ferrofluid_forge: Object.freeze({
      id: 'ferrofluid_forge',
      code: 'Z-05',
      label: 'FERROFLUID FORGE',
      bossName: 'COPPER-OXIDE PRIME',
      fixedLevel: 9,
      floors: 4,
    }),
    amber_dew: Object.freeze({
      id: 'amber_dew',
      code: 'Z-06',
      label: 'AMBER DEW',
      bossName: 'AMBER MANIFOLD',
      fixedLevel: 11,
      floors: 5,
    }),
  });

export interface Outpost2OperatorDescriptor {
  readonly id: 'merchant' | 'gaffer' | 'supervisor' | 'proptable' | 'dubbing' | 'vending' | 'gate';
  readonly callsign: string;
  readonly displayName: string;
  readonly roleLabel: string;
}

export const OUTPOST_02_OPERATOR_DIRECTORY: readonly Outpost2OperatorDescriptor[] = Object.freeze([
  Object.freeze({
    id: 'merchant',
    callsign: 'QM-02',
    displayName: 'PELL HARGREAVE',
    roleLabel: 'SUPPLY QUARTERMASTER',
  }),
  Object.freeze({
    id: 'gaffer',
    callsign: 'OPT-02',
    displayName: 'MARGUERITE OKONKWO-BELL',
    roleLabel: 'FURNACE & OPTICS CALIBRATOR',
  }),
  Object.freeze({
    id: 'supervisor',
    callsign: 'ARC-02',
    displayName: 'PHILIPPA MARROW',
    roleLabel: 'RECORDS & TELEMETRY SUPERVISOR',
  }),
  Object.freeze({
    id: 'proptable',
    callsign: 'ARM-02',
    displayName: 'ODALYS FRAME',
    roleLabel: 'SMELT-REFORGE & ARMOR SMITH',
  }),
  Object.freeze({
    id: 'dubbing',
    callsign: 'PRV-02',
    displayName: 'TEDDY VASQUEZ-MOLL',
    roleLabel: 'PROVING BAY CALIBRATION',
  }),
  Object.freeze({
    id: 'vending',
    callsign: 'LOG-02',
    displayName: 'SUNIL ABERNATHY-KOWAL',
    roleLabel: 'LOGISTICS & STASH LOCKER',
  }),
  Object.freeze({
    id: 'gate',
    callsign: 'GATE-02',
    displayName: 'LUDO FENNIMORE',
    roleLabel: 'TRANSIT BULKHEAD OPERATOR',
  }),
]);

/**
 * Builds a live Sector 2 hazard telemetry snapshot from `sim` via the content registry.
 */
export function buildSector2HazardSnapshot(sim: Sim): Sector2HazardHudStateContract | null {
  const run = sim.world.get(Run);
  const onFoundryGround = run !== undefined && isFoundryGround(run.scene, sim.level.tilesetId);
  const inSector2 = onFoundryGround || (run?.scene === 'hub' && run?.depth === 1);
  if (!inSector2) return null;
  const ops2 = getSectorOps<Sector2ProgressionOps>('sector2');
  return ops2?.getAct2HazardHudState(sim) ?? null;
}

/**
 * Builds a live Outpost II (`hub_foundry`) service snapshot from `sim` via the content registry.
 */
export function buildOutpost2ServiceSnapshot(sim: Sim): Outpost2ServiceHudStateContract | null {
  const run = sim.world.get(Run);
  if (run?.scene !== 'hub' || run.depth !== 1) return null;
  const ops2 = getSectorOps<Sector2ProgressionOps>('sector2');
  return ops2?.getOutpost2HubHudState(sim) ?? null;
}

/**
 * Builds a live Sector 01 / Outpost II Dispatch & Bounty Board snapshot from `sim`.
 */
export function buildHubBountiesSnapshot(sim: Sim): {
  state: HubBountiesState;
  dossier: Sector1ThreatDossier;
  wings: readonly Sector1DeploymentOption[];
  outpost2: Outpost2ServiceHudStateContract | null;
  hubDepth: number;
} {
  const simOut = sim as unknown as SimWithOutpost;
  const run = sim.world.get(Run);
  const clock = sim.world.get(Clock);
  const hubDepth = run?.depth ?? 0;
  const sector1 = getSector1Progress(sim);
  let clearedZonesCount = 0;
  for (const id of SECTOR_01_ZONE_IDS) {
    if (sector1.zones[id].status === 'cleared') clearedZonesCount++;
  }
  const sectorsCleared = Math.max(run?.sectorsCleared ?? 0, clearedZonesCount);
  const sector1BossDefeated = Boolean(sector1.zones.corroded_noir.bossDefeated) || sectorsCleared >= 1;
  const highestUnlockedWing = Math.min(5, Math.max(1, 1 + sectorsCleared)) as Sector1WingIndex;
  const runCount = Math.max(0, Math.floor((run?.sectorsCleared ?? 0) + (run?.deaths ?? 0)));

  const state =
    simOut.hubBounties ??
    simOut.bounties ??
    createHubBountiesState(clock?.seed ?? 7, runCount, {
      level: run?.level ?? 1,
      highestUnlockedWing,
    });
  const dossier = buildSector1ThreatDossier(state, {
    level: run?.level ?? 1,
    sectorsCleared,
    sector1BossDefeated,
  });
  return {
    state,
    dossier,
    wings: dossier.deployment.options,
    outpost2: buildOutpost2ServiceSnapshot(sim),
    hubDepth,
  };
}

/**
 * Builds a live Outpost-04 / Outpost II Telemetry & Trophy Wall snapshot from `sim`.
 */
export function buildTelemetryWallSnapshot(
  sim: Sim,
  seenBeatIds?: ReadonlySet<string> | readonly string[],
): {
  wall: HubTelemetryWall;
  debriefs: DebriefBeaconsSnapshot;
  outpost2: Outpost2ServiceHudStateContract | null;
  hubDepth: number;
} {
  const simOut = sim as unknown as SimWithOutpost;
  const run = sim.world.get(Run);
  const hubDepth = run?.depth ?? 0;
  const sector1 = getSector1Progress(sim);
  const clearedZoneIds = SECTOR_01_ZONE_IDS.filter((id) => sector1.zones[id].status === 'cleared');
  const zonesCleared = Math.max(
    clearedZoneIds.length,
    Math.min(SECTOR_01_TOTAL_ZONES, Math.floor(run?.sectorsCleared ?? 0)),
  );
  const bossDefeated =
    SECTOR_01_ZONE_IDS.every((id) => sector1.zones[id].bossDefeated) ||
    (run?.sectorsCleared ?? 0) >= SECTOR_01_TOTAL_ZONES;

  const wall =
    simOut.telemetryWall ??
    simOut.hubLoop?.telemetryWall ??
    aggregateTelemetryWall({
      ...(clearedZoneIds.length > 0 ? { clearedZoneIds } : { zonesCleared }),
      raresNeutralized: simOut.raresNeutralized ?? 0,
      bossDefeated,
      fastestExtractionTicks: simOut.fastestExtractionTicks ?? null,
    });

  let debriefs: DebriefBeaconsSnapshot;
  if (isDebriefSnapshot(simOut.debriefs)) {
    debriefs = simOut.debriefs;
  } else if (simOut.debriefs) {
    debriefs = snapshotDebriefBeacons(simOut.debriefs);
  } else if (simOut.hubLoop?.debriefs) {
    debriefs = snapshotDebriefBeacons(simOut.hubLoop.debriefs);
  } else {
    const tracker = syncDebriefsFromProgress(createDebriefTracker(), {
      runs: run?.sectorsCleared ?? 0,
      deaths: run?.deaths ?? 0,
      know: 0,
      zonesCleared,
      clearedZones: clearedZoneIds,
      bossDefeated,
      seenChapters: toSeenBeatList(simOut.seenBeatIds, seenBeatIds),
    });
    debriefs = snapshotDebriefBeacons(tracker);
  }

  return {
    wall,
    debriefs,
    outpost2: buildOutpost2ServiceSnapshot(sim),
    hubDepth,
  };
}
