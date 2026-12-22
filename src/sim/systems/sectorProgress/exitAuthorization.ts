/** The steps before the way to Outpost II opens: ticket, seal, signature. */
import { buildUnlockedHubs, resolveOutpost2Gate } from './gate';
import type {
  AuthorizeOutpost2ExitOptions,
  AuthorizeOutpost2Options,
  AuthorizeOutpost2Result,
  NextHubUnlockedEvent,
  SectorProgressState,
} from './types';

function applyPreExitGateFlags(
  state: SectorProgressState,
  grantKrollTransit: boolean,
  grantTelemetrySeal: boolean,
  tickInput = 0,
): AuthorizeOutpost2Result {
  const nextKroll = state.krollTransitAuthorized || grantKrollTransit;
  const nextSeal = state.telemetrySealSigned || grantTelemetrySeal;
  const tick = Math.max(0, Math.floor(tickInput));

  const { outpost2GateState, canAccessOutpost2 } = resolveOutpost2Gate(state.zones, nextKroll, nextSeal);

  if (
    nextKroll === state.krollTransitAuthorized &&
    nextSeal === state.telemetrySealSigned &&
    outpost2GateState === state.outpost2GateState &&
    canAccessOutpost2 === state.canAccessOutpost2
  ) {
    return {
      state,
      changed: false,
      authorized: state.canAccessOutpost2,
      outpost2GateState: state.outpost2GateState,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const wasAccessible = state.canAccessOutpost2;
  const nextState: SectorProgressState = {
    ...state,
    krollTransitAuthorized: nextKroll,
    telemetrySealSigned: nextSeal,
    outpost2GateState,
    canAccessOutpost2,
    unlockedHubs: buildUnlockedHubs(state.unlockedHubs, canAccessOutpost2),
  };

  const nextHubUnlockedEvent: NextHubUnlockedEvent | null =
    !wasAccessible && canAccessOutpost2
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_foundry',
          triggeredByZoneId: 'cyanotype_vault',
          tick,
        }
      : null;

  return {
    state: nextState,
    changed: true,
    authorized: canAccessOutpost2,
    outpost2GateState,
    events: nextHubUnlockedEvent ? [nextHubUnlockedEvent] : [],
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}

/** Records Vesper Kroll's Sector 01 transit authorization sign-off. */
export function authorizeKrollTransit(
  state: SectorProgressState,
  options: AuthorizeOutpost2Options = {},
): AuthorizeOutpost2Result {
  return applyPreExitGateFlags(state, true, false, options.tick ?? 0);
}

/** Records completion of the Final Outpost-04 Telemetry Seal. */
export function signOutpostTelemetrySeal(
  state: SectorProgressState,
  options: AuthorizeOutpost2Options = {},
): AuthorizeOutpost2Result {
  return applyPreExitGateFlags(state, false, true, options.tick ?? 0);
}

/**
 * Applies pre-exit Outpost II authorization flags (`krollTransitAuthorized` & `telemetrySealSigned`).
 * When called with no explicit boolean flags, grants both flags; only opens Outpost II and emits
 * `nextHubUnlocked` once all 3 Sector 1 zones are cleared and both flags are true.
 */
export function authorizeOutpost2Exit(
  state: SectorProgressState,
  options: AuthorizeOutpost2ExitOptions = {},
): AuthorizeOutpost2Result {
  const grantBoth = options.krollTransitAuthorized === undefined && options.telemetrySealSigned === undefined;
  return applyPreExitGateFlags(
    state,
    grantBoth ? true : Boolean(options.krollTransitAuthorized),
    grantBoth ? true : Boolean(options.telemetrySealSigned),
    options.tick ?? 0,
  );
}
