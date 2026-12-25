/** Pre-exit gate authorization flags and optional entry-hub authorization. */
import type { HubId } from '../../level/hubs/types';
import { buildUnlockedHubs, resolveOutpostGate } from './gate';
import type {
  AuthorizeExitResultCore,
  GateSnapshot,
  NextHubUnlockedEventOf,
  SectorProgressConfig,
  SectorProgressStateBase,
} from './types';

/**
 * Authorizes a sector's entry hub (e.g. Outpost III for Sector 3), unlocking its first zone.
 * No-op for sectors without a gated entry hub or when already authorized.
 */
export function authorizeEntryHubFor<Z extends string, H extends HubId, S extends SectorProgressStateBase<Z>>(
  config: SectorProgressConfig<Z, H, S>,
  state: S,
): S {
  if (!config.entryHub) {
    return state;
  }
  const prevGate = config.readGate(state);
  if (prevGate.entryAuthorized && state.unlockedHubs.includes(config.entryHub.hubId)) {
    return state;
  }
  const nextGate: GateSnapshot = {
    ...prevGate,
    entryAuthorized: true,
  };
  return config.buildState(
    state.zones,
    nextGate,
    buildUnlockedHubs(config, state.unlockedHubs, true, prevGate.canAccessNextHub),
    state.floorCheckpoints,
  );
}

/**
 * Applies pre-exit gate authorization flags (transit & telemetry seal).
 * Opens the next hub and emits `nextHubUnlocked` only once all sector zones are cleared
 * and both pre-exit flags are true.
 */
export function applyPreExitGateFlagsFor<
  Z extends string,
  H extends HubId,
  S extends SectorProgressStateBase<Z>,
>(
  config: SectorProgressConfig<Z, H, S>,
  state: S,
  grantTransit: boolean,
  grantSeal: boolean,
  tickInput = 0,
): AuthorizeExitResultCore<S, H, Z> {
  const prevGate = config.readGate(state);
  const nextTransit = prevGate.transitAuthorized || grantTransit;
  const nextSeal = prevGate.telemetrySealSigned || grantSeal;
  const tick = Math.max(0, Math.floor(tickInput));

  const { gateState, canAccessNextHub } = resolveOutpostGate(config, state.zones, nextTransit, nextSeal);

  if (
    nextTransit === prevGate.transitAuthorized &&
    nextSeal === prevGate.telemetrySealSigned &&
    gateState === prevGate.gateState &&
    canAccessNextHub === prevGate.canAccessNextHub
  ) {
    return {
      state,
      changed: false,
      authorized: prevGate.canAccessNextHub,
      gateState: prevGate.gateState,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const wasAccessible = prevGate.canAccessNextHub;
  const nextGate: GateSnapshot = {
    ...prevGate,
    transitAuthorized: nextTransit,
    telemetrySealSigned: nextSeal,
    gateState,
    canAccessNextHub,
  };
  const nextState = config.buildState(
    state.zones,
    nextGate,
    buildUnlockedHubs(config, state.unlockedHubs, prevGate.entryAuthorized, canAccessNextHub),
    state.floorCheckpoints,
  );

  const nextHubUnlockedEvent: NextHubUnlockedEventOf<H, Z> | null =
    !wasAccessible && canAccessNextHub
      ? {
          type: 'nextHubUnlocked',
          hubId: config.nextHubId,
          triggeredByZoneId: config.finalZoneId,
          tick,
        }
      : null;

  return {
    state: nextState,
    changed: true,
    authorized: canAccessNextHub,
    gateState,
    events: nextHubUnlockedEvent ? [nextHubUnlockedEvent] : [],
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}
