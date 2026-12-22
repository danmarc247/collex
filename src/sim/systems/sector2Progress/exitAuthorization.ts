/** The two sign-offs in Outpost II that open the way to Outpost III. */

import { buildSector2UnlockedHubs, resolveOutpost3Gate } from './gate';
import type {
  AuthorizeOutpost3ExitOptions,
  AuthorizeOutpost3Options,
  AuthorizeOutpost3Result,
  Outpost3UnlockedEvent,
  Sector2ProgressState,
} from './types';

function applyOutpost3PreExitGateFlags(
  state: Sector2ProgressState,
  grantFoundryTransit: boolean,
  grantTelemetrySeal: boolean,
  tickInput = 0,
): AuthorizeOutpost3Result {
  const nextTransit = state.foundryTransitAuthorized || grantFoundryTransit;
  const nextSeal = state.foundryTelemetrySealSigned || grantTelemetrySeal;
  const tick = Math.max(0, Math.floor(tickInput));

  const { outpost3GateState, canAccessOutpost3 } = resolveOutpost3Gate(state.zones, nextTransit, nextSeal);

  if (
    nextTransit === state.foundryTransitAuthorized &&
    nextSeal === state.foundryTelemetrySealSigned &&
    outpost3GateState === state.outpost3GateState &&
    canAccessOutpost3 === state.canAccessOutpost3
  ) {
    return {
      state,
      changed: false,
      authorized: state.canAccessOutpost3,
      outpost3GateState: state.outpost3GateState,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const wasAccessible = state.canAccessOutpost3;
  const nextState: Sector2ProgressState = {
    ...state,
    foundryTransitAuthorized: nextTransit,
    foundryTelemetrySealSigned: nextSeal,
    outpost3GateState,
    canAccessOutpost3,
    unlockedHubs: buildSector2UnlockedHubs(state.unlockedHubs, canAccessOutpost3),
  };

  const nextHubUnlockedEvent: Outpost3UnlockedEvent | null =
    !wasAccessible && canAccessOutpost3
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_gallery',
          triggeredByZoneId: 'amber_dew',
          tick,
        }
      : null;

  return {
    state: nextState,
    changed: true,
    authorized: canAccessOutpost3,
    outpost3GateState,
    events: nextHubUnlockedEvent ? [nextHubUnlockedEvent] : [],
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}

/** Records Outpost II Sector 02 transit authorization sign-off. */
export function authorizeFoundryTransit(
  state: Sector2ProgressState,
  options: AuthorizeOutpost3Options = {},
): AuthorizeOutpost3Result {
  return applyOutpost3PreExitGateFlags(state, true, false, options.tick ?? 0);
}

/** Records completion of the Outpost II Foundry Telemetry Seal. */
export function signFoundryTelemetrySeal(
  state: Sector2ProgressState,
  options: AuthorizeOutpost3Options = {},
): AuthorizeOutpost3Result {
  return applyOutpost3PreExitGateFlags(state, false, true, options.tick ?? 0);
}

/**
 * Applies pre-exit Outpost III authorization flags (`foundryTransitAuthorized` & `foundryTelemetrySealSigned`).
 * When called with no explicit boolean flags, grants both flags; only opens Outpost III (`hub_gallery`)
 * and emits `nextHubUnlocked` once all 3 Sector 2 zones are cleared and both flags are true.
 */
export function authorizeOutpost3Exit(
  state: Sector2ProgressState,
  options: AuthorizeOutpost3ExitOptions = {},
): AuthorizeOutpost3Result {
  const grantBoth =
    options.foundryTransitAuthorized === undefined && options.foundryTelemetrySealSigned === undefined;
  return applyOutpost3PreExitGateFlags(
    state,
    grantBoth ? true : Boolean(options.foundryTransitAuthorized),
    grantBoth ? true : Boolean(options.foundryTelemetrySealSigned),
    options.tick ?? 0,
  );
}
