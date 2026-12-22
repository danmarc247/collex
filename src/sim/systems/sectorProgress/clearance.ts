/** Marks Zones as started and cleared. */
import { buildUnlockedHubs, resolveOutpost2Gate } from './gate';
import type {
  MarkZoneClearedOptions,
  MarkZoneInProgressOptions,
  MarkZoneResult,
  NextHubUnlockedEvent,
  SectorClearanceProgressInput,
  SectorProgressEvent,
  SectorProgressState,
  ZoneClearedEvent,
  ZoneProgress,
} from './types';
import type { Sector1ZoneId, ZoneClearanceStatus } from './zones.data';

/**
 * Transitions a Sector 1 combat zone into `'in_progress'` (idempotent; does not regress `'cleared'` zones).
 */
export function markZoneInProgress(
  state: SectorProgressState,
  zoneId: Sector1ZoneId,
  options: MarkZoneInProgressOptions = {},
): MarkZoneResult {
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

  const nextZones: Record<Sector1ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: nextStatus,
      bossDefeated: nextBossDefeated,
      mapEmptied: nextMapEmptied,
    },
  };

  const { outpost2GateState, canAccessOutpost2 } = resolveOutpost2Gate(
    nextZones,
    state.krollTransitAuthorized,
    state.telemetrySealSigned,
  );

  return {
    state: {
      ...state,
      zones: nextZones,
      outpost2GateState,
      canAccessOutpost2,
      unlockedHubs: buildUnlockedHubs(state.unlockedHubs, canAccessOutpost2),
    },
    changed: true,
    cleared: false,
    events: [],
    nextHubUnlocked: null,
  };
}

/**
 * Marks a Sector 1 zone as cleared once both map clearance and local boss defeat are satisfied.
 * Transitions `outpost2GateState` to `'awaiting_exit_lore'` once all 3 Sector 1 zones are cleared
 * (emitting `nextHubUnlocked` only if both pre-exit lore flags are already satisfied).
 */
export function markZoneCleared(
  state: SectorProgressState,
  zoneId: Sector1ZoneId,
  options: MarkZoneClearedOptions = {},
): MarkZoneResult {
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
    return markZoneInProgress(state, zoneId, {
      mapEmptied: nextMapEmptied,
      bossDefeated: nextBossDefeated,
    });
  }

  const wasOutpost2Accessible = state.canAccessOutpost2;
  const nextZones: Record<Sector1ZoneId, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    },
  };

  const { outpost2GateState, canAccessOutpost2 } = resolveOutpost2Gate(
    nextZones,
    state.krollTransitAuthorized,
    state.telemetrySealSigned,
  );
  const nextState: SectorProgressState = {
    ...state,
    zones: nextZones,
    outpost2GateState,
    canAccessOutpost2,
    unlockedHubs: buildUnlockedHubs(state.unlockedHubs, canAccessOutpost2),
  };

  const zoneClearedEvent: ZoneClearedEvent = {
    type: 'zoneCleared',
    zoneId,
    bossDefeated: true,
    tick,
  };

  const nextHubUnlockedEvent: NextHubUnlockedEvent | null =
    !wasOutpost2Accessible && canAccessOutpost2
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_foundry',
          triggeredByZoneId: zoneId,
          tick,
        }
      : null;

  const events: SectorProgressEvent[] = nextHubUnlockedEvent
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
 * Synchronizes a Sector 1 zone's progress directly from `sectorClearance` telemetry
 * (`remainingHostiles` / `clearancePct` / `mapEmptied`) and `bossDefeated`.
 */
export function syncZoneFromSectorClearance(
  state: SectorProgressState,
  input: SectorClearanceProgressInput,
): MarkZoneResult {
  const mapEmptied =
    input.mapEmptied ??
    (input.remainingHostiles !== undefined
      ? input.remainingHostiles <= 0
      : input.clearancePct !== undefined
        ? input.clearancePct >= 100
        : false);

  if (mapEmptied && input.bossDefeated) {
    return markZoneCleared(state, input.zoneId, {
      mapEmptied: true,
      bossDefeated: true,
      tick: input.tick,
    });
  }

  const started =
    mapEmptied || input.bossDefeated || (input.clearancePct !== undefined && input.clearancePct > 0);
  if (started) {
    return markZoneInProgress(state, input.zoneId, {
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
