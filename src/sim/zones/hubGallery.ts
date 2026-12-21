/**
 * Pure simulation Outpost III (`hub_gallery` — Optic Sanctuary) zone definition,
 * safe-zone parameters, re-arming & lore telemetry terminals, and bi-directional
 * portal anchors to the Sector III Gallery & Optic combat zones.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 */

import { HUB_GALLERY, OUTPOST_03_GALLERY_CAST, OUTPOST_03_STATION_STANDARD } from '../level/hubs/hub_gallery';
import type { HubStationKind } from '../level/hubs/types';
import { createRng, deriveSeed } from '../rng';
import {
  createSector3ProgressState,
  isSector3ZoneUnlocked,
  OUTPOST_3_HUB_ID,
  SECTOR3_ID,
  SECTOR3_ZONE_CONFIGS,
  SECTOR3_ZONE_IDS,
  type Sector3ProgressState,
  type Sector3ZoneId,
} from '../systems/sector3Progress';

export const HUB_GALLERY_ZONE_ID = OUTPOST_3_HUB_ID;
export const HUB_GALLERY_STEP_SECONDS = 1 / 60;
export const HUB_GALLERY_DEFAULT_INTERACTION_RADIUS = 3.5;
export const HUB_GALLERY_TERMINAL_COOLDOWN_TICKS = 30;

export type HubGalleryTerminalKind =
  | 'rearm_supply'
  | 'optics_calibration'
  | 'modding_workbench'
  | 'stash_vault'
  | 'bounty_manifest'
  | 'lore_telemetry'
  | 'transit_gate';

export type HubGalleryPortalAnchorId =
  'portal_bloom_gallery' | 'portal_triptych_monolith' | 'portal_polarized_prism';

export interface HubGalleryColorGrading {
  readonly primaryTint: string;
  readonly secondaryTint: string;
  readonly accentTint: string;
  readonly exposure: number;
  readonly bloomIntensity: number;
}

export interface HubGalleryZoneParams {
  readonly zoneId: 'hub_gallery';
  readonly sectorId: typeof SECTOR3_ID;
  readonly label: string;
  readonly safeZone: true;
  readonly enemySpawnDirectorActive: false;
  readonly mapWidth: number;
  readonly mapHeight: number;
  readonly spawnCell: readonly [number, number];
  readonly palette: readonly string[];
  readonly colorGrading: HubGalleryColorGrading;
}

export interface HubGalleryTerminalDef {
  readonly id: string;
  readonly kind: HubGalleryTerminalKind;
  readonly stationKind: HubStationKind;
  readonly label: string;
  readonly npcName: string;
  readonly callsign: string;
  readonly cell: readonly [number, number];
  readonly interactionRadius: number;
  readonly restoresAmmo: boolean;
  readonly restoresHealth: boolean;
  readonly providesLoreTelemetry: boolean;
  readonly activeInSafeZone: true;
}

export interface HubGalleryPortalAnchor {
  readonly id: HubGalleryPortalAnchorId;
  readonly fromZoneId: 'hub_gallery';
  readonly targetZoneId: Sector3ZoneId;
  readonly returnZoneId: 'hub_gallery';
  readonly bidirectional: true;
  readonly label: string;
  readonly hubCell: readonly [number, number];
  readonly returnCell: readonly [number, number];
  readonly fixedZoneLevel: number;
  readonly floors: number;
  readonly requiresPreviousZoneId: Sector3ZoneId | null;
}

export interface HubGalleryTerminalRuntimeState {
  readonly id: string;
  readonly kind: HubGalleryTerminalKind;
  readonly active: boolean;
  readonly useCount: number;
  readonly lastUsedTick: number | null;
  readonly cooldownTicks: number;
}

export interface HubGalleryPortalRuntimeState {
  readonly id: HubGalleryPortalAnchorId;
  readonly targetZoneId: Sector3ZoneId;
  readonly bidirectional: true;
  readonly unlocked: boolean;
  readonly active: boolean;
  readonly lastTraversedTick: number | null;
}

export interface HubGalleryState {
  readonly zoneId: 'hub_gallery';
  readonly seed: number;
  readonly tick: number;
  readonly safeZone: true;
  readonly enemySpawnDirectorActive: false;
  readonly telemetrySignature: string;
  readonly terminals: readonly HubGalleryTerminalRuntimeState[];
  readonly portals: readonly HubGalleryPortalRuntimeState[];
  readonly loreTelemetryLogs: readonly string[];
}

export interface HubGalleryTerminalInteractionEffects {
  readonly ammoRefilled: boolean;
  readonly healthRestored: boolean;
  readonly loreTelemetryLogged: boolean;
  readonly telemetryEntryId: string | null;
}

export interface HubGalleryTerminalInteractionResult {
  readonly ok: boolean;
  readonly state: HubGalleryState;
  readonly terminal: HubGalleryTerminalDef | null;
  readonly effects: HubGalleryTerminalInteractionEffects;
  readonly reason: string | null;
}

export interface HubGalleryPortalTraversalResult {
  readonly allowed: boolean;
  readonly direction: 'outbound' | 'return';
  readonly fromZoneId: 'hub_gallery' | Sector3ZoneId;
  readonly toZoneId: 'hub_gallery' | Sector3ZoneId;
  readonly destinationCell: readonly [number, number];
  readonly state: HubGalleryState;
  readonly reason: string | null;
}

export interface HubGallerySnapshot {
  readonly currentZone: 'hub_gallery';
  readonly safeZone: true;
  readonly enemySpawnDirectorActive: false;
  readonly activeTerminalIds: readonly string[];
  readonly portalAnchors: readonly {
    readonly id: HubGalleryPortalAnchorId;
    readonly targetZoneId: Sector3ZoneId;
    readonly bidirectional: true;
    readonly unlocked: boolean;
  }[];
  readonly tick: number;
}

const HUB_GALLERY_MAP_WIDTH = HUB_GALLERY.map[0]?.length ?? 52;
const HUB_GALLERY_MAP_HEIGHT = HUB_GALLERY.map.length;

export const HUB_GALLERY_ZONE_PARAMS: HubGalleryZoneParams = Object.freeze({
  zoneId: 'hub_gallery',
  sectorId: SECTOR3_ID,
  label: HUB_GALLERY.label,
  safeZone: true,
  enemySpawnDirectorActive: false,
  mapWidth: HUB_GALLERY_MAP_WIDTH,
  mapHeight: HUB_GALLERY_MAP_HEIGHT,
  spawnCell: Object.freeze([25, 17] as const),
  palette: Object.freeze([...HUB_GALLERY.palette]),
  colorGrading: Object.freeze({
    primaryTint: '#ff38b8',
    secondaryTint: '#7a3cff',
    accentTint: '#36f2ff',
    exposure: 1.05,
    bloomIntensity: 0.45,
  }),
});

export const HUB_GALLERY_TERMINALS: readonly HubGalleryTerminalDef[] = Object.freeze([
  Object.freeze({
    id: 'hub_gallery_rearm_supply',
    kind: 'rearm_supply',
    stationKind: 'merchant',
    label: OUTPOST_03_STATION_STANDARD.merchant.displayLabel,
    npcName: OUTPOST_03_GALLERY_CAST.merchant.npcName,
    callsign: OUTPOST_03_GALLERY_CAST.merchant.callsign,
    cell: OUTPOST_03_STATION_STANDARD.merchant.cell,
    interactionRadius: HUB_GALLERY_DEFAULT_INTERACTION_RADIUS,
    restoresAmmo: true,
    restoresHealth: true,
    providesLoreTelemetry: false,
    activeInSafeZone: true,
  }),
  Object.freeze({
    id: 'hub_gallery_optics_calibration',
    kind: 'optics_calibration',
    stationKind: 'gaffer',
    label: OUTPOST_03_STATION_STANDARD.gaffer.displayLabel,
    npcName: OUTPOST_03_GALLERY_CAST.gaffer.npcName,
    callsign: OUTPOST_03_GALLERY_CAST.gaffer.callsign,
    cell: OUTPOST_03_STATION_STANDARD.gaffer.cell,
    interactionRadius: HUB_GALLERY_DEFAULT_INTERACTION_RADIUS,
    restoresAmmo: true,
    restoresHealth: false,
    providesLoreTelemetry: false,
    activeInSafeZone: true,
  }),
  Object.freeze({
    id: 'hub_gallery_bounty_manifest',
    kind: 'bounty_manifest',
    stationKind: 'supervisor',
    label: OUTPOST_03_STATION_STANDARD.supervisor.displayLabel,
    npcName: OUTPOST_03_GALLERY_CAST.supervisor.npcName,
    callsign: OUTPOST_03_GALLERY_CAST.supervisor.callsign,
    cell: OUTPOST_03_STATION_STANDARD.supervisor.cell,
    interactionRadius: HUB_GALLERY_DEFAULT_INTERACTION_RADIUS,
    restoresAmmo: false,
    restoresHealth: false,
    providesLoreTelemetry: true,
    activeInSafeZone: true,
  }),
  Object.freeze({
    id: 'hub_gallery_stash_vault',
    kind: 'stash_vault',
    stationKind: 'vending',
    label: OUTPOST_03_STATION_STANDARD.vending.displayLabel,
    npcName: OUTPOST_03_GALLERY_CAST.vending.npcName,
    callsign: OUTPOST_03_GALLERY_CAST.vending.callsign,
    cell: OUTPOST_03_STATION_STANDARD.vending.cell,
    interactionRadius: HUB_GALLERY_DEFAULT_INTERACTION_RADIUS,
    restoresAmmo: false,
    restoresHealth: false,
    providesLoreTelemetry: false,
    activeInSafeZone: true,
  }),
  Object.freeze({
    id: 'hub_gallery_modding_workbench',
    kind: 'modding_workbench',
    stationKind: 'proptable',
    label: OUTPOST_03_STATION_STANDARD.proptable.displayLabel,
    npcName: OUTPOST_03_GALLERY_CAST.proptable.npcName,
    callsign: OUTPOST_03_GALLERY_CAST.proptable.callsign,
    cell: OUTPOST_03_STATION_STANDARD.proptable.cell,
    interactionRadius: HUB_GALLERY_DEFAULT_INTERACTION_RADIUS,
    restoresAmmo: false,
    restoresHealth: false,
    providesLoreTelemetry: false,
    activeInSafeZone: true,
  }),
  Object.freeze({
    id: 'hub_gallery_lore_telemetry',
    kind: 'lore_telemetry',
    stationKind: 'dubbing',
    label: OUTPOST_03_STATION_STANDARD.dubbing.displayLabel,
    npcName: OUTPOST_03_GALLERY_CAST.dubbing.npcName,
    callsign: OUTPOST_03_GALLERY_CAST.dubbing.callsign,
    cell: OUTPOST_03_STATION_STANDARD.dubbing.cell,
    interactionRadius: HUB_GALLERY_DEFAULT_INTERACTION_RADIUS,
    restoresAmmo: false,
    restoresHealth: false,
    providesLoreTelemetry: true,
    activeInSafeZone: true,
  }),
  Object.freeze({
    id: 'hub_gallery_transit_gate',
    kind: 'transit_gate',
    stationKind: 'gate',
    label: OUTPOST_03_STATION_STANDARD.gate.displayLabel,
    npcName: OUTPOST_03_GALLERY_CAST.gate.npcName,
    callsign: OUTPOST_03_GALLERY_CAST.gate.callsign,
    cell: OUTPOST_03_STATION_STANDARD.gate.cell,
    interactionRadius: HUB_GALLERY_DEFAULT_INTERACTION_RADIUS,
    restoresAmmo: false,
    restoresHealth: false,
    providesLoreTelemetry: false,
    activeInSafeZone: true,
  }),
]);

export const HUB_GALLERY_PORTAL_ANCHORS: readonly HubGalleryPortalAnchor[] = Object.freeze([
  Object.freeze({
    id: 'portal_bloom_gallery',
    fromZoneId: 'hub_gallery',
    targetZoneId: 'bloom_gallery',
    returnZoneId: 'hub_gallery',
    bidirectional: true,
    label: `PORTAL // ${SECTOR3_ZONE_CONFIGS.bloom_gallery.label}`,
    hubCell: Object.freeze([36, 5] as const),
    returnCell: Object.freeze([25, 17] as const),
    fixedZoneLevel: SECTOR3_ZONE_CONFIGS.bloom_gallery.fixedZoneLevel,
    floors: SECTOR3_ZONE_CONFIGS.bloom_gallery.floors,
    requiresPreviousZoneId: null,
  }),
  Object.freeze({
    id: 'portal_triptych_monolith',
    fromZoneId: 'hub_gallery',
    targetZoneId: 'triptych_monolith',
    returnZoneId: 'hub_gallery',
    bidirectional: true,
    label: `PORTAL // ${SECTOR3_ZONE_CONFIGS.triptych_monolith.label}`,
    hubCell: Object.freeze([42, 5] as const),
    returnCell: Object.freeze([25, 17] as const),
    fixedZoneLevel: SECTOR3_ZONE_CONFIGS.triptych_monolith.fixedZoneLevel,
    floors: SECTOR3_ZONE_CONFIGS.triptych_monolith.floors,
    requiresPreviousZoneId: 'bloom_gallery',
  }),
  Object.freeze({
    id: 'portal_polarized_prism',
    fromZoneId: 'hub_gallery',
    targetZoneId: 'polarized_prism',
    returnZoneId: 'hub_gallery',
    bidirectional: true,
    label: `PORTAL // ${SECTOR3_ZONE_CONFIGS.polarized_prism.label}`,
    hubCell: Object.freeze([46, 5] as const),
    returnCell: Object.freeze([25, 17] as const),
    fixedZoneLevel: SECTOR3_ZONE_CONFIGS.polarized_prism.fixedZoneLevel,
    floors: SECTOR3_ZONE_CONFIGS.polarized_prism.floors,
    requiresPreviousZoneId: 'triptych_monolith',
  }),
]);

export function getHubGalleryTerminalById(terminalId: string): HubGalleryTerminalDef | null {
  return HUB_GALLERY_TERMINALS.find((t) => t.id === terminalId) ?? null;
}

export function getHubGalleryPortalAnchor(targetZoneId: Sector3ZoneId): HubGalleryPortalAnchor {
  const anchor = HUB_GALLERY_PORTAL_ANCHORS.find((p) => p.targetZoneId === targetZoneId);
  if (!anchor) {
    throw new Error(`Unknown Sector 3 portal target zone: ${targetZoneId}`);
  }
  return anchor;
}

function buildDeterministicTelemetrySignature(seed: number): string {
  const rng = createRng(deriveSeed(seed, 'hub_gallery:telemetry_signature'));
  const band = rng.int(400, 480);
  const channel = rng.int(1000, 9999);
  return `OPTIC-${band}NM-${channel}`;
}

/**
 * Initializes deterministic Outpost III (`hub_gallery`) simulation state.
 * Safe terminals are active and enemy spawn directors are strictly inactive.
 */
export function createHubGalleryState(seed: number, progress?: Sector3ProgressState): HubGalleryState {
  const effectiveProgress = progress ?? createSector3ProgressState({ outpost3Authorized: true });

  const terminals: HubGalleryTerminalRuntimeState[] = HUB_GALLERY_TERMINALS.map((def) => ({
    id: def.id,
    kind: def.kind,
    active: def.activeInSafeZone,
    useCount: 0,
    lastUsedTick: null,
    cooldownTicks: 0,
  }));

  const portals: HubGalleryPortalRuntimeState[] = HUB_GALLERY_PORTAL_ANCHORS.map((anchor) => {
    const unlocked = isSector3ZoneUnlocked(effectiveProgress, anchor.targetZoneId);
    return {
      id: anchor.id,
      targetZoneId: anchor.targetZoneId,
      bidirectional: true,
      unlocked,
      active: unlocked,
      lastTraversedTick: null,
    };
  });

  return {
    zoneId: 'hub_gallery',
    seed: seed | 0,
    tick: 0,
    safeZone: true,
    enemySpawnDirectorActive: false,
    telemetrySignature: buildDeterministicTelemetrySignature(seed),
    terminals,
    portals,
    loreTelemetryLogs: [],
  };
}

/**
 * Synchronizes portal unlock flags with the latest Sector 3 progression state.
 */
export function syncHubGalleryPortalsWithProgress(
  state: HubGalleryState,
  progress: Sector3ProgressState,
): HubGalleryState {
  const portals = state.portals.map((portal) => {
    const unlocked = isSector3ZoneUnlocked(progress, portal.targetZoneId);
    return {
      ...portal,
      unlocked,
      active: unlocked,
    };
  });
  return {
    ...state,
    portals,
  };
}

/**
 * Advances Outpost III (`hub_gallery`) state deterministically by `steps` fixed steps (1/60 s each).
 */
export function stepHubGalleryState(state: HubGalleryState, steps = 1): HubGalleryState {
  const count = Math.max(0, Math.floor(steps));
  if (count === 0) return state;

  let current = state;
  for (let i = 0; i < count; i++) {
    const nextTerminals = current.terminals.map((t) =>
      t.cooldownTicks > 0 ? { ...t, cooldownTicks: t.cooldownTicks - 1 } : t,
    );
    current = {
      ...current,
      tick: current.tick + 1,
      safeZone: true,
      enemySpawnDirectorActive: false,
      terminals: nextTerminals,
    };
  }
  return current;
}

/**
 * Interacts with a safe-zone re-arming or lore telemetry terminal in `hub_gallery`.
 */
export function interactWithHubGalleryTerminal(
  state: HubGalleryState,
  terminalId: string,
  playerCell: readonly [number, number],
): HubGalleryTerminalInteractionResult {
  const def = getHubGalleryTerminalById(terminalId);
  const emptyEffects: HubGalleryTerminalInteractionEffects = {
    ammoRefilled: false,
    healthRestored: false,
    loreTelemetryLogged: false,
    telemetryEntryId: null,
  };
  if (!def) {
    return {
      ok: false,
      state,
      terminal: null,
      effects: emptyEffects,
      reason: `Unknown hub_gallery terminal: ${terminalId}`,
    };
  }

  const runtime = state.terminals.find((t) => t.id === terminalId);
  if (!runtime?.active) {
    return {
      ok: false,
      state,
      terminal: def,
      effects: emptyEffects,
      reason: `Terminal ${terminalId} is inactive`,
    };
  }

  const dx = playerCell[0] - def.cell[0];
  const dy = playerCell[1] - def.cell[1];
  const distSq = dx * dx + dy * dy;
  if (distSq > def.interactionRadius * def.interactionRadius) {
    return {
      ok: false,
      state,
      terminal: def,
      effects: emptyEffects,
      reason: `Player out of range for terminal ${terminalId}`,
    };
  }

  if (runtime.cooldownTicks > 0) {
    return {
      ok: false,
      state,
      terminal: def,
      effects: emptyEffects,
      reason: `Terminal ${terminalId} cooling down (${runtime.cooldownTicks} ticks remaining)`,
    };
  }

  const telemetryEntryId = def.providesLoreTelemetry
    ? `${state.telemetrySignature}:${def.kind}:${runtime.useCount + 1}`
    : null;

  const nextTerminals = state.terminals.map((t) =>
    t.id === terminalId
      ? {
          ...t,
          useCount: t.useCount + 1,
          lastUsedTick: state.tick,
          cooldownTicks: HUB_GALLERY_TERMINAL_COOLDOWN_TICKS,
        }
      : t,
  );

  const nextLoreLogs =
    telemetryEntryId !== null ? [...state.loreTelemetryLogs, telemetryEntryId] : state.loreTelemetryLogs;

  return {
    ok: true,
    state: {
      ...state,
      terminals: nextTerminals,
      loreTelemetryLogs: nextLoreLogs,
    },
    terminal: def,
    effects: {
      ammoRefilled: def.restoresAmmo,
      healthRestored: def.restoresHealth,
      loreTelemetryLogged: telemetryEntryId !== null,
      telemetryEntryId,
    },
    reason: null,
  };
}

/**
 * Resolves bi-directional portal travel between `hub_gallery` and a Sector III optic zone.
 */
export function resolveHubGalleryPortalTraversal(
  state: HubGalleryState,
  targetZoneId: Sector3ZoneId,
  direction: 'outbound' | 'return',
  progress?: Sector3ProgressState,
): HubGalleryPortalTraversalResult {
  const syncedState = progress ? syncHubGalleryPortalsWithProgress(state, progress) : state;
  const anchor = getHubGalleryPortalAnchor(targetZoneId);
  const portalRuntime = syncedState.portals.find((p) => p.targetZoneId === targetZoneId);

  if (direction === 'return') {
    const nextPortals = syncedState.portals.map((p) =>
      p.targetZoneId === targetZoneId ? { ...p, lastTraversedTick: syncedState.tick } : p,
    );
    return {
      allowed: true,
      direction: 'return',
      fromZoneId: targetZoneId,
      toZoneId: 'hub_gallery',
      destinationCell: anchor.returnCell,
      state: {
        ...syncedState,
        portals: nextPortals,
      },
      reason: null,
    };
  }

  if (!portalRuntime?.unlocked || !portalRuntime.active) {
    return {
      allowed: false,
      direction: 'outbound',
      fromZoneId: 'hub_gallery',
      toZoneId: targetZoneId,
      destinationCell: anchor.hubCell,
      state: syncedState,
      reason: anchor.requiresPreviousZoneId
        ? `Clear ${anchor.requiresPreviousZoneId} before traversing to ${targetZoneId}.`
        : `Outpost III transit authorization required before traversing to ${targetZoneId}.`,
    };
  }

  const nextPortals = syncedState.portals.map((p) =>
    p.targetZoneId === targetZoneId ? { ...p, lastTraversedTick: syncedState.tick } : p,
  );
  return {
    allowed: true,
    direction: 'outbound',
    fromZoneId: 'hub_gallery',
    toZoneId: targetZoneId,
    destinationCell: anchor.hubCell,
    state: {
      ...syncedState,
      portals: nextPortals,
    },
    reason: null,
  };
}

/**
 * Returns a pure deterministic snapshot of `hub_gallery` safe-zone & portal status.
 */
export function getHubGallerySnapshot(state: HubGalleryState): HubGallerySnapshot {
  return {
    currentZone: state.zoneId,
    safeZone: state.safeZone,
    enemySpawnDirectorActive: state.enemySpawnDirectorActive,
    activeTerminalIds: state.terminals.filter((t) => t.active).map((t) => t.id),
    portalAnchors: state.portals.map((p) => ({
      id: p.id,
      targetZoneId: p.targetZoneId,
      bidirectional: p.bidirectional,
      unlocked: p.unlocked,
    })),
    tick: state.tick,
  };
}

export { SECTOR3_ZONE_IDS };
