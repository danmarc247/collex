/** Marks a zone as in progress or cleared. */

import type { ZoneClearanceStatus, ZoneProgress } from '../sectorProgress';
import { buildSector3UnlockedHubs, resolveOutpost4Gate } from './gate';
import type {
  MarkSector3ZoneClearedOptions,
  MarkSector3ZoneInProgressOptions,
  MarkSector3ZoneResult,
  Outpost4UnlockedEvent,
  Sector3ClearanceProgressInput,
  Sector3ProgressEvent,
  Sector3ProgressState,
  Sector3ZoneClearedEvent,
} from './types';
import type { Sector3ZoneId } from './zones.data';

/**
 * Transitions a Sector 3 combat zone into `'in_progress'` (idempotent; does not regress `'cleared'` zones).
 */
export function markSector3ZoneInProgress(
  state: Sector3ProgressState,
  zoneId: Sector3ZoneId,
  options: MarkSector3ZoneInProgressOptions = {},
): MarkSector3ZoneResult {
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

  const nextZones: Record<Sector3ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: nextStatus,
      bossDefeated: nextBossDefeated,
      mapEmptied: nextMapEmptied,
    },
  };

  const { outpost4GateState, canAccessOutpost4 } = resolveOutpost4Gate(
    nextZones,
    state.galleryTransitAuthorized,
    state.galleryTelemetrySealSigned,
  );

  return {
    state: {
      ...state,
      zones: nextZones,
      outpost4GateState,
      canAccessOutpost4,
      unlockedHubs: buildSector3UnlockedHubs(state.unlockedHubs, state.outpost3Authorized, canAccessOutpost4),
    },
    changed: true,
    cleared: false,
    events: [],
    nextHubUnlocked: null,
  };
}

/**
 * Marks a Sector 3 zone as cleared once both map clearance and local boss defeat are satisfied.
 * Transitions `outpost4GateState` to `'awaiting_exit_lore'` once all 3 Sector 3 zones are cleared
 * (emitting `nextHubUnlocked` for `'hub_bleach'` only if both pre-exit briefing flags are already satisfied).
 */
export function markSector3ZoneCleared(
  state: Sector3ProgressState,
  zoneId: Sector3ZoneId,
  options: MarkSector3ZoneClearedOptions = {},
): MarkSector3ZoneResult {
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
    return markSector3ZoneInProgress(state, zoneId, {
      mapEmptied: nextMapEmptied,
      bossDefeated: nextBossDefeated,
    });
  }

  const wasOutpost4Accessible = state.canAccessOutpost4;
  const nextZones: Record<Sector3ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    },
  };

  const { outpost4GateState, canAccessOutpost4 } = resolveOutpost4Gate(
    nextZones,
    state.galleryTransitAuthorized,
    state.galleryTelemetrySealSigned,
  );
  const nextState: Sector3ProgressState = {
    ...state,
    zones: nextZones,
    outpost4GateState,
    canAccessOutpost4,
    unlockedHubs: buildSector3UnlockedHubs(state.unlockedHubs, state.outpost3Authorized, canAccessOutpost4),
  };

  const zoneClearedEvent: Sector3ZoneClearedEvent = {
    type: 'zoneCleared',
    zoneId,
    bossDefeated: true,
    tick,
  };

  const nextHubUnlockedEvent: Outpost4UnlockedEvent | null =
    !wasOutpost4Accessible && canAccessOutpost4
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_bleach',
          triggeredByZoneId: zoneId,
          tick,
        }
      : null;

  const events: Sector3ProgressEvent[] = nextHubUnlockedEvent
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
 * Synchronizes a Sector 3 zone's progress directly from `sectorClearance` telemetry
 * (`remainingHostiles` / `clearancePct` / `mapEmptied`) and `bossDefeated`.
 */
export function syncSector3ZoneFromSectorClearance(
  state: Sector3ProgressState,
  input: Sector3ClearanceProgressInput,
): MarkSector3ZoneResult {
  const mapEmptied =
    input.mapEmptied ??
    (input.remainingHostiles !== undefined
      ? input.remainingHostiles <= 0
      : input.clearancePct !== undefined
        ? input.clearancePct >= 100
        : false);

  if (mapEmptied && input.bossDefeated) {
    return markSector3ZoneCleared(state, input.zoneId, {
      mapEmptied: true,
      bossDefeated: true,
      tick: input.tick,
    });
  }

  const started =
    mapEmptied || input.bossDefeated || (input.clearancePct !== undefined && input.clearancePct > 0);
  if (started) {
    return markSector3ZoneInProgress(state, input.zoneId, {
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
