/** Marks a zone as in progress or cleared. */

import type { ZoneClearanceStatus, ZoneProgress } from '../sectorProgress';
import { buildSector2UnlockedHubs, resolveOutpost3Gate } from './gate';
import type {
  MarkSector2ZoneClearedOptions,
  MarkSector2ZoneInProgressOptions,
  MarkSector2ZoneResult,
  Outpost3UnlockedEvent,
  Sector2ClearanceProgressInput,
  Sector2ProgressEvent,
  Sector2ProgressState,
  Sector2ZoneClearedEvent,
} from './types';
import type { Sector2ZoneId } from './zones.data';

/**
 * Transitions a Sector 2 combat zone into `'in_progress'` (idempotent; does not regress `'cleared'` zones).
 */
export function markSector2ZoneInProgress(
  state: Sector2ProgressState,
  zoneId: Sector2ZoneId,
  options: MarkSector2ZoneInProgressOptions = {},
): MarkSector2ZoneResult {
  const prev = state.zones[zoneId];
  if (prev.status === 'cleared') {
    return {
      state,
      changed: false,
      cleared: true,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const nextMapEmptied = options.mapEmptied ?? prev.mapEmptied;
  const nextBossDefeated = options.bossDefeated ?? prev.bossDefeated;
  const nextStatus: ZoneClearanceStatus = 'in_progress';

  if (
    prev.status === nextStatus &&
    prev.mapEmptied === nextMapEmptied &&
    prev.bossDefeated === nextBossDefeated
  ) {
    return {
      state,
      changed: false,
      cleared: false,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const nextZones: Record<Sector2ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: nextStatus,
      bossDefeated: nextBossDefeated,
      mapEmptied: nextMapEmptied,
    },
  };

  const { outpost3GateState, canAccessOutpost3 } = resolveOutpost3Gate(
    nextZones,
    state.foundryTransitAuthorized,
    state.foundryTelemetrySealSigned,
  );

  return {
    state: {
      ...state,
      zones: nextZones,
      outpost3GateState,
      canAccessOutpost3,
      unlockedHubs: buildSector2UnlockedHubs(state.unlockedHubs, canAccessOutpost3),
    },
    changed: true,
    cleared: false,
    events: [],
    nextHubUnlocked: null,
  };
}

/**
 * Marks a Sector 2 zone as cleared once both map clearance and local boss defeat are satisfied.
 * Transitions `outpost3GateState` to `'awaiting_exit_lore'` once all 3 Sector 2 zones are cleared
 * (emitting `nextHubUnlocked` for `'hub_gallery'` only if both pre-exit lore flags are already satisfied).
 */
export function markSector2ZoneCleared(
  state: Sector2ProgressState,
  zoneId: Sector2ZoneId,
  options: MarkSector2ZoneClearedOptions = {},
): MarkSector2ZoneResult {
  const prev = state.zones[zoneId];
  if (prev.status === 'cleared') {
    return {
      state,
      changed: false,
      cleared: true,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const hasExplicitFlags = options.mapEmptied !== undefined || options.bossDefeated !== undefined;
  const nextMapEmptied = hasExplicitFlags ? (options.mapEmptied ?? prev.mapEmptied) : true;
  const nextBossDefeated = hasExplicitFlags ? (options.bossDefeated ?? prev.bossDefeated) : true;
  const tick = Math.max(0, Math.floor(options.tick ?? 0));

  if (!nextMapEmptied || !nextBossDefeated) {
    return markSector2ZoneInProgress(state, zoneId, {
      mapEmptied: nextMapEmptied,
      bossDefeated: nextBossDefeated,
    });
  }

  const wasOutpost3Accessible = state.canAccessOutpost3;
  const nextZones: Record<Sector2ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    },
  };

  const { outpost3GateState, canAccessOutpost3 } = resolveOutpost3Gate(
    nextZones,
    state.foundryTransitAuthorized,
    state.foundryTelemetrySealSigned,
  );
  const nextState: Sector2ProgressState = {
    ...state,
    zones: nextZones,
    outpost3GateState,
    canAccessOutpost3,
    unlockedHubs: buildSector2UnlockedHubs(state.unlockedHubs, canAccessOutpost3),
  };

  const zoneClearedEvent: Sector2ZoneClearedEvent = {
    type: 'zoneCleared',
    zoneId,
    bossDefeated: true,
    tick,
  };

  const nextHubUnlockedEvent: Outpost3UnlockedEvent | null =
    !wasOutpost3Accessible && canAccessOutpost3
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_gallery',
          triggeredByZoneId: zoneId,
          tick,
        }
      : null;

  const events: Sector2ProgressEvent[] = nextHubUnlockedEvent
    ? [zoneClearedEvent, nextHubUnlockedEvent]
    : [zoneClearedEvent];

  return {
    state: nextState,
    changed: true,
    cleared: true,
    events,
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}

/**
 * Synchronizes a Sector 2 zone's progress directly from `sectorClearance` telemetry
 * (`remainingHostiles` / `clearancePct` / `mapEmptied`) and `bossDefeated`.
 */
export function syncSector2ZoneFromSectorClearance(
  state: Sector2ProgressState,
  input: Sector2ClearanceProgressInput,
): MarkSector2ZoneResult {
  const mapEmptied =
    input.mapEmptied ??
    (input.remainingHostiles !== undefined
      ? input.remainingHostiles <= 0
      : input.clearancePct !== undefined
        ? input.clearancePct >= 100
        : false);

  if (mapEmptied && input.bossDefeated) {
    return markSector2ZoneCleared(state, input.zoneId, {
      mapEmptied: true,
      bossDefeated: true,
      tick: input.tick,
    });
  }

  const started =
    mapEmptied || input.bossDefeated || (input.clearancePct !== undefined && input.clearancePct > 0);
  if (started) {
    return markSector2ZoneInProgress(state, input.zoneId, {
      mapEmptied,
      bossDefeated: input.bossDefeated,
    });
  }

  return {
    state,
    changed: false,
    cleared: state.zones[input.zoneId].status === 'cleared',
    events: [],
    nextHubUnlocked: null,
  };
}
