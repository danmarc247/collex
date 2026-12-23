/** Outposts, Zones, gate states, floors and names of Sector I. */
import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import type { HubId } from '../../level/hubs/types';

export const HUB_IDS = Object.values(SECTOR_CATALOG).map(
  ({ hubTileset }) => hubTileset,
) satisfies readonly HubId[];

export const OUTPOST_1_HUB_ID: HubId = SECTOR_CATALOG[1].hubTileset;
export const OUTPOST_2_HUB_ID: HubId = SECTOR_CATALOG[2].hubTileset;

export const SECTOR1_ZONE_IDS = SECTOR_CATALOG[1].zoneTilesets;
export type Sector1ZoneId = (typeof SECTOR1_ZONE_IDS)[number];

export const ZONE_CLEARANCE_STATUSES = ['uncleared', 'in_progress', 'cleared'] as const;
export type ZoneClearanceStatus = (typeof ZONE_CLEARANCE_STATUSES)[number];

export const OUTPOST2_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost2GateState = (typeof OUTPOST2_GATE_STATES)[number];

export const AWAITING_EXIT_LORE_PROMPT =
  'Complete Vesper Kroll transit authorization & Outpost-04 telemetry seal before departing to Outpost II.';

export const SECTOR1_ZONE_MAX_FLOORS: Readonly<Record<Sector1ZoneId, number>> = Object.freeze({
  corroded_noir: 3,
  subdeck_media: 4,
  cyanotype_vault: 5,
});

export const SECTOR1_ZONE_LABELS: Readonly<Record<Sector1ZoneId, string>> = Object.freeze({
  corroded_noir: 'CORRODED NOIR',
  subdeck_media: 'SUB-DECK MEDIA',
  cyanotype_vault: 'CYANOTYPE VAULT',
});
