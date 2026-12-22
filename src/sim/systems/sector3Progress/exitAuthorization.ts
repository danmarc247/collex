/** Entry to Outpost III, and the two sign-offs there that open the way to Outpost IV. */

import { buildSector3UnlockedHubs, resolveOutpost4Gate } from './gate';
import type {
  AuthorizeOutpost4ExitOptions,
  AuthorizeOutpost4Options,
  AuthorizeOutpost4Result,
  Outpost4UnlockedEvent,
  Sector3ProgressState,
} from './types';
import { OUTPOST_3_HUB_ID } from './zones.data';

/**
 * Authorizes Outpost III (`hub_gallery`) entry for Sector 3, unlocking `bloom_gallery`.
 */
export function authorizeOutpost3ForSector3(state: Sector3ProgressState): Sector3ProgressState {
  if (state.outpost3Authorized && state.unlockedHubs.includes(OUTPOST_3_HUB_ID)) {
    return state;
  }
  return {
    ...state,
    outpost3Authorized: true,
    unlockedHubs: buildSector3UnlockedHubs(state.unlockedHubs, true, state.canAccessOutpost4),
  };
}

function applyOutpost4PreExitGateFlags(
  state: Sector3ProgressState,
  grantGalleryTransit: boolean,
  grantTelemetrySeal: boolean,
  tickInput = 0,
): AuthorizeOutpost4Result {
  const nextTransit = state.galleryTransitAuthorized || grantGalleryTransit;
  const nextSeal = state.galleryTelemetrySealSigned || grantTelemetrySeal;
  const tick = Math.max(0, Math.floor(tickInput));

  const { outpost4GateState, canAccessOutpost4 } = resolveOutpost4Gate(state.zones, nextTransit, nextSeal);

  if (
    nextTransit === state.galleryTransitAuthorized &&
    nextSeal === state.galleryTelemetrySealSigned &&
    outpost4GateState === state.outpost4GateState &&
    canAccessOutpost4 === state.canAccessOutpost4
  ) {
    return {
      state,
      changed: false,
      authorized: state.canAccessOutpost4,
      outpost4GateState: state.outpost4GateState,
      events: [],
      nextHubUnlocked: null,
    };
  }

  const wasAccessible = state.canAccessOutpost4;
  const nextState: Sector3ProgressState = {
    ...state,
    galleryTransitAuthorized: nextTransit,
    galleryTelemetrySealSigned: nextSeal,
    outpost4GateState,
    canAccessOutpost4,
    unlockedHubs: buildSector3UnlockedHubs(state.unlockedHubs, state.outpost3Authorized, canAccessOutpost4),
  };

  const nextHubUnlockedEvent: Outpost4UnlockedEvent | null =
    !wasAccessible && canAccessOutpost4
      ? {
          type: 'nextHubUnlocked',
          hubId: 'hub_bleach',
          triggeredByZoneId: 'polarized_prism',
          tick,
        }
      : null;

  return {
    state: nextState,
    changed: true,
    authorized: canAccessOutpost4,
    outpost4GateState,
    events: nextHubUnlockedEvent ? [nextHubUnlockedEvent] : [],
    nextHubUnlocked: nextHubUnlockedEvent,
  };
}

/** Records Outpost III Sector 03 pre-exit briefing / transit authorization sign-off. */
export function authorizeGalleryTransit(
  state: Sector3ProgressState,
  options: AuthorizeOutpost4Options = {},
): AuthorizeOutpost4Result {
  return applyOutpost4PreExitGateFlags(state, true, false, options.tick ?? 0);
}

/** Records completion of the Outpost III Optic Telemetry Seal. */
export function signGalleryTelemetrySeal(
  state: Sector3ProgressState,
  options: AuthorizeOutpost4Options = {},
): AuthorizeOutpost4Result {
  return applyOutpost4PreExitGateFlags(state, false, true, options.tick ?? 0);
}

/**
 * Applies pre-exit Outpost IV authorization flags (`galleryTransitAuthorized` & `galleryTelemetrySealSigned`).
 * When called with no explicit boolean flags, grants both flags; only opens Outpost IV (`hub_bleach`)
 * and emits `nextHubUnlocked` once all 3 Sector 3 zones are cleared and both flags are true.
 */
export function authorizeOutpost4Exit(
  state: Sector3ProgressState,
  options: AuthorizeOutpost4ExitOptions = {},
): AuthorizeOutpost4Result {
  const grantBoth =
    options.galleryTransitAuthorized === undefined && options.galleryTelemetrySealSigned === undefined;
  return applyOutpost4PreExitGateFlags(
    state,
    grantBoth ? true : Boolean(options.galleryTransitAuthorized),
    grantBoth ? true : Boolean(options.galleryTelemetrySealSigned),
    options.tick ?? 0,
  );
}

/**
 * Convenience alias for completing the Outpost III Pre-Exit Briefing & Optic Telemetry Seal
 * to authorize Outpost IV (`hub_bleach`) transit.
 */
export const completeSector3PreExitBriefing = authorizeOutpost4Exit;
