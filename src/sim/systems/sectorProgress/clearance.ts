/** Marks Zones as in progress or cleared and syncs from clearance telemetry. */
import type { HubId } from '../../level/hubs/types';
import { buildUnlockedHubs, resolveOutpostGate } from './gate';
import type {
  GateSnapshot,
  MarkZoneClearedOptions,
  MarkZoneInProgressOptions,
  MarkZoneResultOf,
  NextHubUnlockedEventOf,
  ProgressEventOf,
  SectorProgressConfig,
  SectorProgressStateBase,
  ZoneClearanceProgressInput,
  ZoneClearanceStatus,
  ZoneClearedEventOf,
  ZoneProgress,
} from './types';

/**
 * Transitions a combat zone into `'in_progress'` (idempotent; does not regress `'cleared'` zones).
 */
export function markZoneInProgressFor<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
>(
  config: SectorProgressConfig<Z, H, S>,
  state: S,
  zoneId: Z,
  options: MarkZoneInProgressOptions = {},
): MarkZoneResultOf<S, H, Z> {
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

  const nextZones: Record<Z, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: nextStatus,
      bossDefeated: nextBossDefeated,
      mapEmptied: nextMapEmptied,
    },
  };

  const prevGate = config.readGate(state);
  const { gateState, canAccessNextHub } = resolveOutpostGate(
    config,
    nextZones,
    prevGate.transitAuthorized,
    prevGate.telemetrySealSigned,
  );
  const nextGate: GateSnapshot = {
    ...prevGate,
    gateState,
    canAccessNextHub,
  };
  const nextUnlockedHubs = buildUnlockedHubs(
    config,
    state.unlockedHubs,
    prevGate.entryAuthorized,
    canAccessNextHub,
  );

  return {
    state: config.buildState(nextZones, nextGate, nextUnlockedHubs, state.floorCheckpoints),
    changed: true,
    cleared: false,
    events: [],
    nextHubUnlocked: null,
  };
}

/**
 * Marks a zone as cleared once both map clearance and local boss defeat are satisfied.
 * Transitions the outpost exit gate to `'awaiting_exit_lore'` once all zones in the sector are cleared
 * (emitting `nextHubUnlocked` only if both pre-exit flags are already satisfied).
 */
export function markZoneClearedFor<Z extends string, H extends HubId, S extends SectorProgressStateBase<Z>>(
  config: SectorProgressConfig<Z, H, S>,
  state: S,
  zoneId: Z,
  options: MarkZoneClearedOptions = {},
): MarkZoneResultOf<S, H, Z> {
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
    return markZoneInProgressFor(config, state, zoneId, {
      mapEmptied: nextMapEmptied,
      bossDefeated: nextBossDefeated,
    });
  }

  const prevGate = config.readGate(state);
  const wasNextHubAccessible = prevGate.canAccessNextHub;
  const nextZones: Record<Z, ZoneProgress> = {
    ...state.zones,
    [zoneId]: {
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    },
  };

  const { gateState, canAccessNextHub } = resolveOutpostGate(
    config,
    nextZones,
    prevGate.transitAuthorized,
    prevGate.telemetrySealSigned,
  );
  const nextGate: GateSnapshot = {
    ...prevGate,
    gateState,
    canAccessNextHub,
  };
  const nextState = config.buildState(
    nextZones,
    nextGate,
    buildUnlockedHubs(config, state.unlockedHubs, prevGate.entryAuthorized, canAccessNextHub),
    state.floorCheckpoints,
  );

  const zoneClearedEvent: ZoneClearedEventOf<Z> = {
    type: 'zoneCleared',
    zoneId,
    bossDefeated: true,
    tick,
  };

  const nextHubUnlockedEvent: NextHubUnlockedEventOf<H, Z> | null =
    !wasNextHubAccessible && canAccessNextHub
      ? {
          type: 'nextHubUnlocked',
          hubId: config.nextHubId,
          triggeredByZoneId: zoneId,
          tick,
        }
      : null;

  const events: ProgressEventOf<H, Z>[] = nextHubUnlockedEvent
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
 * Synchronizes a zone's progress directly from `sectorClearance` telemetry
 * (`remainingHostiles` / `clearancePct` / `mapEmptied`) and `bossDefeated`.
 */
export function syncZoneFromSectorClearanceFor<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
>(
  config: SectorProgressConfig<Z, H, S>,
  state: S,
  input: ZoneClearanceProgressInput<Z>,
): MarkZoneResultOf<S, H, Z> {
  const mapEmptied =
    input.mapEmptied ??
    (input.remainingHostiles !== undefined
      ? input.remainingHostiles <= 0
      : input.clearancePct !== undefined
        ? input.clearancePct >= 100
        : false);

  if (mapEmptied && input.bossDefeated) {
    return markZoneClearedFor(config, state, input.zoneId, {
      mapEmptied: true,
      bossDefeated: true,
      tick: input.tick,
    });
  }

  const started =
    mapEmptied || input.bossDefeated || (input.clearancePct !== undefined && input.clearancePct > 0);
  if (started) {
    return markZoneInProgressFor(config, state, input.zoneId, {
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
