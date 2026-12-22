/** Opens and closes the talks an operator has for the player, and lights the beacons. */
import type {
  DebriefBeaconsSnapshot,
  DebriefTrackerState,
  OperatorDebriefBeaconSnapshot,
  OperatorDebriefEntry,
} from './debriefTypes';
import { dedupeStrings } from './dedupe';
import { HUB_OPERATOR_DIRECTORY, HUB_OPERATOR_IDS, type HubOperatorId } from './operators.data';
import {
  SECTOR_01_TOTAL_WINGS,
  SECTOR_01_TOTAL_ZONES,
  SECTOR_01_ZONE_IDS,
  type Sector01ZoneId,
} from './zones.data';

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

export function pellRequisitionTopic(runs: number): string {
  return `post_run_requisition_${runs}`;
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
    next = unlockOperatorDebrief(next, 'pell', pellRequisitionTopic(runs), { runIndex: runs });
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
