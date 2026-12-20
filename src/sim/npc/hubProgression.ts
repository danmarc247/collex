/**
 * Pure headless Outpost-04 Hub Progression, Debrief Beacons, Telemetry Trophy Wall,
 * and Environmental Evolution (`src/sim/npc/hubProgression.ts`).
 *
 * Zero Three.js, zero DOM, 100% deterministic with zero randomness or wall-clock reads:
 *  - **Operator Debrief Beacons**: tracks unread Ink chapter and post-run debriefs
 *    for `pell`, `solis`, and `kroll`, driving overhead `!` markers and minimap pins.
 *  - **Telemetry & Trophy Wall**: aggregates Sector 01 3-zone clearance (`corroded_noir`,
 *    `subdeck_media`, `cyanotype_vault`, `0..3`) alongside legacy wing compatibility (`0..5`),
 *    rare neutralizations, Sector 01 boss defeat plaques, and fastest extraction tick count,
 *    validated by `HubTelemetryWallSchema`.
 *  - **Environmental Evolution**: deterministic Outpost-04 supply crate stacking,
 *    frozen bulkhead chronometer state, and post-death countermeasure rack highlights
 *    derived solely from `(deaths, runs, know)`.
 */
import { z } from 'zod';
import type { SaveData } from '../sim';
import type { HubNpcRole } from './hubNpcs';
import {
  advanceShiftIntro,
  createShiftIntro,
  type ShiftIntroEvent,
  type ShiftIntroOptions,
  type ShiftIntroSnapshot,
  type ShiftIntroState,
  snapshotShiftIntro,
} from './shiftIntro';

// ---------------------------------------------------------------------------
// 1. Operator Debrief Beacon Tracker (`pell`, `solis`, `kroll`)
// ---------------------------------------------------------------------------

export const HUB_OPERATOR_IDS = ['pell', 'solis', 'kroll'] as const;

export type HubOperatorId = (typeof HUB_OPERATOR_IDS)[number];

export interface HubOperatorDescriptor {
  readonly id: HubOperatorId;
  readonly npcRole: HubNpcRole;
  readonly callsign: string;
  readonly displayName: string;
  readonly roleLabel: string;
  readonly bayLabel: string;
}

export const HUB_OPERATOR_DIRECTORY: Readonly<Record<HubOperatorId, HubOperatorDescriptor>> = Object.freeze({
  pell: Object.freeze({
    id: 'pell',
    npcRole: 'quartermaster',
    callsign: 'QM-04',
    displayName: 'PELL HARGREAVE',
    roleLabel: 'QUARTERMASTER',
    bayLabel: 'REQUISITION LOCKERS',
  }),
  solis: Object.freeze({
    id: 'solis',
    npcRole: 'optics_tech',
    callsign: 'OPT-04',
    displayName: 'DR. MAREN SOLIS',
    roleLabel: 'OPTICS & CALIBRATION',
    bayLabel: 'OPTICS BENCH',
  }),
  kroll: Object.freeze({
    id: 'kroll',
    npcRole: 'telemetry_archivist',
    callsign: 'ARC-04',
    displayName: 'VESPER KROLL',
    roleLabel: 'TELEMETRY ARCHIVIST',
    bayLabel: 'ARCHIVE CONSOLE',
  }),
});

export interface OperatorDebriefEntry {
  readonly operatorId: HubOperatorId;
  readonly unreadTopics: readonly string[];
  readonly readTopics: readonly string[];
  readonly lastUnlockedRun: number;
  readonly lastClearedRun: number | null;
}

export interface DebriefTrackerState {
  readonly operators: Readonly<Record<HubOperatorId, OperatorDebriefEntry>>;
}

export interface OperatorDebriefBeaconSnapshot {
  readonly operatorId: HubOperatorId;
  readonly npcRole: HubNpcRole;
  readonly callsign: string;
  readonly displayName: string;
  readonly roleLabel: string;
  readonly bayLabel: string;
  readonly hasUnread: boolean;
  readonly unreadCount: number;
  readonly overheadMarker: '!' | null;
  readonly minimapPin: boolean;
  readonly unreadTopics: readonly string[];
  readonly readTopics: readonly string[];
  readonly lastUnlockedRun: number;
  readonly lastClearedRun: number | null;
}

export interface DebriefBeaconsSnapshot {
  readonly operators: Readonly<Record<HubOperatorId, OperatorDebriefBeaconSnapshot>>;
  readonly activeOperators: readonly HubOperatorId[];
  readonly totalUnread: number;
  readonly anyActive: boolean;
}

export const DebriefEntrySchema = z.object({
  operatorId: z.enum(HUB_OPERATOR_IDS),
  unreadTopics: z.array(z.string().min(1)),
  readTopics: z.array(z.string().min(1)),
  lastUnlockedRun: z.number().int().min(0),
  lastClearedRun: z.number().int().min(0).nullable(),
});

export const DebriefTrackerSchema = z.object({
  operators: z.object({
    pell: DebriefEntrySchema,
    solis: DebriefEntrySchema,
    kroll: DebriefEntrySchema,
  }),
});

function freezeDebriefEntry(entry: OperatorDebriefEntry): OperatorDebriefEntry {
  return Object.freeze({
    operatorId: entry.operatorId,
    unreadTopics: Object.freeze([...entry.unreadTopics]),
    readTopics: Object.freeze([...entry.readTopics]),
    lastUnlockedRun: entry.lastUnlockedRun,
    lastClearedRun: entry.lastClearedRun,
  });
}

function freezeDebriefTracker(operators: Record<HubOperatorId, OperatorDebriefEntry>): DebriefTrackerState {
  return Object.freeze({
    operators: Object.freeze({
      pell: freezeDebriefEntry(operators.pell),
      solis: freezeDebriefEntry(operators.solis),
      kroll: freezeDebriefEntry(operators.kroll),
    }),
  });
}

function dedupeStrings(values: readonly string[] | undefined): string[] {
  if (!values || values.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

/**
 * Creates a deterministic operator debrief beacon tracker for `pell`, `solis`, and `kroll`.
 */
export function createDebriefTracker(
  initialUnread?: Partial<Record<HubOperatorId, readonly string[]>>,
): DebriefTrackerState {
  const operators = {} as Record<HubOperatorId, OperatorDebriefEntry>;
  for (const id of HUB_OPERATOR_IDS) {
    const unread = dedupeStrings(initialUnread?.[id]);
    operators[id] = {
      operatorId: id,
      unreadTopics: unread,
      readTopics: [],
      lastUnlockedRun: 0,
      lastClearedRun: null,
    };
  }
  return freezeDebriefTracker(operators);
}

export interface UnlockDebriefOptions {
  readonly runIndex?: number;
  /** Re-arms the beacon even if `topicId` was previously read (e.g. repeatable post-run debrief). */
  readonly allowRepeat?: boolean;
}

/**
 * Unlocks an unread Ink chapter or post-run debrief topic for an operator.
 * Strict idempotent no-op if the topic is already unread or already read (unless `allowRepeat` is true).
 */
export function unlockOperatorDebrief(
  state: DebriefTrackerState,
  operatorId: HubOperatorId,
  topicId: string,
  opts?: UnlockDebriefOptions,
): DebriefTrackerState {
  const normalizedTopic = topicId.trim();
  if (normalizedTopic.length === 0) return state;

  const entry = state.operators[operatorId];
  if (entry.unreadTopics.includes(normalizedTopic)) {
    return state;
  }
  if (!opts?.allowRepeat && entry.readTopics.includes(normalizedTopic)) {
    return state;
  }

  const runIndex = Math.max(0, Math.floor(opts?.runIndex ?? entry.lastUnlockedRun));
  const nextRead = opts?.allowRepeat
    ? entry.readTopics.filter((t) => t !== normalizedTopic)
    : entry.readTopics;

  return freezeDebriefTracker({
    ...state.operators,
    [operatorId]: {
      operatorId,
      unreadTopics: [...entry.unreadTopics, normalizedTopic],
      readTopics: nextRead,
      lastUnlockedRun: runIndex,
      lastClearedRun: entry.lastClearedRun,
    },
  });
}

export interface ClearDebriefOptions {
  /** Optional specific topic to clear. When omitted, clears all unread topics for the operator. */
  readonly topicId?: string;
  readonly runIndex?: number;
}

/**
 * Clears unread debrief beacons deterministically when the player speaks to an operator
 * and completes their dialogue tree. Returns the same reference if nothing was cleared.
 */
export function clearOperatorDebrief(
  state: DebriefTrackerState,
  operatorId: HubOperatorId,
  opts?: ClearDebriefOptions,
): DebriefTrackerState {
  const entry = state.operators[operatorId];
  if (entry.unreadTopics.length === 0) {
    return state;
  }

  const specificTopic = opts?.topicId?.trim();
  if (specificTopic !== undefined && specificTopic.length > 0) {
    if (!entry.unreadTopics.includes(specificTopic)) {
      return state;
    }
    const remainingUnread = entry.unreadTopics.filter((t) => t !== specificTopic);
    const updatedRead = entry.readTopics.includes(specificTopic)
      ? entry.readTopics
      : [...entry.readTopics, specificTopic];
    const runIndex = Math.max(0, Math.floor(opts?.runIndex ?? entry.lastUnlockedRun));

    return freezeDebriefTracker({
      ...state.operators,
      [operatorId]: {
        operatorId,
        unreadTopics: remainingUnread,
        readTopics: updatedRead,
        lastUnlockedRun: entry.lastUnlockedRun,
        lastClearedRun: runIndex,
      },
    });
  }

  const mergedRead = dedupeStrings([...entry.readTopics, ...entry.unreadTopics]);
  const runIndex = Math.max(0, Math.floor(opts?.runIndex ?? entry.lastUnlockedRun));

  return freezeDebriefTracker({
    ...state.operators,
    [operatorId]: {
      operatorId,
      unreadTopics: [],
      readTopics: mergedRead,
      lastUnlockedRun: entry.lastUnlockedRun,
      lastClearedRun: runIndex,
    },
  });
}

export interface SyncDebriefProgressInput {
  readonly runs: number;
  readonly deaths: number;
  readonly know: number;
  readonly wingsCleared?: number;
  readonly zonesCleared?: number;
  readonly clearedZones?: readonly string[];
  readonly bossDefeated?: boolean;
  /** Ink chapters already seen in story state; any matching unread topic is marked read. */
  readonly seenChapters?: readonly string[];
  /** Explicit chapter/topic IDs currently unlocked per operator by the Ink runtime. */
  readonly unlockedByOperator?: Partial<Record<HubOperatorId, readonly string[]>>;
}

/**
 * Synchronizes operator debrief beacons deterministically from sector run completion
 * and Ink story progression milestones.
 */
export function syncDebriefsFromProgress(
  state: DebriefTrackerState,
  input: SyncDebriefProgressInput,
): DebriefTrackerState {
  const runs = Math.max(0, Math.floor(input.runs));
  const deaths = Math.max(0, Math.floor(input.deaths));
  const know = Math.max(0, Math.min(100, input.know));
  const wingsCleared = Math.max(0, Math.min(SECTOR_01_TOTAL_WINGS, Math.floor(input.wingsCleared ?? 0)));
  const explicitZoneCount = input.clearedZones
    ? new Set(
        input.clearedZones.filter((z): z is Sector01ZoneId =>
          (SECTOR_01_ZONE_IDS as readonly string[]).includes(z),
        ),
      ).size
    : Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, Math.floor(input.zonesCleared ?? 0)));
  const bossDefeated = Boolean(input.bossDefeated);
  const seenSet = new Set(dedupeStrings(input.seenChapters));

  let next = state;

  // Post-run Sector 01 operator debrief milestones.
  if (runs >= 1) {
    next = unlockOperatorDebrief(next, 'pell', `post_run_requisition_${runs}`, { runIndex: runs });
    next = unlockOperatorDebrief(next, 'solis', 'ch02b_solis_calibration', { runIndex: runs });
  }
  if (runs >= 2 || deaths >= 1) {
    next = unlockOperatorDebrief(next, 'kroll', 'post_run_telemetry_sync', { runIndex: runs });
  }
  if (wingsCleared >= 3 || explicitZoneCount >= 2) {
    next = unlockOperatorDebrief(next, 'kroll', 'sector_01_mid_clearance', { runIndex: runs });
  }
  if (know >= 25) {
    next = unlockOperatorDebrief(next, 'solis', 'optics_variance_audit', { runIndex: runs });
  }
  if (bossDefeated) {
    next = unlockOperatorDebrief(next, 'pell', 'capstone_requisition_debrief', { runIndex: runs });
    next = unlockOperatorDebrief(next, 'kroll', 'capstone_archive_seal', { runIndex: runs });
  }

  if (input.unlockedByOperator) {
    for (const id of HUB_OPERATOR_IDS) {
      const topics = input.unlockedByOperator[id];
      if (!topics) continue;
      for (const topic of topics) {
        next = unlockOperatorDebrief(next, id, topic, { runIndex: runs });
      }
    }
  }

  // Reconcile any topics already marked seen in Ink save state.
  if (seenSet.size > 0) {
    for (const id of HUB_OPERATOR_IDS) {
      const entry = next.operators[id];
      for (const topic of entry.unreadTopics) {
        if (seenSet.has(topic)) {
          next = clearOperatorDebrief(next, id, { topicId: topic, runIndex: runs });
        }
      }
    }
  }

  return next;
}

/**
 * Projects the debrief tracker into deeply frozen UI/minimap beacon snapshots.
 */
export function snapshotDebriefBeacons(state: DebriefTrackerState): DebriefBeaconsSnapshot {
  const operators = {} as Record<HubOperatorId, OperatorDebriefBeaconSnapshot>;
  const activeOperators: HubOperatorId[] = [];
  let totalUnread = 0;

  for (const id of HUB_OPERATOR_IDS) {
    const entry = state.operators[id];
    const desc = HUB_OPERATOR_DIRECTORY[id];
    const unreadCount = entry.unreadTopics.length;
    const hasUnread = unreadCount > 0;
    if (hasUnread) {
      activeOperators.push(id);
      totalUnread += unreadCount;
    }

    operators[id] = Object.freeze({
      operatorId: id,
      npcRole: desc.npcRole,
      callsign: desc.callsign,
      displayName: desc.displayName,
      roleLabel: desc.roleLabel,
      bayLabel: desc.bayLabel,
      hasUnread,
      unreadCount,
      overheadMarker: hasUnread ? '!' : null,
      minimapPin: hasUnread,
      unreadTopics: Object.freeze([...entry.unreadTopics]),
      readTopics: Object.freeze([...entry.readTopics]),
      lastUnlockedRun: entry.lastUnlockedRun,
      lastClearedRun: entry.lastClearedRun,
    });
  }

  return Object.freeze({
    operators: Object.freeze(operators),
    activeOperators: Object.freeze(activeOperators),
    totalUnread,
    anyActive: totalUnread > 0,
  });
}

// ---------------------------------------------------------------------------
// 2. Telemetry & Trophy Wall Aggregator
// ---------------------------------------------------------------------------

export const SECTOR_01_TOTAL_ZONES = 3;

export const SECTOR_01_ZONE_IDS = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;

export type Sector01ZoneId = (typeof SECTOR_01_ZONE_IDS)[number];

export interface Sector01ZoneDescriptor {
  readonly id: Sector01ZoneId;
  readonly code: string;
  readonly label: string;
  readonly bossName: string;
}

export const SECTOR_01_ZONE_DIRECTORY: Readonly<Record<Sector01ZoneId, Sector01ZoneDescriptor>> =
  Object.freeze({
    corroded_noir: Object.freeze({
      id: 'corroded_noir',
      code: 'Z-01',
      label: 'CORRODED NOIR',
      bossName: 'THE RORSCHACH AUDITOR',
    }),
    subdeck_media: Object.freeze({
      id: 'subdeck_media',
      code: 'Z-02',
      label: 'SUBDECK MEDIA',
      bossName: 'DECK-05 SOVEREIGN',
    }),
    cyanotype_vault: Object.freeze({
      id: 'cyanotype_vault',
      code: 'Z-03',
      label: 'CYANOTYPE VAULT',
      bossName: 'PRUSSIAN ARCHITECT',
    }),
  });

export const SECTOR_01_TOTAL_WINGS = 5;

export const SECTOR_01_WING_IDS = [
  'wing_01_intake',
  'wing_02_conduit',
  'wing_03_sump',
  'wing_04_vault',
  'wing_05_capstone',
] as const;

export type Sector01WingId = (typeof SECTOR_01_WING_IDS)[number];

const LEGACY_WING_TO_ZONE: Readonly<Record<Sector01WingId, Sector01ZoneId>> = Object.freeze({
  wing_01_intake: 'corroded_noir',
  wing_02_conduit: 'subdeck_media',
  wing_03_sump: 'subdeck_media',
  wing_04_vault: 'cyanotype_vault',
  wing_05_capstone: 'cyanotype_vault',
});

export const HubTelemetryWallSchema = z.object({
  wingsCleared: z.number().int().min(0).max(SECTOR_01_TOTAL_WINGS),
  totalWings: z.literal(SECTOR_01_TOTAL_WINGS).default(SECTOR_01_TOTAL_WINGS),
  zonesCleared: z.number().int().min(0).max(SECTOR_01_TOTAL_ZONES).optional(),
  totalZones: z.literal(SECTOR_01_TOTAL_ZONES).optional(),
  raresNeutralized: z.number().int().min(0),
  bossDefeated: z.boolean(),
  fastestExtractionTicks: z.number().int().min(0).nullable(),
  clearedWingIds: z.array(z.enum(SECTOR_01_WING_IDS)).max(SECTOR_01_TOTAL_WINGS).optional(),
  clearedZoneIds: z.array(z.enum(SECTOR_01_ZONE_IDS)).max(SECTOR_01_TOTAL_ZONES).optional(),
  wingProgressLabel: z.string().min(1).optional(),
  zoneProgressLabel: z.string().min(1).optional(),
  rareTallyLabel: z.string().min(1).optional(),
  bossPlaqueTitle: z.string().min(1).optional(),
  fastestExtractionLabel: z.string().min(1).optional(),
});

export type HubTelemetryWall = z.infer<typeof HubTelemetryWallSchema>;

export interface TelemetryWallInput {
  readonly save?: Pick<SaveData, 'run'>;
  readonly wingsCleared?: number;
  readonly zonesCleared?: number;
  readonly clearedWingIds?: readonly Sector01WingId[];
  readonly clearedZoneIds?: readonly Sector01ZoneId[];
  readonly clearedZones?: readonly string[];
  readonly raresNeutralized?: number;
  readonly bossDefeated?: boolean;
  readonly fastestExtractionTicks?: number | null;
  readonly extractionTicksHistory?: readonly number[];
}

export function formatTicksAsShiftDuration(ticks: number): string {
  const clampedTicks = Math.max(0, Math.floor(ticks));
  const totalCentiseconds = Math.floor((clampedTicks * 100) / 60);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const cc = String(centiseconds).padStart(2, '0');
  return `${mm}:${ss}.${cc}`;
}

function normalizeClearedZones(
  input: TelemetryWallInput,
  resolvedWingIds: readonly Sector01WingId[],
  fallbackWingCount: number,
): {
  zonesCleared: number;
  clearedZoneIds: readonly Sector01ZoneId[];
} {
  const explicitZoneList = input.clearedZoneIds ?? input.clearedZones;
  if (explicitZoneList !== undefined) {
    const validSet = new Set<Sector01ZoneId>();
    for (const id of explicitZoneList) {
      if ((SECTOR_01_ZONE_IDS as readonly string[]).includes(id)) {
        validSet.add(id as Sector01ZoneId);
      }
    }
    const ordered = SECTOR_01_ZONE_IDS.filter((id) => validSet.has(id));
    const requestedCount =
      input.zonesCleared !== undefined && Number.isFinite(input.zonesCleared)
        ? Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, Math.floor(input.zonesCleared)))
        : 0;
    const count = Math.max(ordered.length, requestedCount);
    const resolvedSet = new Set<Sector01ZoneId>(ordered);
    for (const id of SECTOR_01_ZONE_IDS) {
      if (resolvedSet.size >= count) break;
      resolvedSet.add(id);
    }
    const resolved = SECTOR_01_ZONE_IDS.filter((id) => resolvedSet.has(id));
    return {
      zonesCleared: resolved.length,
      clearedZoneIds: Object.freeze(resolved),
    };
  }

  if (input.zonesCleared !== undefined) {
    const finiteCount = Number.isFinite(input.zonesCleared) ? Math.floor(input.zonesCleared) : 0;
    const clamped = Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, finiteCount));
    return {
      zonesCleared: clamped,
      clearedZoneIds: Object.freeze(SECTOR_01_ZONE_IDS.slice(0, clamped)),
    };
  }

  if (input.clearedWingIds !== undefined) {
    const mappedSet = new Set<Sector01ZoneId>();
    for (const wid of resolvedWingIds) {
      mappedSet.add(LEGACY_WING_TO_ZONE[wid]);
    }
    const resolved = SECTOR_01_ZONE_IDS.filter((id) => mappedSet.has(id));
    return {
      zonesCleared: resolved.length,
      clearedZoneIds: Object.freeze(resolved),
    };
  }

  const clamped = Math.max(0, Math.min(SECTOR_01_TOTAL_ZONES, fallbackWingCount));
  return {
    zonesCleared: clamped,
    clearedZoneIds: Object.freeze(SECTOR_01_ZONE_IDS.slice(0, clamped)),
  };
}

function normalizeClearedWings(
  input: TelemetryWallInput,
  fallbackZoneCount?: number,
): {
  wingsCleared: number;
  clearedWingIds: readonly Sector01WingId[];
} {
  if (input.clearedWingIds !== undefined) {
    const validSet = new Set<Sector01WingId>();
    for (const id of input.clearedWingIds) {
      if ((SECTOR_01_WING_IDS as readonly string[]).includes(id)) {
        validSet.add(id);
      }
    }
    const ordered = SECTOR_01_WING_IDS.filter((id) => validSet.has(id));
    const count = Math.max(
      ordered.length,
      Math.min(SECTOR_01_TOTAL_WINGS, Math.floor(input.wingsCleared ?? 0)),
    );
    const resolvedSet = new Set<Sector01WingId>(ordered);
    for (const id of SECTOR_01_WING_IDS) {
      if (resolvedSet.size >= count) break;
      resolvedSet.add(id);
    }
    const resolved = SECTOR_01_WING_IDS.filter((id) => resolvedSet.has(id));
    return {
      wingsCleared: resolved.length,
      clearedWingIds: Object.freeze(resolved),
    };
  }

  const rawCount = input.wingsCleared ?? fallbackZoneCount ?? input.save?.run.sectorsCleared ?? 0;
  const finiteCount = Number.isFinite(rawCount) ? Math.floor(rawCount) : 0;
  const clamped = Math.max(0, Math.min(SECTOR_01_TOTAL_WINGS, finiteCount));
  return {
    wingsCleared: clamped,
    clearedWingIds: Object.freeze(SECTOR_01_WING_IDS.slice(0, clamped)),
  };
}

function resolveFastestTicks(
  explicit: number | null | undefined,
  history: readonly number[] | undefined,
): number | null {
  const candidates: number[] = [];
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit >= 0) {
    candidates.push(Math.floor(explicit));
  }
  if (history) {
    for (const entry of history) {
      if (typeof entry === 'number' && Number.isFinite(entry) && entry >= 0) {
        candidates.push(Math.floor(entry));
      }
    }
  }
  if (candidates.length === 0) return null;
  return Math.min(...candidates);
}

/**
 * Aggregates Sector 01 progression counters and saved state into a validated,
 * deeply frozen Telemetry & Trophy Wall snapshot.
 */
export function aggregateTelemetryWall(input: TelemetryWallInput): Readonly<HubTelemetryWall> {
  const hasExplicitZones =
    input.clearedZoneIds !== undefined ||
    input.clearedZones !== undefined ||
    input.zonesCleared !== undefined;
  const preliminaryZones = hasExplicitZones ? normalizeClearedZones(input, [], 0) : null;
  const { wingsCleared, clearedWingIds } = normalizeClearedWings(input, preliminaryZones?.zonesCleared);
  const { zonesCleared, clearedZoneIds } =
    preliminaryZones ?? normalizeClearedZones(input, clearedWingIds, wingsCleared);
  const rawRares = input.raresNeutralized ?? 0;
  const raresNeutralized = Number.isFinite(rawRares) ? Math.max(0, Math.floor(rawRares)) : 0;
  const bossDefeated = Boolean(input.bossDefeated);
  const fastestExtractionTicks = resolveFastestTicks(
    input.fastestExtractionTicks,
    input.extractionTicksHistory,
  );

  const wall = HubTelemetryWallSchema.parse({
    wingsCleared,
    totalWings: SECTOR_01_TOTAL_WINGS,
    zonesCleared,
    totalZones: SECTOR_01_TOTAL_ZONES,
    raresNeutralized,
    bossDefeated,
    fastestExtractionTicks,
    clearedWingIds: [...clearedWingIds],
    clearedZoneIds: [...clearedZoneIds],
    wingProgressLabel: `SECTOR 01 // ${wingsCleared}/${SECTOR_01_TOTAL_WINGS} WINGS CLEARED`,
    zoneProgressLabel: `SECTOR 01 // ${zonesCleared}/${SECTOR_01_TOTAL_ZONES} ZONES CLEARED`,
    rareTallyLabel: `RARES NEUTRALIZED // ${String(raresNeutralized).padStart(2, '0')}`,
    bossPlaqueTitle: bossDefeated
      ? 'SECTOR 01 PLAQUES // ALL 3 ZONE BOSSES NEUTRALIZED'
      : 'SECTOR 01 PLAQUES // SECTOR 01 BOSSES UNCLEARED',
    fastestExtractionLabel:
      fastestExtractionTicks !== null
        ? `FASTEST EXTRACTION // ${fastestExtractionTicks} TICKS (${formatTicksAsShiftDuration(fastestExtractionTicks)})`
        : 'FASTEST EXTRACTION // NO EXTRACTION LOGGED',
  });

  if (wall.clearedWingIds) {
    Object.freeze(wall.clearedWingIds);
  }
  if (wall.clearedZoneIds) {
    Object.freeze(wall.clearedZoneIds);
  }
  return Object.freeze(wall);
}

export interface ExtractionRunUpdate {
  readonly clearedWingId?: Sector01WingId;
  readonly clearedZoneId?: Sector01ZoneId;
  readonly raresNeutralizedDelta?: number;
  readonly bossDefeated?: boolean;
  readonly extractionTicks?: number | null;
}

/**
 * Deterministically merges a newly completed Sector 01 extraction run into an existing
 * Telemetry & Trophy Wall state without mutating the prior snapshot.
 */
export function recordExtractionRun(
  wall: HubTelemetryWall,
  update: ExtractionRunUpdate,
): Readonly<HubTelemetryWall> {
  const priorWings = wall.clearedWingIds ?? SECTOR_01_WING_IDS.slice(0, wall.wingsCleared);
  const nextWingIds = update.clearedWingId ? [...priorWings, update.clearedWingId] : [...priorWings];
  const priorZones =
    wall.clearedZoneIds ??
    SECTOR_01_ZONE_IDS.slice(0, wall.zonesCleared ?? Math.min(SECTOR_01_TOTAL_ZONES, wall.wingsCleared));
  const mappedFromWing = update.clearedWingId ? LEGACY_WING_TO_ZONE[update.clearedWingId] : undefined;
  const addedZone = update.clearedZoneId ?? mappedFromWing;
  const nextZoneIds = addedZone ? [...priorZones, addedZone] : [...priorZones];
  const deltaRares = Math.max(0, Math.floor(update.raresNeutralizedDelta ?? 0));

  return aggregateTelemetryWall({
    clearedWingIds: update.clearedWingId || priorWings.length > 0 ? nextWingIds : undefined,
    clearedZoneIds: nextZoneIds,
    raresNeutralized: wall.raresNeutralized + deltaRares,
    bossDefeated: wall.bossDefeated || Boolean(update.bossDefeated),
    fastestExtractionTicks: resolveFastestTicks(wall.fastestExtractionTicks, [
      ...(typeof update.extractionTicks === 'number' ? [update.extractionTicks] : []),
    ]),
  });
}

// ---------------------------------------------------------------------------
// 3. Deterministic Environmental Evolution ("The Staging Shows")
// ---------------------------------------------------------------------------

export const STAGING_EVOLUTION_CONSTANTS = Object.freeze({
  crateRunThresholds: Object.freeze([1, 2, 4, 7, 10, 15] as const),
  maxStackedCrates: 6,
  crateBatchSerial: 'BATCH-04-K4',
  chronometerLockedReadout: '04:04',
  chronometerKnowThreshold: 25,
  chronometerDeathThreshold: 2,
  countermeasureDeathThreshold: 1,
  knowledgeBandUneasy: 25,
  knowledgeBandCertain: 55,
});

export type KnowledgeBand = 0 | 1 | 2;
export type CountermeasureTier = 0 | 1 | 2 | 3;

export interface StagingEvolutionInput {
  readonly deaths: number;
  readonly runs: number;
  readonly know: number;
}

export const StagingEvolutionSchema = z.object({
  deaths: z.number().int().min(0),
  runs: z.number().int().min(0),
  know: z.number().min(0).max(100),
  knowledgeBand: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  stackedCrateCount: z.number().int().min(0).max(STAGING_EVOLUTION_CONSTANTS.maxStackedCrates),
  identicalBatchSerial: z.string().min(1),
  identicalBatchAnomaly: z.boolean(),
  chronometerFrozen: z.boolean(),
  chronometerDisplay: z.string().min(1),
  accumulatedShiftMinutes: z.number().int().min(0),
  accumulatedShiftLabel: z.string().min(1),
  countermeasureHighlight: z.boolean(),
  countermeasureTier: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  countermeasureLabel: z.string().min(1),
  anomalySummaryLabel: z.string().min(1),
});

export type StagingEvolutionState = z.infer<typeof StagingEvolutionSchema>;

function computeStackedCrateCount(runs: number): number {
  let count = 0;
  for (const milestone of STAGING_EVOLUTION_CONSTANTS.crateRunThresholds) {
    if (runs >= milestone) {
      count += 1;
    }
  }
  return Math.min(STAGING_EVOLUTION_CONSTANTS.maxStackedCrates, count);
}

function computeKnowledgeBand(know: number): KnowledgeBand {
  if (know >= STAGING_EVOLUTION_CONSTANTS.knowledgeBandCertain) return 2;
  if (know >= STAGING_EVOLUTION_CONSTANTS.knowledgeBandUneasy) return 1;
  return 0;
}

function computeCountermeasureTier(deaths: number): CountermeasureTier {
  if (deaths >= 6) return 3;
  if (deaths >= 3) return 2;
  if (deaths >= STAGING_EVOLUTION_CONSTANTS.countermeasureDeathThreshold) return 1;
  return 0;
}

function formatShiftMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}H ${String(mins).padStart(2, '0')}M`;
}

/**
 * Deterministically derives Outpost-04 environmental evolution cues from `(deaths, runs, know)`.
 * Uses pure threshold arithmetic — zero randomness, zero wall-clock reads, zero theatrical terms.
 */
export function computeStagingEvolution(input: StagingEvolutionInput): Readonly<StagingEvolutionState> {
  const deaths = Number.isFinite(input.deaths) ? Math.max(0, Math.floor(input.deaths)) : 0;
  const runs = Number.isFinite(input.runs) ? Math.max(0, Math.floor(input.runs)) : 0;
  const know = Number.isFinite(input.know) ? Math.max(0, Math.min(100, input.know)) : 0;

  const knowledgeBand = computeKnowledgeBand(know);
  const stackedCrateCount = computeStackedCrateCount(runs);
  const identicalBatchAnomaly = stackedCrateCount >= 2;

  const chronometerFrozen =
    know >= STAGING_EVOLUTION_CONSTANTS.chronometerKnowThreshold ||
    deaths >= STAGING_EVOLUTION_CONSTANTS.chronometerDeathThreshold;

  const accumulatedShiftMinutes = runs * 14 + deaths * 9;
  const accumulatedShiftLabel = chronometerFrozen
    ? `SHIFT LOG // ${formatShiftMinutes(accumulatedShiftMinutes)} ELAPSED [CHRONOMETER LOCKED ${STAGING_EVOLUTION_CONSTANTS.chronometerLockedReadout}]`
    : `SHIFT LOG // ${STAGING_EVOLUTION_CONSTANTS.chronometerLockedReadout} NOMINAL`;

  const chronometerDisplay = chronometerFrozen
    ? `${STAGING_EVOLUTION_CONSTANTS.chronometerLockedReadout} // +${formatShiftMinutes(accumulatedShiftMinutes)}`
    : STAGING_EVOLUTION_CONSTANTS.chronometerLockedReadout;

  const countermeasureTier = computeCountermeasureTier(deaths);
  const countermeasureHighlight = countermeasureTier > 0;

  const countermeasureLabel =
    countermeasureTier === 0
      ? 'REQUISITION RACK // STANDARD LOADOUT'
      : countermeasureTier === 1
        ? 'REQUISITION RACK // COUNTERMEASURE STOCK FLAGGED'
        : countermeasureTier === 2
          ? 'REQUISITION RACK // REINFORCED SEALING & BALLAST READY'
          : 'REQUISITION RACK // FULL HAZARD COUNTERMEASURE SUITE';

  const anomalySummaryLabel =
    knowledgeBand === 0 && !countermeasureHighlight && !identicalBatchAnomaly
      ? 'OUTPOST-04 // SUPPLY MANIFEST NOMINAL'
      : knowledgeBand === 2
        ? `OUTPOST-04 // IDENTICAL BATCHES x${stackedCrateCount} | CHRONOMETER DESYNC`
        : `OUTPOST-04 // ${stackedCrateCount} CRATE STACKS | ${countermeasureHighlight ? 'COUNTERMEASURES ACTIVE' : 'MANIFEST DRIFT'}`;

  return Object.freeze(
    StagingEvolutionSchema.parse({
      deaths,
      runs,
      know,
      knowledgeBand,
      stackedCrateCount,
      identicalBatchSerial: STAGING_EVOLUTION_CONSTANTS.crateBatchSerial,
      identicalBatchAnomaly,
      chronometerFrozen,
      chronometerDisplay,
      accumulatedShiftMinutes,
      accumulatedShiftLabel,
      countermeasureHighlight,
      countermeasureTier,
      countermeasureLabel,
      anomalySummaryLabel,
    }),
  );
}

// ---------------------------------------------------------------------------
// 4. Unified Outpost-04 Hub Progression Coordinator
// ---------------------------------------------------------------------------

export interface HubProgressionOptions extends ShiftIntroOptions {
  readonly initialUnread?: Partial<Record<HubOperatorId, readonly string[]>>;
  readonly telemetry?: TelemetryWallInput;
  readonly evolution?: StagingEvolutionInput;
}

export interface HubProgressionState {
  readonly shiftIntro: ShiftIntroState;
  readonly debriefs: DebriefTrackerState;
  readonly telemetryWall: Readonly<HubTelemetryWall>;
  readonly staging: Readonly<StagingEvolutionState>;
}

export interface HubProgressionSnapshot {
  readonly shiftIntro: ShiftIntroSnapshot;
  readonly debriefs: DebriefBeaconsSnapshot;
  readonly telemetryWall: Readonly<HubTelemetryWall>;
  readonly staging: Readonly<StagingEvolutionState>;
  readonly hubModulesUnlocked: boolean;
}

/**
 * Initializes the full pure-sim Outpost-04 progression state, supporting `{ skipIntro: true }`
 * for `?test=1` boot flows.
 */
export function createHubProgression(opts?: HubProgressionOptions): HubProgressionState {
  const shiftIntro = createShiftIntro({ skipIntro: opts?.skipIntro });
  const debriefs = createDebriefTracker(opts?.initialUnread);
  const telemetryWall = aggregateTelemetryWall(opts?.telemetry ?? {});
  const staging = computeStagingEvolution(opts?.evolution ?? { deaths: 0, runs: 0, know: 0 });

  return Object.freeze({
    shiftIntro,
    debriefs,
    telemetryWall,
    staging,
  });
}

/**
 * Advances the embedded `shiftIntro` state machine within `HubProgressionState`.
 */
export function advanceHubShiftIntro(
  state: HubProgressionState,
  event: ShiftIntroEvent,
): HubProgressionState {
  const nextIntro = advanceShiftIntro(state.shiftIntro, event);
  if (nextIntro === state.shiftIntro) return state;
  return Object.freeze({
    ...state,
    shiftIntro: nextIntro,
  });
}

/**
 * Returns a deeply frozen, timestamp-free snapshot of the entire Outpost-04 hub progression state.
 */
export function snapshotHubProgression(state: HubProgressionState): HubProgressionSnapshot {
  const shiftIntro = snapshotShiftIntro(state.shiftIntro);
  return Object.freeze({
    shiftIntro,
    debriefs: snapshotDebriefBeacons(state.debriefs),
    telemetryWall: state.telemetryWall,
    staging: state.staging,
    hubModulesUnlocked: shiftIntro.complete,
  });
}
