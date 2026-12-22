/** Outpost I (`projection_sanctuary`): colours, wings, zones, lightboxes and ceiling baffles. */

import type { Flicker } from '../../../../engine/flicker';

/** Restrained hard-sci-fi brutalist floor cableway palette for the 5 Outpost-04 service wings. */
export const HUB_CONDUIT_COLORS = {
  merchant: 0xb88948, // muted industrial amber / tungsten
  gaffer: 0xb88948, // muted industrial amber / tungsten
  supervisor: 0x5c6875, // weathered slate
  provingBay: 0xb83244, // muted crimson
  warpGate: 0x2c9aa0, // desaturated cyan
} as const;

/** Maximum emissive intensity for Outpost-04 floor conduit inlays (<= 0.75 grounded bunker look). */
export const HUB_CONDUIT_EMISSIVE_INTENSITY = 0.55;

export type HubConduitWingId = keyof typeof HUB_CONDUIT_COLORS;

export const SECTOR_01_ZONE_COUNT = 3;
/** Backward-compatible alias for the 3 canonical Sector 1 Zones in the rotunda diorama. */
export const SECTOR_01_WING_COUNT = SECTOR_01_ZONE_COUNT;
export const MAX_HUB_LANDMARKS_DRAW_CALLS = 12;
/** Minimum dry/matte PBR roughness floor for Outpost-04 surfaces to prevent white specular clipping. */
export const HUB_MIN_SURFACE_ROUGHNESS = 0.55;
/** Minimum horizontal clearance (metres) around K-04's spawn for elevated rotunda landmarks & rain streaks. */
export const HUB_SPAWN_SIGHTLINE_CLEARANCE_M = 1.6;

export type Sector01DioramaZoneId = 'corroded_noir' | 'subdeck_media' | 'cyanotype_vault';

export interface Sector01DioramaZoneSpec {
  readonly id: Sector01DioramaZoneId;
  readonly label: string;
  readonly bossName: string;
  readonly accentColor: number;
}

/** Three canonical Sector 1 Zones represented by the central rotunda hologram diorama. */
export const SECTOR_01_DIORAMA_ZONES: readonly Sector01DioramaZoneSpec[] = Object.freeze([
  Object.freeze({
    id: 'corroded_noir',
    label: 'Corroded Noir',
    bossName: 'THE RORSCHACH AUDITOR',
    accentColor: 0xd1123f,
  }),
  Object.freeze({
    id: 'subdeck_media',
    label: 'Subdeck Media',
    bossName: 'DECK-05 SOVEREIGN',
    accentColor: 0xffb347,
  }),
  Object.freeze({
    id: 'cyanotype_vault',
    label: 'Cyanotype Vault',
    bossName: 'PRUSSIAN ARCHITECT',
    accentColor: 0x18e0d0,
  }),
]);

/** Central rotunda `@` cell coordinates from `PROJECTION_SANCTUARY`. */
export const HUB_ROTUNDA_CELL = Object.freeze({
  col: 23,
  row: 17,
  x: 23.5,
  z: 17.5,
});

/**
 * World-space offset (metres) from `HUB_ROTUNDA_CELL` (`@` spawn)
 * for the Sector 01 Tactical Hologram Diorama (exact 2.6 m clearance, unobstructed hero sightline).
 */
export const HUB_DIORAMA_WORLD_OFFSET = Object.freeze({
  x: 1.0,
  z: -2.4,
});

export interface HubWingSpec {
  readonly id: HubConduitWingId;
  readonly label: string;
  readonly cellX: number;
  readonly cellZ: number;
  readonly color: number;
  readonly flicker: Flicker;
}

/** Five primary Outpost-04 wings radiating from central rotunda `(23.5, 17.5)`. */
export const HUB_WING_SPECS: readonly HubWingSpec[] = Object.freeze([
  Object.freeze({
    id: 'merchant',
    label: 'MERCHANT // SUPPLY BAY',
    cellX: 14.5,
    cellZ: 10.5,
    color: HUB_CONDUIT_COLORS.merchant,
    flicker: 'steady',
  }),
  Object.freeze({
    id: 'gaffer',
    label: 'GAFFER // OPTICS LAB',
    cellX: 23.5,
    cellZ: 32.5,
    color: HUB_CONDUIT_COLORS.gaffer,
    flicker: 'pulse',
  }),
  Object.freeze({
    id: 'supervisor',
    label: 'SUPERVISOR // TELEMETRY',
    cellX: 4.5,
    cellZ: 17.5,
    color: HUB_CONDUIT_COLORS.supervisor,
    flicker: 'buzz',
  }),
  Object.freeze({
    id: 'provingBay',
    label: 'PROVING BAY // BALLISTICS',
    cellX: 32.5,
    cellZ: 10.5,
    color: HUB_CONDUIT_COLORS.provingBay,
    flicker: 'dying',
  }),
  Object.freeze({
    id: 'warpGate',
    label: 'WARP GATE // SECTOR 01',
    cellX: 44.5,
    cellZ: 17.5,
    color: HUB_CONDUIT_COLORS.warpGate,
    flicker: 'pulse',
  }),
]);

interface AuxiliaryStationLightboxSpec {
  readonly id: string;
  readonly cellX: number;
  readonly cellZ: number;
  readonly color: number;
  readonly flicker: Flicker;
}

export const AUXILIARY_LIGHTBOX_SPECS: readonly AuxiliaryStationLightboxSpec[] = Object.freeze([
  { id: 'vending', cellX: 23.5, cellZ: 3.5, color: HUB_CONDUIT_COLORS.warpGate, flicker: 'buzz' },
  { id: 'proptable', cellX: 14.5, cellZ: 25.5, color: HUB_CONDUIT_COLORS.merchant, flicker: 'steady' },
  { id: 'dubbing', cellX: 31.5, cellZ: 25.5, color: HUB_CONDUIT_COLORS.supervisor, flicker: 'pulse' },
]);

export const CONDUIT_SEGMENTS_PER_WING = 6;
export const SKYLIGHT_RAIN_COUNT = 40;
export const STEAM_VENT_COUNT = 16;

interface CeilingBaffleSpec {
  readonly cellX: number;
  readonly cellZ: number;
  readonly width: number;
  readonly depth: number;
}

/**
 * Outer perimeter ceiling baffles outside the hex grid border (`projection_sanctuary`).
 * Note: Every `Tile.WALL` and `Tile.VOID` hex cell already receives a watertight `#000000`
 * hex ceiling cap from `wallGeometry.ts`, so interior corner boxes must NOT be placed here
 * (they would overhang walkable hexes with straight rectangular edges).
 */
export const CEILING_BAFFLE_SPECS: readonly CeilingBaffleSpec[] = Object.freeze([
  // Far outer north/south perimeter skirts strictly outside walkable hexes
  { cellX: 24, cellZ: -1.5, width: 56, depth: 1.6 },
  { cellX: 24, cellZ: 37.5, width: 56, depth: 1.6 },
  // Far outer west/east perimeter skirts strictly outside walkable hexes
  { cellX: -1.5, cellZ: 18, width: 1.6, depth: 40 },
  { cellX: 49.5, cellZ: 18, width: 1.6, depth: 40 },
]);
